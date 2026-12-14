package id.masjid.signage.core.network

import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * Fetches and validates the TV APK release manifest (`latest.json`) with HTTP ETag support.
 */
class TvOtaUpdateClient(
    private val client: OkHttpClient,
    private val manifestUrl: String,
    private val onHttpDateHeader: (suspend (dateHeader: String?, source: String) -> Unit)? = null,
    private val allowCleartextForTests: Boolean = false,
) {
    suspend fun fetchLatestManifest(ifNoneMatch: String? = null): OtaManifestPollResult {
        val trimmedUrl = manifestUrl.trim()
        require(isAllowedUrl(trimmedUrl)) { "OTA manifest URL must use HTTPS" }

        val request = Request.Builder()
            .url(trimmedUrl)
            .apply {
                if (!ifNoneMatch.isNullOrBlank()) {
                    header("If-None-Match", ifNoneMatch)
                }
            }
            .get()
            .build()

        val result = executeOnIo(client, request) { response, bodyText ->
            val dateHeader = response.header("Date")
            val eTag = response.header("ETag")
            if (response.code == 304) {
                return@executeOnIo OtaManifestPollResult(
                    manifest = null,
                    notModified = true,
                    eTag = eTag ?: ifNoneMatch,
                    httpDateHeader = dateHeader,
                )
            }
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }

            val trimmedBody = bodyText.trimStart()
            val contentType = response.header("Content-Type").orEmpty()
            if (contentType.contains("text/html", ignoreCase = true) || !trimmedBody.startsWith("{")) {
                throw IllegalStateException("Manifest pembaruan belum tersedia di server.")
            }

            val parsed = runCatching {
                NetworkJson.decodeFromString<TvAppReleaseManifestDto>(trimmedBody)
            }.getOrElse {
                throw IllegalStateException("Format manifest pembaruan dari server tidak valid.")
            }
            val normalizedSha = parsed.sha256.trim().lowercase()
            val cleanApkUrl = parsed.apkUrl.trim()
            if (parsed.versionCode <= 0 || parsed.versionName.isBlank()) {
                throw IllegalStateException("Manifest OTA tidak memiliki versionCode/versionName yang valid")
            }
            if (!isAllowedUrl(cleanApkUrl)) {
                throw IllegalStateException("URL APK OTA wajib menggunakan HTTPS")
            }
            if (!SHA256_REGEX.matches(normalizedSha)) {
                throw IllegalStateException("Digest SHA-256 manifest OTA tidak valid")
            }

            OtaManifestPollResult(
                manifest = parsed.copy(
                    versionName = parsed.versionName.trim(),
                    apkUrl = cleanApkUrl,
                    sha256 = normalizedSha,
                ),
                notModified = false,
                eTag = eTag,
                httpDateHeader = dateHeader,
            )
        }

        onHttpDateHeader?.invoke(result.httpDateHeader, "tv_ota_manifest")
        return result
    }

    private fun isAllowedUrl(url: String): Boolean {
        return url.startsWith("https://", ignoreCase = true) ||
            (allowCleartextForTests && url.startsWith("http://", ignoreCase = true))
    }

    private companion object {
        val SHA256_REGEX = Regex("^[0-9a-f]{64}$")
    }
}
