package id.masjid.signage.core.media

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.IOException
import java.security.MessageDigest

data class StorageHealthReport(
    val usableBytes: Long,
    val cacheUsedBytes: Long,
    val isLowStorageWarning: Boolean,
    val isVideoHardStop: Boolean,
)

sealed interface MediaDownloadOutcome {
    data class Verified(
        val file: File,
        val sha256: String,
        val sizeBytes: Long,
        val reusedFromCache: Boolean,
    ) : MediaDownloadOutcome

    data class SkippedLowStorage(val reason: String) : MediaDownloadOutcome

    data class Failed(val reason: String, val cause: Throwable? = null) : MediaDownloadOutcome
}

data class PurgeReport(
    val deletedOrphanCount: Int,
    val deletedStalePartCount: Int,
    val freedBytes: Long,
)

/**
 * Handles download-once SHA-256 verification, atomic `.part` swap, low-storage guards, and orphan GC.
 */
class MediaStorageManager(
    private val mediaDir: File,
    private val httpClient: OkHttpClient,
    private val usableSpaceProvider: (File) -> Long = { dir -> dir.usableSpace },
) {
    init {
        if (!mediaDir.exists()) {
            mediaDir.mkdirs()
        }
    }

    fun inspectStorage(): StorageHealthReport {
        val usable = usableSpaceProvider(mediaDir)
        val cacheBytes = mediaDir.listFiles()?.sumOf { if (it.isFile) it.length() else 0L } ?: 0L
        return StorageHealthReport(
            usableBytes = usable,
            cacheUsedBytes = cacheBytes,
            isLowStorageWarning = usable < WARNING_FREE_BYTES,
            isVideoHardStop = usable < HARD_STOP_FREE_BYTES,
        )
    }

    suspend fun downloadAndVerify(
        url: String,
        expectedSha256: String,
        mediaType: String,
        storagePath: String = "",
    ): MediaDownloadOutcome = withContext(Dispatchers.IO) {
        val normalizedSha = expectedSha256.trim().lowercase()
        if (!SHA256_REGEX.matches(normalizedSha)) {
            return@withContext MediaDownloadOutcome.Failed("Invalid SHA-256 digest: $expectedSha256")
        }

        val extension = resolveExtension(storagePath, url, mediaType)
        val targetFile = File(mediaDir, "$normalizedSha.$extension")

        // Reuse already verified file on disk without hitting the network again.
        if (targetFile.exists() && targetFile.isFile) {
            val existingHash = runCatching { computeSha256(targetFile) }.getOrNull()
            if (existingHash == normalizedSha) {
                return@withContext MediaDownloadOutcome.Verified(
                    file = targetFile,
                    sha256 = normalizedSha,
                    sizeBytes = targetFile.length(),
                    reusedFromCache = true,
                )
            }
            targetFile.delete()
        }

        val health = inspectStorage()
        if (mediaType.equals("VIDEO", ignoreCase = true) && health.isVideoHardStop) {
            return@withContext MediaDownloadOutcome.SkippedLowStorage(
                "Free storage ${health.usableBytes / BYTES_PER_MB} MB below 200 MB hard limit for video"
            )
        }

        val partFile = File(mediaDir, "$normalizedSha.$extension.part")
        if (partFile.exists()) {
            partFile.delete()
        }

        try {
            val request = Request.Builder().url(url).get().build()
            httpClient.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    return@withContext MediaDownloadOutcome.Failed("HTTP ${response.code} downloading media")
                }
                val body = response.body
                val digest = MessageDigest.getInstance("SHA-256")
                val buffer = ByteArray(STREAM_BUFFER_BYTES)

                FileOutputStream(partFile).use { output ->
                    body.byteStream().use { input ->
                        while (true) {
                            val read = input.read(buffer)
                            if (read < 0) break
                            digest.update(buffer, 0, read)
                            output.write(buffer, 0, read)
                        }
                    }
                    output.fd.sync()
                }

                val actualSha = digest.digest().toHexLower()
                if (actualSha != normalizedSha) {
                    partFile.delete()
                    return@withContext MediaDownloadOutcome.Failed(
                        "SHA-256 mismatch: expected=$normalizedSha actual=$actualSha"
                    )
                }

                if (targetFile.exists()) {
                    targetFile.delete()
                }
                if (!partFile.renameTo(targetFile)) {
                    throw IOException("Atomic rename failed for ${partFile.name}")
                }

                MediaDownloadOutcome.Verified(
                    file = targetFile,
                    sha256 = normalizedSha,
                    sizeBytes = targetFile.length(),
                    reusedFromCache = false,
                )
            }
        } catch (t: Throwable) {
            partFile.delete()
            MediaDownloadOutcome.Failed("Media download error: ${t.message}", t)
        }
    }

    suspend fun purgeOrphans(
        referencedSha256s: Set<String>,
        nowEpochMs: Long,
        activePartFileNames: Set<String> = emptySet(),
    ): PurgeReport = withContext(Dispatchers.IO) {
        val activeSet = referencedSha256s.map { it.trim().lowercase() }.toSet()
        val files = mediaDir.listFiles() ?: return@withContext PurgeReport(0, 0, 0L)

        var deletedOrphans = 0
        var deletedParts = 0
        var freed = 0L

        for (file in files) {
            if (!file.isFile) continue
            val name = file.name
            if (name.endsWith(".part")) {
                if (name !in activePartFileNames &&
                    (nowEpochMs - file.lastModified()) > STALE_PART_AGE_MS
                ) {
                    val len = file.length()
                    if (file.delete()) {
                        deletedParts++
                        freed += len
                    }
                }
                continue
            }

            val stem = file.nameWithoutExtension.lowercase()
            if (stem !in activeSet) {
                val len = file.length()
                if (file.delete()) {
                    deletedOrphans++
                    freed += len
                }
            }
        }

        PurgeReport(
            deletedOrphanCount = deletedOrphans,
            deletedStalePartCount = deletedParts,
            freedBytes = freed,
        )
    }

    companion object {
        const val BYTES_PER_MB = 1024L * 1024L
        const val HARD_STOP_FREE_BYTES = 200L * BYTES_PER_MB
        const val WARNING_FREE_BYTES = 500L * BYTES_PER_MB
        const val STALE_PART_AGE_MS = 24L * 60 * 60 * 1000L
        private const val STREAM_BUFFER_BYTES = 64 * 1024
        private val SHA256_REGEX = Regex("^[0-9a-f]{64}$")

        fun computeSha256(file: File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            val buffer = ByteArray(STREAM_BUFFER_BYTES)
            FileInputStream(file).use { input ->
                while (true) {
                    val read = input.read(buffer)
                    if (read < 0) break
                    digest.update(buffer, 0, read)
                }
            }
            return digest.digest().toHexLower()
        }

        private fun resolveExtension(storagePath: String, url: String, mediaType: String): String {
            val pathCandidate = storagePath.ifBlank { url.substringBefore('?') }
            val ext = pathCandidate.substringAfterLast('.', "").lowercase()
            return when {
                ext in setOf("jpg", "jpeg", "png", "webp", "mp4") -> ext
                mediaType.equals("VIDEO", ignoreCase = true) -> "mp4"
                else -> "jpg"
            }
        }

        private fun ByteArray.toHexLower(): String {
            val chars = CharArray(size * 2)
            for (i in indices) {
                val b = this[i].toInt() and 0xFF
                chars[i * 2] = HEX_CHARS[b ushr 4]
                chars[i * 2 + 1] = HEX_CHARS[b and 0x0F]
            }
            return String(chars)
        }

        private val HEX_CHARS = "0123456789abcdef".toCharArray()
    }
}
