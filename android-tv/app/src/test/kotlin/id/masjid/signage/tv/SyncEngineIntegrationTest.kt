package id.masjid.signage.tv

import android.content.Context
import androidx.datastore.preferences.core.PreferenceDataStoreFactory
import androidx.test.core.app.ApplicationProvider
import com.google.common.truth.Truth.assertThat
import id.masjid.signage.core.database.PrayerScheduleApiEntity
import id.masjid.signage.core.database.SignageDatabase
import id.masjid.signage.core.database.SyncStateEntity
import id.masjid.signage.core.media.MediaStorageManager
import id.masjid.signage.core.network.FirebaseAuthRestClient
import id.masjid.signage.core.network.FirebaseAuthSession
import id.masjid.signage.core.network.FirebaseRtdbRestClient
import id.masjid.signage.core.network.MyQuranClient
import id.masjid.signage.core.network.SupabaseKeepAliveClient
import id.masjid.signage.core.prayer.MeeusPrayerCalculator
import id.masjid.signage.core.prayer.PrayerEngineConfig
import id.masjid.signage.core.security.Pbkdf2Sha256
import id.masjid.signage.core.time.DefaultTrustedClock
import id.masjid.signage.core.time.SntpClient
import id.masjid.signage.core.time.TimePersistence
import id.masjid.signage.core.time.TrustedClock
import id.masjid.signage.feature.setup.SetupDefaults
import id.masjid.signage.tv.sync.DeviceSessionStore
import id.masjid.signage.tv.sync.SyncEngine
import java.io.File
import java.security.MessageDigest
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import okio.Buffer
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35], application = android.app.Application::class)
class SyncEngineIntegrationTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer
    private lateinit var database: SignageDatabase
    private lateinit var trustedClock: DefaultTrustedClock
    private lateinit var mediaDir: File
    private lateinit var sessionStore: DeviceSessionStore
    private lateinit var engine: SyncEngine

    private var savedClockEpochMs: Long? = 1_794_900_000_000L

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        val context = ApplicationProvider.getApplicationContext<Context>()
        database = SignageDatabase.build(context)
        mediaDir = tempFolder.newFolder("media_integration")
        sessionStore = DeviceSessionStore(
            context = context,
            dataStore = PreferenceDataStoreFactory.create {
                tempFolder.newFile("device_session.preferences_pb")
            },
        )

        val persistence = object : TimePersistence {
            override suspend fun readLastKnownGoodEpochMs(): Long? = savedClockEpochMs
            override suspend fun writeLastKnownGoodEpochMs(epochMs: Long) {
                savedClockEpochMs = epochMs
            }
        }
        trustedClock = DefaultTrustedClock(persistence)
        val httpClient = OkHttpClient()
        val baseUrl = server.url("/").toString().trimEnd('/')
        val dateHook: suspend (String?, String) -> Unit = { dateHdr, src ->
            trustedClock.applyHttpDateHeader(dateHdr, src)
        }

        engine = SyncEngine(
            context = context,
            database = database,
            sessionStore = sessionStore,
            trustedClock = trustedClock,
            sntpClient = SntpClient(hosts = emptyList()),
            authClient = FirebaseAuthRestClient(
                client = httpClient,
                apiKey = "test-key",
                currentEpochMs = { trustedClock.nowEpochMs() },
                onHttpDateHeader = dateHook,
                identityBaseUrl = baseUrl,
                secureTokenBaseUrl = baseUrl,
            ),
            rtdbClient = FirebaseRtdbRestClient(
                client = httpClient,
                onHttpDateHeader = dateHook,
                baseUrl = baseUrl,
            ),
            myQuranClient = MyQuranClient(
                client = httpClient,
                onHttpDateHeader = dateHook,
                baseUrl = baseUrl,
            ),
            supabaseKeepAliveClient = SupabaseKeepAliveClient(
                client = httpClient,
                apiKey = "sb-test",
                onHttpDateHeader = dateHook,
                baseUrl = baseUrl,
            ),
            mediaStorageManager = MediaStorageManager(mediaDir, httpClient) { 2_000_000_000L },
        )
    }

    @After
    fun tearDown() {
        database.close()
        server.close()
    }

    @Test
    fun syncPipeline_authenticatesPairsDownloadsShaVerifiedMedia_andZeroEgressOnUnchangedVersion() = runTest {
        val posterBytes = "verified-kajian-poster-webp-bytes".toByteArray()
        val posterSha = MessageDigest.getInstance("SHA-256")
            .digest(posterBytes)
            .joinToString("") { "%02x".format(it) }
        val pinHash = Pbkdf2Sha256.hashPin("654321".toCharArray(), iterations = 10_000)
        val today = trustedClock.nowWib().toLocalDate()

        // 1. accounts:signUp -> 2. deviceBindings/{uid} -> 3. syncVersion -> 4. full mosque JSON
        // -> 5. tvPin -> 6. poster binary download -> 7. MyQuran monthly schedule
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"idToken":"tok-1","refreshToken":"ref-1","localId":"tv-uid-1","expiresIn":"3600"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).body("\"Masjid-royal-campaka\"").build())
        val rfcNow = DateTimeFormatter.RFC_1123_DATE_TIME.format(trustedClock.nowWib().withZoneSameInstant(ZoneOffset.UTC))
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .addHeader("ETag", "v7")
                .addHeader("Date", rfcNow)
                .body("7")
                .build(),
        )
        val posterUrl = server.url("/mosque-media/poster1.webp").toString()
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "meta": { "syncVersion": 7, "lastUpdated": 1794910000000 },
                      "config": {
                        "name": "Masjid Royal Campaka",
                        "address": "Perumnas Royal Campaka Purwakarta",
                        "prayerSource": "AUTO",
                        "myquranCityId": "38af86134b65d0f10fe33d30dd76442e",
                        "aiQuotes": {
                          "enabled": true,
                          "maxActiveAiQuotes": 2,
                          "allowedKinds": ["QURAN", "HADITH_SHAHIH"]
                        }
                      },
                      "quotes": {
                        "q1": { "text": "Shalat tiang agama", "source": "HR. Baihaqi", "order": 1, "active": true }
                      },
                      "aiQuoteSchedule": {
                        "$today": {
                          "SUBUH": [
                            { "corpusId": "qs-20-14", "kind": "QURAN", "text": "Tegakkanlah salat untuk mengingat-Ku.", "source": "QS. Taha: 14" }
                          ]
                        }
                      },
                      "runningTexts": {
                        "r1": { "text": "Kajian Ahad Pagi", "order": 1, "active": true }
                      },
                      "mediaItems": {
                        "m1": {
                          "type": "IMAGE",
                          "url": "$posterUrl",
                          "storagePath": "mosques/Masjid-royal-campaka/media/m1.webp",
                          "sha256": "$posterSha",
                          "sizeBytes": ${posterBytes.size},
                          "durationSec": 20,
                          "order": 1,
                          "expiresAt": "2026-12-31"
                        }
                      }
                    }
                    """.trimIndent(),
                )
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).body("\"$pinHash\"").build())
        server.enqueue(MockResponse.Builder().code(200).body(Buffer().write(posterBytes)).build())
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "status": true,
                      "data": {
                        "id": "38af86134b65d0f10fe33d30dd76442e",
                        "jadwal": {
                          "$today": {
                            "imsak": "03:54",
                            "subuh": "04:04",
                            "terbit": "05:20",
                            "dhuha": "05:49",
                            "dzuhur": "11:37",
                            "ashar": "14:58",
                            "maghrib": "17:48",
                            "isya": "19:01"
                          }
                        }
                      }
                    }
                    """.trimIndent(),
                )
                .build(),
        )

        val paired = engine.checkDeviceBindingAndSync()
        assertThat(paired).isEqualTo("Masjid-royal-campaka")
        assertThat(database.syncStateDao().get()?.localSyncVersion).isEqualTo(7L)
        assertThat(database.adminSecurityDao().get()?.tvPinHash).isEqualTo(pinHash)

        val verifiedMedia = database.mediaItemDao().observeVerified().first()
        assertThat(verifiedMedia).hasSize(1)
        assertThat(File(verifiedMedia.first().localPath!!).exists()).isTrue()
        assertThat(verifiedMedia.first().expiresAt).isEqualTo("2026-12-31")

        val syncedAiQuotes = database.aiQuoteScheduleDao().getAll()
        assertThat(syncedAiQuotes).hasSize(1)
        assertThat(syncedAiQuotes.first().prayerSlot).isEqualTo("SUBUH")
        assertThat(syncedAiQuotes.first().source).isEqualTo("QS. Taha: 14")

        // Second poll returns HTTP 304 Not Modified -> 0 extra downloads (AC-05).
        val countBeforePoll2 = server.requestCount
        server.enqueue(MockResponse.Builder().code(304).addHeader("ETag", "v7").build())
        val syncedSecond = engine.syncNow(forceFull = false)
        assertThat(syncedSecond).isTrue()
        assertThat(server.requestCount - countBeforePoll2).isEqualTo(1)
    }

    @Test
    fun resolveDailySchedule_rejectsCorruptApiDeltaAbove10Min_andFallsBackToMeeus() = runTest {
        val date = LocalDate.of(2026, 11, 17)
        val expectedMeeus = MeeusPrayerCalculator.calculate(date)

        // Inject severely off API row (Subuh 01:00 vs ~04:04) -> triggers K-01 fallback guard.
        database.prayerScheduleApiDao().upsertAll(
            listOf(
                PrayerScheduleApiEntity(
                    dateIso = date.toString(),
                    subuh = "01:00",
                    terbit = "05:20",
                    dhuha = "05:49",
                    zuhur = "11:37",
                    asar = "14:58",
                    magrib = "17:48",
                    isya = "19:01",
                    source = "CORRUPT_API",
                    fetchedAtEpochMs = 1L,
                ),
            ),
        )

        val resolved = engine.resolveDailySchedule(
            date = date,
            config = PrayerEngineConfig(),
            prayerSource = "AUTO",
        )
        assertThat(resolved.source).isEqualTo("INTERNAL_MEEUS")
        assertThat(resolved.subuh).isEqualTo(expectedMeeus.subuh)

        val resolvedInternal = engine.resolveDailySchedule(
            date = date,
            config = PrayerEngineConfig(),
            prayerSource = "INTERNAL",
        )
        assertThat(resolvedInternal.source).isEqualTo("INTERNAL_MEEUS")
        assertThat(resolvedInternal.subuh).isEqualTo(expectedMeeus.subuh)

        val logs = database.eventLogDao().observeRecent(20).first()
        assertThat(logs.any { it.category == "HISAB_ANOMALY" }).isTrue()
    }

    @Test
    fun standaloneLocalSetup_persistsLocalIdentityAndCustomPinHash() = runTest {
        val pinHash = Pbkdf2Sha256.hashPin("918273".toCharArray(), iterations = 10_000)
        engine.completeStandaloneLocalSetup(
            mosqueName = "Masjid Royal Campaka Offline",
            address = "Purwakarta",
            preset = SetupDefaults.cityPresets.first(),
            hashedPin = pinHash,
        )

        val session = sessionStore.current()
        assertThat(session.isStandaloneLocal).isTrue()
        assertThat(session.isOnboardingComplete).isTrue()
        assertThat(database.adminSecurityDao().get()?.tvPinHash).isEqualTo(pinHash)
    }

    @Test
    fun syncNow_recoversFromPoisonedFutureExpiry_andRetriesOnceOnHttp401() = runTest {
        val today = trustedClock.nowWib().toLocalDate()
        database.prayerScheduleApiDao().upsertAll(
            listOf(
                PrayerScheduleApiEntity(
                    dateIso = today.toString(),
                    subuh = "04:04",
                    terbit = "05:20",
                    dhuha = "05:49",
                    zuhur = "11:37",
                    asar = "14:58",
                    magrib = "17:48",
                    isya = "19:01",
                    source = "MYQURAN",
                    fetchedAtEpochMs = trustedClock.nowEpochMs(),
                ),
            ),
        )
        database.syncStateDao().upsert(
            SyncStateEntity(
                mosqueId = "Masjid-royal-campaka",
                localSyncVersion = 3L,
                lastSyncAtEpochMs = 1L,
                lastError = "HTTP 401: Permission denied",
            ),
        )
        sessionStore.setPairedMosque("Masjid-royal-campaka")
        sessionStore.saveAuthSession(
            FirebaseAuthSession(
                idToken = "expired-stale-tok",
                refreshToken = "ref-1",
                localId = "tv-uid-1",
                expiresAtEpochMs = 3_796_873_741_789L,
            ),
        )

        // Part 1: Poisoned 2090 expiry forces immediate v1/token refresh before polling RTDB.
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"id_token":"fresh-tok-1","refresh_token":"ref-2","user_id":"tv-uid-1","expires_in":"3600"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).addHeader("ETag", "v3").body("3").build())

        assertThat(engine.syncNow(forceFull = false)).isTrue()
        assertThat(sessionStore.current().idToken).isEqualTo("fresh-tok-1")
        assertThat(database.syncStateDao().get()?.lastError).isNull()

        // Part 2: Even with valid expiry, HTTP 401 from RTDB triggers forced refresh and succeeds.
        server.enqueue(MockResponse.Builder().code(401).body("""{"error":"Permission denied"}""").build())
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"id_token":"fresh-tok-2","refresh_token":"ref-3","user_id":"tv-uid-1","expires_in":"3600"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(304).addHeader("ETag", "v3").build())

        assertThat(engine.syncNow(forceFull = false)).isTrue()
        assertThat(sessionStore.current().idToken).isEqualTo("fresh-tok-2")
        assertThat(database.syncStateDao().get()?.lastError).isNull()
    }

    @Test
    fun syncNow_transientRefreshFailureWhilePaired_preservesUidAndRecoversOnManualSync() = runTest {
        val today = trustedClock.nowWib().toLocalDate()
        database.prayerScheduleApiDao().upsertAll(
            listOf(
                PrayerScheduleApiEntity(
                    dateIso = today.toString(),
                    subuh = "04:04",
                    terbit = "05:20",
                    dhuha = "05:49",
                    zuhur = "11:37",
                    asar = "14:58",
                    magrib = "17:48",
                    isya = "19:01",
                    source = "MYQURAN",
                    fetchedAtEpochMs = trustedClock.nowEpochMs(),
                ),
            ),
        )
        sessionStore.setPairedMosque("Masjid-royal-campaka")
        sessionStore.saveAuthSession(
            FirebaseAuthSession(
                idToken = "expired-tok",
                refreshToken = "ref-1",
                localId = "tv-uid-1",
                expiresAtEpochMs = trustedClock.nowEpochMs() - 1_000L,
            ),
        )

        // Transient 503 on /v1/token must NOT fall back to accounts:signUp and overwrite tv-uid-1.
        server.enqueue(MockResponse.Builder().code(503).body("""{"error":"Service Unavailable"}""").build())
        assertThat(engine.syncNow(forceFull = false)).isFalse()
        assertThat(server.requestCount).isEqualTo(1)
        assertThat(server.takeRequest().url.encodedPath).isEqualTo("/v1/token")
        assertThat(sessionStore.current().uid).isEqualTo("tv-uid-1")
        assertThat(sessionStore.current().refreshToken).isEqualTo("ref-1")

        // Once network recovers, manual sync (forceFull = true) refreshes the same UID and succeeds.
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"id_token":"fresh-tok","refresh_token":"ref-2","user_id":"tv-uid-1","expires_in":"3600"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).addHeader("ETag", "v7").body("7").build())
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "meta": { "syncVersion": 7, "lastUpdated": 1794910000000 },
                      "config": {
                        "name": "Masjid Royal Campaka",
                        "address": "Purwakarta",
                        "prayerSource": "AUTO",
                        "myquranCityId": "38af86134b65d0f10fe33d30dd76442e"
                      }
                    }
                    """.trimIndent(),
                )
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).body("null").build())

        assertThat(engine.syncNow(forceFull = true)).isTrue()
        assertThat(sessionStore.current().uid).isEqualTo("tv-uid-1")
        assertThat(sessionStore.current().refreshToken).isEqualTo("ref-2")
        assertThat(database.syncStateDao().get()?.localSyncVersion).isEqualTo(7L)
        assertThat(database.syncStateDao().get()?.lastError).isNull()
    }

    @Test
    fun syncNow_persistentHttp401AfterRefresh_diagnosesUnboundDeviceWithoutOverwritingUid() = runTest {
        sessionStore.setPairedMosque("Masjid-royal-campaka")
        sessionStore.saveAuthSession(
            FirebaseAuthSession(
                idToken = "valid-tok",
                refreshToken = "ref-1",
                localId = "tv-uid-1",
                expiresAtEpochMs = trustedClock.nowEpochMs() + 3_600_000L,
            ),
        )

        server.enqueue(MockResponse.Builder().code(401).body("""{"error":"Permission denied"}""").build())
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"id_token":"fresh-tok","refresh_token":"ref-2","user_id":"tv-uid-1","expires_in":"3600"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(401).body("""{"error":"Permission denied"}""").build())
        server.enqueue(MockResponse.Builder().code(200).body("null").build())

        assertThat(engine.syncNow(forceFull = true)).isFalse()
        assertThat(sessionStore.current().uid).isEqualTo("tv-uid-1")
        val lastError = database.syncStateDao().get()?.lastError.orEmpty()
        assertThat(lastError).contains("tidak terdaftar di Portal DKM")
        assertThat(lastError).contains("Setup / Ganti Pairing")
    }

    @Test
    fun syncNow_permanentRefreshTokenRejectionWhilePaired_doesNotMintNewAnonymousUid() = runTest {
        sessionStore.setPairedMosque("Masjid-royal-campaka")
        sessionStore.saveAuthSession(
            FirebaseAuthSession(
                idToken = "expired-tok",
                refreshToken = "ref-revoked",
                localId = "tv-uid-1",
                expiresAtEpochMs = trustedClock.nowEpochMs() - 1_000L,
            ),
        )

        server.enqueue(
            MockResponse.Builder()
                .code(400)
                .body("""{"error":{"message":"INVALID_REFRESH_TOKEN"}}""")
                .build(),
        )

        assertThat(engine.syncNow(forceFull = false)).isFalse()
        assertThat(server.requestCount).isEqualTo(1)
        assertThat(sessionStore.current().uid).isEqualTo("tv-uid-1")
        assertThat(sessionStore.current().refreshToken).isEqualTo("ref-revoked")
        assertThat(database.syncStateDao().get()?.lastError.orEmpty()).contains("Setup / Ganti Pairing")
    }

    @Test
    fun generateAndRegisterPairingCode_unpairedPermanentRefreshFailure_recoversWithNewAnonymousSession() = runTest {
        sessionStore.saveAuthSession(
            FirebaseAuthSession(
                idToken = "expired-tok",
                refreshToken = "bad-ref",
                localId = "old-uid",
                expiresAtEpochMs = trustedClock.nowEpochMs() - 1_000L,
            ),
        )

        server.enqueue(
            MockResponse.Builder()
                .code(400)
                .body("""{"error":{"message":"INVALID_REFRESH_TOKEN"}}""")
                .build(),
        )
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"idToken":"new-tok","refreshToken":"new-ref","localId":"new-uid","expiresIn":"3600"}""")
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(200).body("""{"uid":"new-uid"}""").build())

        val result = engine.generateAndRegisterPairingCode()
        assertThat(result.isSuccess).isTrue()
        assertThat(sessionStore.current().uid).isEqualTo("new-uid")
        assertThat(sessionStore.current().refreshToken).isEqualTo("new-ref")
    }
}
