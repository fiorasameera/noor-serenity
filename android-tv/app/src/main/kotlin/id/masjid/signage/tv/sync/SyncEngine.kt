package id.masjid.signage.tv.sync

import android.content.Context
import android.os.Debug
import android.os.SystemClock
import androidx.room.withTransaction
import id.masjid.signage.core.database.AdminSecurityEntity
import id.masjid.signage.core.database.AiQuoteScheduleEntity
import id.masjid.signage.core.database.EventLogEntity
import id.masjid.signage.core.database.FinanceSummaryEntity
import id.masjid.signage.core.database.FridayOfficersEntity
import id.masjid.signage.core.database.MediaItemEntity
import id.masjid.signage.core.database.MosqueConfigEntity
import id.masjid.signage.core.database.OfflineMosqueDefaults
import id.masjid.signage.core.database.PrayerScheduleApiEntity
import id.masjid.signage.core.database.QuoteEntity
import id.masjid.signage.core.database.RunningTextEntity
import id.masjid.signage.core.database.SignageDatabase
import id.masjid.signage.core.database.SyncStateEntity
import id.masjid.signage.core.media.MediaDownloadOutcome
import id.masjid.signage.core.media.MediaStorageManager
import id.masjid.signage.core.network.DeviceHealthPayloadDto
import id.masjid.signage.core.network.FirebaseAuthRestClient
import id.masjid.signage.core.network.FirebaseAuthSession
import id.masjid.signage.core.network.FirebaseRtdbRestClient
import id.masjid.signage.core.network.HttpStatusException
import id.masjid.signage.core.network.MyQuranClient
import id.masjid.signage.core.network.NetworkJson
import id.masjid.signage.core.network.SupabaseKeepAliveClient
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.MeeusPrayerCalculator
import id.masjid.signage.core.prayer.PrayerEngineConfig
import id.masjid.signage.core.security.LockoutState
import id.masjid.signage.core.time.DefaultTrustedClock
import id.masjid.signage.core.time.SntpClient
import id.masjid.signage.feature.setup.CityPreset
import id.masjid.signage.feature.setup.SetupDefaults
import java.io.File
import java.time.Duration
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth
import java.util.UUID
import kotlin.math.abs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext

/**
 * Coordinates Delta Version Polling against Firebase RTDB, Dual-Control Room WAL persistence,
 * SHA-256 media caching, MyQuran monthly sync, and SNTP/HTTP clock verification.
 */
