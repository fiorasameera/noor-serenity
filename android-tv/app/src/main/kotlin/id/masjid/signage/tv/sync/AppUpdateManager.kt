package id.masjid.signage.tv.sync

import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.content.FileProvider
import id.masjid.signage.core.designsystem.NoorSystemSettings
import id.masjid.signage.core.network.TvAppReleaseManifestDto
import id.masjid.signage.core.network.TvOtaUpdateClient
import id.masjid.signage.feature.admin.AppUpdateStatus
import id.masjid.signage.feature.admin.AppUpdateUiSnapshot
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.security.MessageDigest
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * Coordinates OTA manifest polling, SHA-256 verified APK streaming download into FileProvider-backed
 * cache, Android unknown-sources permission handoff, and post-update APK cleanup.
 */
class AppUpdateManager(
    private val context: Context,
    private val otaClient: TvOtaUpdateClient,
    private val httpClient: OkHttpClient,
    private val currentVersionCode: Int,
    private val currentVersionName: String,
    private val nowEpochMsProvider: () -> Long = { System.currentTimeMillis() },
    private val otaDir: File = File(context.cacheDir, "ota_updates"),
    private val usableSpaceProvider: (File) -> Long = { dir -> dir.usableSpace },
    private val canRequestPackageInstallsProvider: () -> Boolean = {
        Build.VERSION.SDK_INT < Build.VERSION_CODES.O || context.packageManager.canRequestPackageInstalls()
    },
) {
    private val opMutex = Mutex()
    private var cachedManifest: TvAppReleaseManifestDto? = null
    private var cachedETag: String? = null
    private var verifiedApkFile: File? = null

    private val _state = MutableStateFlow(
        AppUpdateUiSnapshot(
            currentVersionName = currentVersionName,
            currentVersionCode = currentVersionCode,
            canInstallPackages = runCatching { canRequestPackageInstallsProvider() }.getOrDefault(true),
        ),
    )
    val state: StateFlow<AppUpdateUiSnapshot> = _state.asStateFlow()

    init {
        if (!otaDir.exists()) {
            otaDir.mkdirs()
        }
    }

    fun refreshInstallPermissionState() {
        val allowed = runCatching { canRequestPackageInstallsProvider() }.getOrDefault(true)
        _state.update { it.copy(canInstallPackages = allowed) }
    }

    suspend fun checkForUpdates(force: Boolean = false): Boolean = withContext(Dispatchers.IO) {
        opMutex.withLock {
            val installAllowed = runCatching { canRequestPackageInstallsProvider() }.getOrDefault(true)
            _state.update {
                it.copy(
                    status = AppUpdateStatus.CHECKING,
                    canInstallPackages = installAllowed,
                    errorMessage = null,
                )
            }

            runCatching {
                val poll = otaClient.fetchLatestManifest(ifNoneMatch = if (force) null else cachedETag)
                val manifest = if (poll.notModified) {
                    cachedManifest
                } else {
                    cachedManifest = poll.manifest
                    cachedETag = poll.eTag
                    poll.manifest
                }

                val nowMs = nowEpochMsProvider()
                if (manifest != null && manifest.versionCode > currentVersionCode) {
                    val targetFile = apkFileForVersion(manifest.versionCode)
                    val alreadyVerified = targetFile.exists() &&
                        targetFile.isFile &&
                        computeSha256(targetFile).equals(manifest.sha256, ignoreCase = true)

                    if (alreadyVerified) {
                        verifiedApkFile = targetFile
                        _state.value = AppUpdateUiSnapshot(
                            currentVersionName = currentVersionName,
                            currentVersionCode = currentVersionCode,
                            status = AppUpdateStatus.READY_TO_INSTALL,
                            availableVersionName = manifest.versionName,
                            availableVersionCode = manifest.versionCode,
                            sizeBytes = manifest.sizeBytes,
                            changelog = manifest.changelog.ifBlank { null },
                            downloadProgressPct = 100,
                            canInstallPackages = installAllowed,
                            lastCheckedAtEpochMs = nowMs,
                        )
                    } else {
                        verifiedApkFile = null
                        _state.value = AppUpdateUiSnapshot(
                            currentVersionName = currentVersionName,
                            currentVersionCode = currentVersionCode,
                            status = AppUpdateStatus.UPDATE_AVAILABLE,
                            availableVersionName = manifest.versionName,
                            availableVersionCode = manifest.versionCode,
                            sizeBytes = manifest.sizeBytes,
                            changelog = manifest.changelog.ifBlank { null },
                            downloadProgressPct = 0,
                            canInstallPackages = installAllowed,
                            lastCheckedAtEpochMs = nowMs,
                        )
                    }
                } else {
                    verifiedApkFile = null
                    _state.value = AppUpdateUiSnapshot(
                        currentVersionName = currentVersionName,
                        currentVersionCode = currentVersionCode,
                        status = AppUpdateStatus.UP_TO_DATE,
                        canInstallPackages = installAllowed,
                        lastCheckedAtEpochMs = nowMs,
                    )
                }
                true
            }.getOrElse { err ->
                _state.update {
                    it.copy(
                        status = AppUpdateStatus.ERROR,
                        canInstallPackages = installAllowed,
                        errorMessage = (err.message ?: "Gagal memeriksa pembaruan").take(160),
                    )
                }
                false
            }
        }
    }

    suspend fun downloadUpdate(): Boolean = withContext(Dispatchers.IO) {
        opMutex.withLock {
            val manifest = cachedManifest
            if (manifest == null || manifest.versionCode <= currentVersionCode) {
                _state.update {
                    it.copy(
                        status = AppUpdateStatus.ERROR,
                        errorMessage = "Belum ada pembaruan yang tersedia untuk diunduh.",
                    )
                }
                return@withLock false
            }

            if (!otaDir.exists()) otaDir.mkdirs()
            val installAllowed = runCatching { canRequestPackageInstallsProvider() }.getOrDefault(true)
            val targetFile = apkFileForVersion(manifest.versionCode)
            if (targetFile.exists() && targetFile.isFile &&
                computeSha256(targetFile).equals(manifest.sha256, ignoreCase = true)
            ) {
                verifiedApkFile = targetFile
                _state.update {
                    it.copy(
                        status = AppUpdateStatus.READY_TO_INSTALL,
                        downloadProgressPct = 100,
                        canInstallPackages = installAllowed,
                        errorMessage = null,
                    )
                }
                return@withLock true
            }

            val requiredFreeBytes = maxOf(manifest.sizeBytes * 2L, MIN_FREE_SPACE_BYTES)
            if (usableSpaceProvider(otaDir) < requiredFreeBytes) {
                _state.update {
                    it.copy(
                        status = AppUpdateStatus.ERROR,
                        canInstallPackages = installAllowed,
                        errorMessage = "Penyimpanan TV tidak cukup untuk mengunduh pembaruan.",
                    )
                }
                return@withLock false
            }

            val partFile = File(otaDir, "${targetFile.name}.part")
            if (partFile.exists()) partFile.delete()

            _state.update {
                it.copy(
                    status = AppUpdateStatus.DOWNLOADING,
                    downloadProgressPct = 0,
                    canInstallPackages = installAllowed,
                    errorMessage = null,
                )
            }

            return@withLock runCatching {
                val request = Request.Builder().url(manifest.apkUrl).get().build()
                httpClient.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        error("HTTP ${response.code} saat mengunduh APK")
                    }
                    val body = response.body
                    val totalBytes = maxOf(body.contentLength(), manifest.sizeBytes)
                    val digest = MessageDigest.getInstance("SHA-256")
                    val buffer = ByteArray(STREAM_BUFFER_BYTES)
                    var downloadedBytes = 0L
                    var lastPct = 0

                    FileOutputStream(partFile).use { out ->
                        body.byteStream().use { input ->
                            while (true) {
                                val read = input.read(buffer)
                                if (read < 0) break
                                digest.update(buffer, 0, read)
                                out.write(buffer, 0, read)
                                downloadedBytes += read
                                if (totalBytes > 0L) {
                                    val pct = ((downloadedBytes * 100L) / totalBytes).toInt().coerceIn(0, 99)
                                    if (pct != lastPct) {
                                        lastPct = pct
                                        _state.update { it.copy(downloadProgressPct = pct) }
                                    }
                                }
                            }
                            out.fd.sync()
                        }
                    }

                    val actualSha = digest.digest().joinToString("") { "%02x".format(it) }
                    if (!actualSha.equals(manifest.sha256, ignoreCase = true)) {
                        partFile.delete()
                        error("Verifikasi SHA-256 gagal; file pembaruan korup.")
                    }

                    if (targetFile.exists()) targetFile.delete()
                    if (!partFile.renameTo(targetFile)) {
                        partFile.copyTo(targetFile, overwrite = true)
                        partFile.delete()
                    }

                    verifiedApkFile = targetFile
                    _state.update {
                        it.copy(
                            status = AppUpdateStatus.READY_TO_INSTALL,
                            downloadProgressPct = 100,
                            canInstallPackages = runCatching { canRequestPackageInstallsProvider() }.getOrDefault(true),
                            errorMessage = null,
                        )
                    }
                    true
                }
            }.getOrElse { err ->
                if (partFile.exists()) partFile.delete()
                _state.update {
                    it.copy(
                        status = AppUpdateStatus.ERROR,
                        downloadProgressPct = 0,
                        errorMessage = (err.message ?: "Gagal mengunduh pembaruan").take(160),
                    )
                }
                false
            }
        }
    }

    fun launchInstaller(): Boolean {
        val allowed = runCatching { canRequestPackageInstallsProvider() }.getOrDefault(true)
        _state.update { it.copy(canInstallPackages = allowed) }
        if (!allowed) {
            NoorSystemSettings.openUnknownAppSourcesSettings(context)
            return false
        }

        val apk = verifiedApkFile?.takeIf { it.exists() && it.isFile } ?: run {
            val availableCode = cachedManifest?.versionCode
            val fallbackFile = availableCode?.let { apkFileForVersion(it) }?.takeIf { it.exists() && it.isFile }
            fallbackFile ?: return false
        }

        return runCatching {
            val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", apk)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, APK_MIME_TYPE)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            context.startActivity(intent)
            true
        }.getOrElse { err ->
            _state.update {
                it.copy(
                    status = AppUpdateStatus.ERROR,
                    errorMessage = "Gagal membuka installer Android: ${(err.message ?: "error").take(110)}",
                )
            }
            false
        }
    }

    suspend fun cleanupInstalledApks() = withContext(Dispatchers.IO) {
        if (!otaDir.exists()) return@withContext
        val files = otaDir.listFiles().orEmpty()
        for (file in files) {
            if (!file.isFile) continue
            if (file.name.endsWith(".part")) {
                file.delete()
                continue
            }
            val match = APK_FILENAME_REGEX.matchEntire(file.name)
            val versionCode = match?.groupValues?.getOrNull(1)?.toIntOrNull()
            if (versionCode != null && versionCode <= currentVersionCode) {
                file.delete()
            }
        }
    }

    private fun apkFileForVersion(versionCode: Int): File = File(otaDir, "update-v$versionCode.apk")

    private fun computeSha256(file: File): String {
        val digest = MessageDigest.getInstance("SHA-256")
        val buffer = ByteArray(STREAM_BUFFER_BYTES)
        FileInputStream(file).use { input ->
            while (true) {
                val read = input.read(buffer)
                if (read < 0) break
                digest.update(buffer, 0, read)
            }
        }
        return digest.digest().joinToString("") { "%02x".format(it) }
    }

    private companion object {
        const val STREAM_BUFFER_BYTES = 16 * 1024
        const val MIN_FREE_SPACE_BYTES = 60L * 1024L * 1024L
        const val APK_MIME_TYPE = "application/vnd.android.package-archive"
        val APK_FILENAME_REGEX = Regex("^update-v(\\d+)\\.apk$")
    }
}