class SyncEngine(
    private val context: Context,
    private val database: SignageDatabase,
    private val sessionStore: DeviceSessionStore,
    private val trustedClock: DefaultTrustedClock,
    private val sntpClient: SntpClient,
    private val authClient: FirebaseAuthRestClient,
    private val rtdbClient: FirebaseRtdbRestClient,
    private val myQuranClient: MyQuranClient,
    private val supabaseKeepAliveClient: SupabaseKeepAliveClient,
    val mediaStorageManager: MediaStorageManager,
) {
    private class DevicePairingInvalidException(
        message: String,
        cause: Throwable? = null,
    ) : IllegalStateException(message, cause)

    private val authMutex = Mutex()
    private val syncRunMutex = Mutex()
    private val _isOnline = MutableStateFlow(true)
    val isOnline: StateFlow<Boolean> = _isOnline.asStateFlow()

    @Volatile
    private var forceOverwriteLocalOnNextSync = false

    @Volatile
    private var lastSntpAttemptElapsedMs: Long = -1L

    @Volatile
    private var lastSntpSuccessElapsedMs: Long = -1L

    fun setNetworkAvailable(available: Boolean) {
        _isOnline.value = available
    }

    suspend fun calibrateClockOnceOnStartup(force: Boolean = false) = withContext(Dispatchers.IO) {
        val elapsed = SystemClock.elapsedRealtime()
        if (!force) {
            val lastSuccess = lastSntpSuccessElapsedMs
            if (lastSuccess >= 0L && elapsed - lastSuccess < SNTP_SUCCESS_RECHECK_INTERVAL_MS) {
                return@withContext
            }
            val lastAttempt = lastSntpAttemptElapsedMs
            if (lastAttempt >= 0L && elapsed - lastAttempt < SNTP_RETRY_BACKOFF_MS) {
                return@withContext
            }
        }
        lastSntpAttemptElapsedMs = elapsed
        val result = sntpClient.syncEpochMs()
        if (result != null) {
            lastSntpSuccessElapsedMs = SystemClock.elapsedRealtime()
            trustedClock.applyNetworkEpoch(result.networkEpochMs, "SNTP:${result.host}")
            logEvent("CLOCK", "SNTP sinkron via ${result.host}")
        }
    }

    suspend fun ensureAuthenticated(
        forceRefresh: Boolean = false,
        failedIdToken: String? = null,
    ): FirebaseAuthSession = authMutex.withLock {
        val current = sessionStore.current()
        val nowMs = trustedClock.nowEpochMs()
        val jwtExpMs = FirebaseAuthRestClient.extractJwtExpiryEpochMs(current.idToken)
        // Guard against historically poisoned future expiries (>2h ahead) or expired JWT payloads.
        val storedExpValid = current.tokenExpiresAtEpochMs > 0L &&
            current.tokenExpiresAtEpochMs - nowMs <= 7_200_000L &&
            nowMs < current.tokenExpiresAtEpochMs - 600_000L
        val jwtExpValid = jwtExpMs == null || (jwtExpMs - nowMs <= 7_200_000L && nowMs < jwtExpMs - 600_000L)
        val alreadyRefreshedByPeer = forceRefresh && !failedIdToken.isNullOrBlank() && current.idToken != failedIdToken

        if ((!forceRefresh || alreadyRefreshedByPeer) &&
            current.idToken.isNotBlank() &&
            current.refreshToken.isNotBlank() &&
            storedExpValid &&
            jwtExpValid
        ) {
            return@withLock FirebaseAuthSession(
                idToken = current.idToken,
                refreshToken = current.refreshToken,
                localId = current.uid,
                expiresAtEpochMs = jwtExpMs ?: current.tokenExpiresAtEpochMs,
            )
        }

        val isPaired = current.pairedMosqueId.isNotBlank()
        val session = if (current.refreshToken.isNotBlank()) {
            try {
                authClient.refreshToken(current.refreshToken).data
            } catch (err: Throwable) {
                if (isPaired) {
                    if (isPermanentRefreshTokenRejection(err)) {
                        throw DevicePairingInvalidException(
                            "Token sesi TV ditolak Firebase Auth. Buka Setup / Ganti Pairing untuk hubungkan ulang.",
                            err,
                        )
                    }
                    throw err
                }
                if (!isPermanentRefreshTokenRejection(err)) {
                    throw err
                }
                logEvent("AUTH", "Refresh token pre-pairing ditolak; membuat akun anonim baru.")
                authClient.signInAnonymously().data
            }
        } else {
            if (isPaired) {
                throw DevicePairingInvalidException(
                    "Sesi autentikasi TV tidak lengkap. Buka Setup / Ganti Pairing untuk hubungkan ulang.",
                )
            }
            authClient.signInAnonymously().data
        }
        sessionStore.saveAuthSession(session)
        return@withLock session
    }

    private suspend fun <T> withRtdbAuthRetry(
        initialAuth: FirebaseAuthSession,
        block: suspend (FirebaseAuthSession) -> T,
    ): Pair<FirebaseAuthSession, T> {
        return try {
            initialAuth to block(initialAuth)
        } catch (err: HttpStatusException) {
            if (err.statusCode == 401) {
                val refreshed = ensureAuthenticated(
                    forceRefresh = true,
                    failedIdToken = initialAuth.idToken,
                )
                refreshed to block(refreshed)
            } else {
                throw err
            }
        }
    }

    suspend fun generateAndRegisterPairingCode(): Result<String> = runCatching {
        val initial = ensureAuthenticated()
        val code = SetupDefaults.generateSixDigitPairingCode()
        withRtdbAuthRetry(initial) { session ->
            rtdbClient.registerPairingCode(code = code, uid = session.localId, idToken = session.idToken)
            logEvent("PAIRING", "Kode pairing TV dibuat (UID ${session.localId.take(8)}...)")
        }
        _isOnline.value = true
        code
    }.onFailure {
        _isOnline.value = false
        logEvent("PAIRING_ERR", "Gagal mendaftarkan kode pairing: ${it.message}")
    }

    suspend fun checkDeviceBindingAndSync(): String? = runCatching {
        val initial = ensureAuthenticated()
        val (_, boundMosqueId) = withRtdbAuthRetry(initial) { session ->
            rtdbClient.fetchDeviceBinding(session.localId, session.idToken).data
        }
        val validMosqueId = boundMosqueId?.takeIf { it.isNotBlank() } ?: return@runCatching null

        sessionStore.setPairedMosque(validMosqueId)
        forceOverwriteLocalOnNextSync = true
        logEvent("PAIRING", "TV terpasang ke masjid: $validMosqueId")
        syncNow(forceFull = true)
        validMosqueId
    }.getOrNull()

    suspend fun syncNow(forceFull: Boolean = false): Boolean = withContext(Dispatchers.IO) {
        if (forceFull) {
            syncRunMutex.withLock {
                executeSyncNow(forceFull = true)
            }
        } else {
            if (!syncRunMutex.tryLock()) return@withContext false
            try {
                executeSyncNow(forceFull = false)
            } finally {
                syncRunMutex.unlock()
            }
        }
    }

    private suspend fun executeSyncNow(forceFull: Boolean): Boolean {
        val sessionState = sessionStore.current()
        val mosqueId = sessionState.pairedMosqueId
        if (mosqueId.isBlank()) {
            // Even in offline/local standalone mode, refresh MyQuran monthly schedule if online.
            if (sessionState.isStandaloneLocal && !isOfflineOnlyPrayerSource(sessionState.prayerSource)) {
                refreshMyQuranMonthlyIfNeeded(sessionState.myQuranCityId)
            }
            return false
        }

        return runCatching {
            calibrateClockOnceOnStartup()
            val (authAfterPoll, poll) = withRtdbAuthRetry(ensureAuthenticated()) { auth ->
                rtdbClient.fetchSyncVersion(
                    mosqueId = mosqueId,
                    idToken = auth.idToken,
                    ifNoneMatch = if (forceFull) null else sessionState.lastEtag.ifBlank { null },
                )
            }
            var activeAuth = authAfterPoll
            _isOnline.value = true

            val currentSyncState = database.syncStateDao().get()
            val localVersion = currentSyncState?.localSyncVersion ?: 0L
            val versionChanged = !poll.notModified && poll.syncVersion != null && poll.syncVersion != localVersion
            val needsFullPull = forceFull || versionChanged

            if (needsFullPull) {
                val (authAfterPayload, payloadResp) = withRtdbAuthRetry(activeAuth) { auth ->
                    rtdbClient.fetchMosqueData(mosqueId, auth.idToken)
                }
                activeAuth = authAfterPayload
                val payload = payloadResp.data
                val pinResp = runCatching {
                    withRtdbAuthRetry(activeAuth) { auth ->
                        rtdbClient.fetchTvPinHash(mosqueId, auth.idToken).data
                    }.second
                }.getOrNull()
                val nowMs = trustedClock.nowEpochMs()

                val cityChanged = payload.config.myquranCityId.isNotBlank() &&
                    payload.config.myquranCityId != sessionState.myQuranCityId
                if (cityChanged) {
                    database.prayerScheduleApiDao().deleteAll()
                }

                val overwriteLocal = forceOverwriteLocalOnNextSync
                persistCloudPayloadAtomically(mosqueId, payload, pinResp, nowMs, overwriteLocal = overwriteLocal)
                forceOverwriteLocalOnNextSync = false
                sessionStore.updateCloudSyncMeta(
                    eTag = poll.eTag,
                    cityId = payload.config.myquranCityId,
                    prayerSource = payload.config.prayerSource,
                    slideIntervalSec = payload.config.slideIntervalSec,
                )

                syncLogoAndMedia(
                    logoUrl = payload.config.logoUrl,
                    logoSha256 = payload.config.logoSha256,
                    nowEpochMs = nowMs,
                )
                if (!isOfflineOnlyPrayerSource(payload.config.prayerSource)) {
                    refreshMyQuranMonthlyIfNeeded(payload.config.myquranCityId.ifBlank { sessionState.myQuranCityId })
                }
                logEvent("SYNC", "Sinkronisasi v${payload.meta.syncVersion} berhasil")
            } else {
                val nowMs = trustedClock.nowEpochMs()
                if (currentSyncState != null) {
                    database.syncStateDao().upsert(
                        currentSyncState.copy(lastSyncAtEpochMs = nowMs, lastError = null),
                    )
                }
                if (!isOfflineOnlyPrayerSource(sessionState.prayerSource)) {
                    refreshMyQuranMonthlyIfNeeded(sessionState.myQuranCityId)
                }
            }
            true
        }.getOrElse { err ->
            _isOnline.value = false
            val formattedError = diagnoseSyncError(mosqueId, err)
            val currentSyncState = database.syncStateDao().get()
            database.syncStateDao().upsert(
                (currentSyncState ?: SyncStateEntity(mosqueId = mosqueId, localSyncVersion = 0L, lastSyncAtEpochMs = 0L))
                    .copy(lastError = formattedError.take(160)),
            )
            logEvent("SYNC_ERR", "Sinkron gagal (lanjut mode offline): $formattedError")
            false
        }
    }

    private fun isPermanentRefreshTokenRejection(err: Throwable): Boolean {
        val http = err as? HttpStatusException ?: return false
        if (http.statusCode != 400) return false
        val body = http.responseBody.uppercase()
        return body.contains("INVALID_REFRESH_TOKEN") ||
            body.contains("TOKEN_EXPIRED") ||
            body.contains("USER_DISABLED") ||
            body.contains("USER_NOT_FOUND") ||
            body.contains("INVALID_GRANT")
    }

    private suspend fun diagnoseSyncError(mosqueId: String, err: Throwable): String {
        if (err is DevicePairingInvalidException) {
            return err.message ?: "Sesi pairing TV tidak valid. Buka Setup / Ganti Pairing."
        }
        if (err is HttpStatusException && err.statusCode == 401) {
            val current = sessionStore.current()
            if (current.uid.isNotBlank() && current.idToken.isNotBlank()) {
                val bindingResult = runCatching {
                    rtdbClient.fetchDeviceBinding(current.uid, current.idToken).data
                }
                if (bindingResult.isSuccess) {
                    val boundMosqueId = bindingResult.getOrNull()
                    if (boundMosqueId.isNullOrBlank() || boundMosqueId != mosqueId) {
                        return "Perangkat tidak terdaftar di Portal DKM (UID ${current.uid.take(8)}). Buka Setup / Ganti Pairing untuk hubungkan ulang."
                    }
                }
            }
        }
        return err.message ?: err.javaClass.simpleName
    }

    private suspend fun persistCloudPayloadAtomically(
        mosqueId: String,
        payload: id.masjid.signage.core.network.MosquePayloadDto,
        pinHash: String?,
        nowEpochMs: Long,
        overwriteLocal: Boolean = false,
    ) {
        val existingConfig = database.mosqueConfigDao().observeAllOnce()
            ?: emptyMap()
        val configUpdates = MosqueConfigMapper.mergeCloudSectionsLww(
            existingRows = existingConfig,
            remote = payload.config,
            fallbackNowMs = nowEpochMs,
            overwriteLocal = overwriteLocal,
        )
        val existingMediaById = database.mediaItemDao().getAll().associateBy { it.id }

        val incomingMedia = payload.mediaItems.entries.sortedBy { it.value.order }.map { (id, dto) ->
            val prev = existingMediaById[id]
            val keepVerified = prev != null &&
                prev.sha256.equals(dto.sha256, ignoreCase = true) &&
                prev.status == "VERIFIED" &&
                !prev.localPath.isNullOrBlank() &&
                File(prev.localPath!!).exists()
            MediaItemEntity(
                id = id,
                type = dto.type.uppercase(),
                remoteUrl = dto.url,
                storagePath = dto.storagePath,
                sha256 = dto.sha256.lowercase(),
                durationSec = dto.durationSec.coerceIn(10, 60),
                sortOrder = dto.order,
                status = if (keepVerified) "VERIFIED" else "PENDING",
                localPath = if (keepVerified) prev.localPath else null,
                sizeBytes = dto.sizeBytes,
                expiresAt = dto.expiresAt?.trim()?.ifBlank { null },
            )
        }

        val cloudQuotes = payload.quotes.entries.sortedBy { it.value.order }.map { (id, q) ->
            QuoteEntity(
                id = id,
                text = q.text,
                source = q.source,
                sortOrder = q.order,
                active = q.active,
                origin = "CLOUD",
            )
        }

        val aiQuoteScheduleEntities = buildList {
            payload.aiQuoteSchedule.toSortedMap().forEach { (dateIso, slotMap) ->
                slotMap.forEach { (slotRaw, entries) ->
                    val slotName = slotRaw.trim().uppercase()
                    entries.forEachIndexed { idx, entry ->
                        val cleanText = entry.text.trim()
                        val cleanSource = entry.source.trim()
                        if (cleanText.isNotEmpty() && cleanSource.isNotEmpty()) {
                            add(
                                AiQuoteScheduleEntity(
                                    id = "${dateIso}_${slotName}_$idx",
                                    dateIso = dateIso.trim(),
                                    prayerSlot = slotName,
                                    corpusId = entry.corpusId.trim(),
                                    kind = entry.kind.trim().uppercase().ifBlank { "QURAN" },
                                    text = cleanText,
                                    source = cleanSource,
                                    sortOrder = idx,
                                ),
                            )
                        }
                    }
                }
            }
        }

        val cloudTexts = payload.runningTexts.entries.sortedBy { it.value.order }.map { (id, r) ->
            RunningTextEntity(
                id = id,
                text = r.text,
                sortOrder = r.order,
                active = r.active,
                origin = "CLOUD",
            )
        }

        val financeEntity = payload.financeSummary?.let { f ->
            FinanceSummaryEntity(
                periodStart = f.periodStart,
                periodEnd = f.periodEnd,
                periodLabel = f.periodLabel,
                cycleMode = f.cycleMode,
                openingBalance = f.openingBalance,
                totalIncome = f.totalIncome,
                totalExpense = f.totalExpense,
                closingBalance = f.closingBalance,
                recentTransactionsJson = NetworkJson.encodeToString(f.recentTransactions),
                computedAtEpochMs = f.computedAt,
                ledgerRev = f.ledgerRev,
            )
        }

        val officersEntity = payload.fridayOfficers?.let { o ->
            FridayOfficersEntity(
                date = o.date,
                imamKhatib = o.imamKhatib,
                muadzin = o.muadzin,
                displayRule = o.displayRule,
            )
        }

        database.withTransaction {
            database.syncStateDao().upsert(
                SyncStateEntity(
                    mosqueId = mosqueId,
                    localSyncVersion = payload.meta.syncVersion,
                    lastSyncAtEpochMs = nowEpochMs,
                    lastError = null,
                ),
            )
            if (configUpdates.isNotEmpty()) {
                database.mosqueConfigDao().upsertAll(configUpdates)
            }
            if (officersEntity != null) {
                database.fridayOfficersDao().upsert(officersEntity)
            } else {
                database.fridayOfficersDao().deleteAll()
            }
            database.quoteDao().deleteOfflineSeeds()
            database.quoteDao().deleteByOrigin("CLOUD")
            if (cloudQuotes.isNotEmpty()) database.quoteDao().upsertAll(cloudQuotes)

            database.aiQuoteScheduleDao().deleteAll()
            if (aiQuoteScheduleEntities.isNotEmpty()) {
                database.aiQuoteScheduleDao().upsertAll(aiQuoteScheduleEntities)
            }

            database.runningTextDao().deleteOfflineSeeds()
            database.runningTextDao().deleteByOrigin("CLOUD")
            if (cloudTexts.isNotEmpty()) database.runningTextDao().upsertAll(cloudTexts)

            val incomingIds = incomingMedia.map { it.id }
            if (incomingIds.isEmpty()) {
                database.mediaItemDao().deleteAll()
            } else {
                database.mediaItemDao().deleteRemoved(incomingIds)
                database.mediaItemDao().upsertAll(incomingMedia)
            }

            if (financeEntity != null) {
                database.financeSummaryDao().upsert(financeEntity)
            } else {
                database.financeSummaryDao().deleteAll()
            }

            if (!pinHash.isNullOrBlank()) {
                val sec = database.adminSecurityDao().get()
                database.adminSecurityDao().upsert(
                    AdminSecurityEntity(
                        tvPinHash = pinHash,
                        failedAttempts = sec?.failedAttempts ?: 0,
                        lockUntilEpochMs = sec?.lockUntilEpochMs ?: 0L,
                    ),
                )
            }
        }
        // K-06: Immediately flush WAL journal back into primary db file after transaction.
        database.checkpointTruncate()
    }

    private suspend fun syncLogoAndMedia(
        logoUrl: String,
        logoSha256: String,
        nowEpochMs: Long,
    ) {
        val activeShas = mutableSetOf<String>()
        if (logoUrl.isNotBlank() && logoSha256.length == 64) {
            activeShas += logoSha256.lowercase()
            when (val res = mediaStorageManager.downloadAndVerify(logoUrl, logoSha256, "IMAGE", "logo/logo.webp")) {
                is MediaDownloadOutcome.Verified -> sessionStore.updateLogoLocalPath(res.file.absolutePath)
                else -> Unit
            }
        } else {
            sessionStore.updateLogoLocalPath("")
        }

        val items = database.mediaItemDao().getAll()
        items.forEach { item -> activeShas += item.sha256.lowercase() }

        for (item in items) {
            if (item.status == "VERIFIED" && !item.localPath.isNullOrBlank() && File(item.localPath!!).exists()) {
                continue
            }
            when (val res = mediaStorageManager.downloadAndVerify(item.remoteUrl, item.sha256, item.type, item.storagePath)) {
                is MediaDownloadOutcome.Verified -> {
                    database.mediaItemDao().updateDownloadStatus(item.id, "VERIFIED", res.file.absolutePath)
                }

                is MediaDownloadOutcome.SkippedLowStorage -> {
                    database.mediaItemDao().updateDownloadStatus(item.id, "FAILED", null)
                    logEvent("STORAGE", res.reason)
                }

                is MediaDownloadOutcome.Failed -> {
                    database.mediaItemDao().updateDownloadStatus(item.id, "FAILED", null)
                    logEvent("MEDIA_ERR", "${item.id}: ${res.reason}")
                }
            }
        }

        val purge = mediaStorageManager.purgeOrphans(activeShas, nowEpochMs)
        if (purge.deletedOrphanCount > 0 || purge.deletedStalePartCount > 0) {
            logEvent(
                "MEDIA_GC",
                "Bersihkan ${purge.deletedOrphanCount} orphan, ${purge.deletedStalePartCount} .part (${purge.freedBytes / 1024} KB)",
            )
        }
    }

    suspend fun refreshMyQuranMonthlyIfNeeded(cityId: String) = runCatching {
        val today = trustedClock.nowWib().toLocalDate()
        val existingToday = database.prayerScheduleApiDao().getByDate(today.toString())
        val needsCurrentMonth = existingToday == null
        val nearEndOfMonth = today.dayOfMonth >= 25
        val targetMonths = buildList {
            if (needsCurrentMonth) add(YearMonth.from(today))
            if (nearEndOfMonth) {
                val nextMonth = YearMonth.from(today.plusMonths(1))
                val nextFirst = database.prayerScheduleApiDao().getByDate(nextMonth.atDay(1).toString())
                if (nextFirst == null) add(nextMonth)
            }
        }

        val nowMs = trustedClock.nowEpochMs()
        for (ym in targetMonths) {
            val data = myQuranClient.fetchMonthlySchedule(cityId, ym).data
            val rows = data.jadwal.entries.mapNotNull { (dateIso, slot) ->
                if (slot.subuh.isBlank() || slot.maghrib.isBlank()) return@mapNotNull null
                PrayerScheduleApiEntity(
                    dateIso = dateIso,
                    subuh = slot.subuh,
                    terbit = slot.terbit,
                    dhuha = slot.dhuha,
                    zuhur = slot.dzuhur,
                    asar = slot.ashar,
                    magrib = slot.maghrib,
                    isya = slot.isya,
                    source = "MYQURAN",
                    fetchedAtEpochMs = nowMs,
                )
            }
            if (rows.isNotEmpty()) {
                database.prayerScheduleApiDao().upsertAll(rows)
            }
        }
        database.prayerScheduleApiDao().deleteOlderThan(today.minusDays(7).toString())
    }

    /**
     * Resolves daily schedule with cross-validation guard (K-01): prefers cached MyQuran API when
     * prayerSource != INTERNAL_MEEUS and deviates <= 10 minutes from Meeus, otherwise uses offline hisab.
     */
    suspend fun resolveDailySchedule(
        date: LocalDate,
        config: PrayerEngineConfig,
        prayerSource: String,
    ): DailyPrayerSchedule {
        val meeus = MeeusPrayerCalculator.calculate(
            date = date,
            latitudeDeg = config.latitude,
            longitudeDeg = config.longitude,
            elevationM = config.elevationM,
        )
        if (isOfflineOnlyPrayerSource(prayerSource)) {
            return meeus.applyOffsets(config.prayerOffsets)
        }

        val apiRow = database.prayerScheduleApiDao().getByDate(date.toString())
        if (apiRow != null) {
            val parsed = runCatching {
                DailyPrayerSchedule(
                    date = date,
                    subuh = LocalTime.parse(apiRow.subuh),
                    terbit = LocalTime.parse(apiRow.terbit),
                    dhuha = LocalTime.parse(apiRow.dhuha),
                    zuhur = LocalTime.parse(apiRow.zuhur),
                    asar = LocalTime.parse(apiRow.asar),
                    magrib = LocalTime.parse(apiRow.magrib),
                    isya = LocalTime.parse(apiRow.isya),
                    source = "MYQURAN",
                )
            }.getOrNull()

            if (parsed != null) {
                val maxDeltaMin = maxOf(
                    abs(Duration.between(meeus.subuh, parsed.subuh).toMinutes()),
                    abs(Duration.between(meeus.zuhur, parsed.zuhur).toMinutes()),
                    abs(Duration.between(meeus.magrib, parsed.magrib).toMinutes()),
                )
                if (maxDeltaMin <= 10L) {
                    return parsed.applyOffsets(config.prayerOffsets)
                }
                logEvent("HISAB_ANOMALY", "Jadwal API $date selisih ${maxDeltaMin}m dari hisab; fallback Meeus.")
            }
        }
        return meeus.applyOffsets(config.prayerOffsets)
    }

    suspend fun completeStandaloneLocalSetup(
        mosqueName: String,
        address: String,
        preset: CityPreset,
        hashedPin: String,
    ) {
        val nowMs = trustedClock.nowEpochMs()
        val identityJson = NetworkJson.encodeToString(
            IdentitySectionPayload(
                name = mosqueName,
                address = address,
                myquranCityId = preset.myQuranCityId,
            ),
        )
        val prayerJson = NetworkJson.encodeToString(
            PrayerSectionPayload(
                latitude = preset.latitude,
                longitude = preset.longitude,
                elevationM = preset.elevationM,
            ),
        )
        database.withTransaction {
            database.mosqueConfigDao().upsertAll(
                listOf(
                    MosqueConfigEntity(ConfigSectionKeys.IDENTITY, identityJson, nowMs, "LOCAL"),
                    MosqueConfigEntity(ConfigSectionKeys.PRAYER, prayerJson, nowMs, "LOCAL"),
                    MosqueConfigEntity(ConfigSectionKeys.AUDIO, NetworkJson.encodeToString(AudioSectionPayload()), nowMs, "LOCAL"),
                    MosqueConfigEntity(ConfigSectionKeys.STANDBY, NetworkJson.encodeToString(StandbySectionPayload()), nowMs, "LOCAL"),
                    MosqueConfigEntity(ConfigSectionKeys.FINANCE_DISPLAY, NetworkJson.encodeToString(FinanceDisplaySectionPayload(showOnTv = false)), nowMs, "LOCAL"),
                ),
            )
            database.adminSecurityDao().upsert(AdminSecurityEntity(tvPinHash = hashedPin))
            database.syncStateDao().upsert(
                SyncStateEntity(mosqueId = "LOCAL_STANDALONE", localSyncVersion = 0L, lastSyncAtEpochMs = nowMs),
            )
        }
        OfflineMosqueDefaults.seedQuotesAndTextsIfEmpty(database)
        database.checkpointTruncate()
        sessionStore.setStandaloneMode(preset.myQuranCityId)
        logEvent("SETUP", "Setup Mode Lokal selesai untuk $mosqueName")
    }

    suspend fun saveLocalIdentity(name: String, address: String) {
        val nowMs = trustedClock.nowEpochMs()
        val current = database.mosqueConfigDao().getSection(ConfigSectionKeys.IDENTITY)?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<IdentitySectionPayload>(it) }.getOrNull()
        } ?: IdentitySectionPayload()
        val updated = current.copy(name = name, address = address)
        database.mosqueConfigDao().upsert(
            MosqueConfigEntity(
                section = ConfigSectionKeys.IDENTITY,
                jsonPayload = NetworkJson.encodeToString(updated),
                updatedAtEpochMs = nowMs,
                source = "LOCAL",
            ),
        )
        database.checkpointTruncate()
        logEvent("ADMIN_LOCAL", "Identitas masjid diubah secara lokal")
    }

    suspend fun saveLocalPrayerAndPhaseConfig(
        config: PrayerEngineConfig,
        prayerSource: String,
        advanceHijriAtMagrib: Boolean,
    ) {
        val nowMs = trustedClock.nowEpochMs()
        database.withTransaction {
            database.mosqueConfigDao().upsertAll(
                listOf(
                    MosqueConfigEntity(
                        section = ConfigSectionKeys.PRAYER,
                        jsonPayload = NetworkJson.encodeToString(
                            PrayerSectionPayload(
                                latitude = config.latitude,
                                longitude = config.longitude,
                                elevationM = config.elevationM,
                                hijriOffsetDays = config.hijriOffsetDays,
                                prayerOffsets = config.prayerOffsets,
                                phaseDurationsSec = config.phaseDurationsSec,
                            ),
                        ),
                        updatedAtEpochMs = nowMs,
                        source = "LOCAL",
                    ),
                    MosqueConfigEntity(
                        section = ConfigSectionKeys.AUDIO,
                        jsonPayload = NetworkJson.encodeToString(AudioSectionPayload(config.audioSettings)),
                        updatedAtEpochMs = nowMs,
                        source = "LOCAL",
                    ),
                    MosqueConfigEntity(
                        section = ConfigSectionKeys.STANDBY,
                        jsonPayload = NetworkJson.encodeToString(StandbySectionPayload(config.standby)),
                        updatedAtEpochMs = nowMs,
                        source = "LOCAL",
                    ),
                ),
            )
        }
        sessionStore.updatePrayerPreferences(prayerSource, advanceHijriAtMagrib)
        database.checkpointTruncate()
        logEvent("ADMIN_LOCAL", "Pengaturan sholat, fase & siaga disimpan lokal")
    }

    suspend fun saveLocalFinanceVisibility(showOnTv: Boolean) {
        val nowMs = trustedClock.nowEpochMs()
        val existing = database.mosqueConfigDao().getSection(ConfigSectionKeys.FINANCE_DISPLAY)?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<FinanceDisplaySectionPayload>(it) }.getOrNull()
        } ?: FinanceDisplaySectionPayload()
        database.mosqueConfigDao().upsert(
            MosqueConfigEntity(
                section = ConfigSectionKeys.FINANCE_DISPLAY,
                jsonPayload = NetworkJson.encodeToString(existing.copy(showOnTv = showOnTv)),
                updatedAtEpochMs = nowMs,
                source = "LOCAL",
            ),
        )
        database.checkpointTruncate()
    }

    suspend fun saveLocalFridayOfficers(date: String, imamKhatib: String, muadzin: String, rule: String) {
        database.fridayOfficersDao().upsert(
            FridayOfficersEntity(date = date, imamKhatib = imamKhatib, muadzin = muadzin, displayRule = rule),
        )
        database.checkpointTruncate()
        logEvent("ADMIN_LOCAL", "Petugas Jumat diperbarui secara lokal")
    }

    suspend fun addLocalQuote(text: String, source: String) {
        val count = database.quoteDao().getAllOnce().size
        database.quoteDao().upsert(
            QuoteEntity(
                id = "local_q_${UUID.randomUUID().toString().take(8)}",
                text = text,
                source = source,
                sortOrder = count + 1,
                active = true,
                origin = "LOCAL",
            ),
        )
        database.checkpointTruncate()
    }

    suspend fun toggleQuoteActive(id: String, active: Boolean) {
        val item = database.quoteDao().getAllOnce().firstOrNull { it.id == id } ?: return
        database.quoteDao().upsert(item.copy(active = active))
    }

    suspend fun deleteQuote(id: String) {
        database.quoteDao().deleteById(id)
    }

    suspend fun addLocalRunningText(text: String) {
        val count = database.runningTextDao().getAllOnce().size
        database.runningTextDao().upsert(
            RunningTextEntity(
                id = "local_r_${UUID.randomUUID().toString().take(8)}",
                text = text,
                sortOrder = count + 1,
                active = true,
                origin = "LOCAL",
            ),
        )
        database.checkpointTruncate()
    }

    suspend fun toggleRunningTextActive(id: String, active: Boolean) {
        val item = database.runningTextDao().getAllOnce().firstOrNull { it.id == id } ?: return
        database.runningTextDao().upsert(item.copy(active = active))
    }

    suspend fun deleteRunningText(id: String) {
        database.runningTextDao().deleteById(id)
    }

    suspend fun purgeMediaCacheManually() {
        val activeShas = database.mediaItemDao().getAll().map { it.sha256.lowercase() }.toSet()
        val report = mediaStorageManager.purgeOrphans(activeShas, trustedClock.nowEpochMs())
        logEvent("MEDIA_GC", "Pembersihan manual: ${report.deletedOrphanCount} file usang")
    }

    suspend fun persistAdminLockout(lockout: LockoutState) {
        val current = database.adminSecurityDao().get() ?: return
        database.adminSecurityDao().upsert(
            current.copy(
                failedAttempts = lockout.failedAttempts,
                lockUntilEpochMs = lockout.lockUntilEpochMs,
            ),
        )
    }

    suspend fun pingSupabaseKeepAlive(): Boolean = runCatching {
        supabaseKeepAliveClient.pingKeepAlive().data
    }.getOrDefault(false)

    suspend fun reportDeviceHealth(appVersion: String) {
        val state = sessionStore.current()
        if (state.pairedMosqueId.isBlank()) return
        val memInfo = Debug.MemoryInfo().also { Debug.getMemoryInfo(it) }
        val pssMb = memInfo.totalPss / 1024
        val storage = mediaStorageManager.inspectStorage()
        val freeMb = storage.usableBytes / MediaStorageManager.BYTES_PER_MB
        val syncState = database.syncStateDao().get()
        val nowMs = trustedClock.nowEpochMs()

        runCatching {
            withRtdbAuthRetry(ensureAuthenticated()) { auth ->
                rtdbClient.reportDeviceHealth(
                    mosqueId = state.pairedMosqueId,
                    uid = auth.localId,
                    idToken = auth.idToken,
                    health = DeviceHealthPayloadDto(
                        appVersion = appVersion,
                        pssMb = pssMb,
                        freeStorageMb = freeMb,
                        lastSyncAt = syncState?.lastSyncAtEpochMs ?: 0L,
                        ts = nowMs,
                    ),
                )
            }
            _isOnline.value = true
        }.onFailure {
            _isOnline.value = false
        }
    }

    suspend fun logEvent(category: String, message: String) {
        runCatching {
            database.eventLogDao().appendAndTrim(
                category = category,
                message = message.take(240),
                nowEpochMs = trustedClock.nowEpochMs(),
            )
        }
    }

    private suspend fun id.masjid.signage.core.database.MosqueConfigDao.observeAllOnce(): Map<String, MosqueConfigEntity>? {
        return runCatching {
            listOf(
                ConfigSectionKeys.IDENTITY,
                ConfigSectionKeys.PRAYER,
                ConfigSectionKeys.AUDIO,
                ConfigSectionKeys.STANDBY,
                ConfigSectionKeys.FINANCE_DISPLAY,
                ConfigSectionKeys.AI_QUOTES,
            ).mapNotNull { getSection(it) }.associateBy { it.section }
        }.getOrNull()
    }

    private suspend fun id.masjid.signage.core.database.QuoteDao.getAllOnce(): List<QuoteEntity> {
        return observeAll().first()
    }

    private fun isOfflineOnlyPrayerSource(source: String): Boolean {
        val norm = source.trim().uppercase()
        return norm == "INTERNAL" || norm == "INTERNAL_MEEUS"
    }

    private suspend fun id.masjid.signage.core.database.RunningTextDao.getAllOnce(): List<RunningTextEntity> {
        return observeAll().first()
    }

    companion object {
        private const val SNTP_SUCCESS_RECHECK_INTERVAL_MS = 6L * 60L * 60L * 1000L
        private const val SNTP_RETRY_BACKOFF_MS = 15L * 60L * 1000L
    }
}
