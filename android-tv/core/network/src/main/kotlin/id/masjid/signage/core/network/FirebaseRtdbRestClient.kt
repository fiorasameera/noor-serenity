package id.masjid.signage.core.network

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody

/**
 * Lightweight Firebase Realtime Database REST client avoiding Android Firebase SDK overhead.
 */
class FirebaseRtdbRestClient(
    private val client: OkHttpClient,
    private val onHttpDateHeader: (suspend (dateHeader: String?, source: String) -> Unit)? = null,
    private val baseUrl: String = SignageNetworkDefaults.RTDB_BASE_URL,
) {
    suspend fun fetchSyncVersion(
        mosqueId: String,
        idToken: String,
        ifNoneMatch: String? = null,
    ): SyncPollResult {
        val url = buildPathUrl("mosques", mosqueId, "meta", "syncVersion.json")
            .newBuilder()
            .addQueryParameter("auth", idToken)
            .build()
        val request = Request.Builder()
            .url(url)
            .header("X-Firebase-ETag", "true")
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
                return@executeOnIo SyncPollResult(
                    syncVersion = null,
                    notModified = true,
                    eTag = eTag ?: ifNoneMatch,
                    httpDateHeader = dateHeader,
                )
            }
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            val parsed = bodyText.trim().takeUnless { it == "null" || it.isEmpty() }?.toLongOrNull()
            SyncPollResult(
                syncVersion = parsed,
                notModified = false,
                eTag = eTag,
                httpDateHeader = dateHeader,
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, "rtdb_sync_poll")
        return result
    }

    suspend fun fetchMosqueData(
        mosqueId: String,
        idToken: String,
    ): HttpResponseWithClock<MosquePayloadDto> {
        val canonicalUrl = buildSingleNodeJsonUrl("mosques", mosqueId, idToken)
        val request = Request.Builder().url(canonicalUrl).get().build()

        val result = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            if (bodyText.trim() == "null" || bodyText.isBlank()) {
                throw IllegalStateException("Mosque $mosqueId not found in RTDB")
            }
            HttpResponseWithClock(
                data = NetworkJson.decodeFromString<MosquePayloadDto>(bodyText),
                httpDateHeader = response.header("Date"),
                eTag = response.header("ETag"),
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, "rtdb_mosque_payload")
        return result
    }

    suspend fun fetchTvPinHash(
        mosqueId: String,
        idToken: String,
    ): HttpResponseWithClock<String?> {
        val url = buildPathUrl("deviceSecrets", mosqueId, "tvPin.json")
            .newBuilder()
            .addQueryParameter("auth", idToken)
            .build()
        return executeNullableStringGet(url.toString(), "rtdb_tv_pin")
    }

    suspend fun fetchDeviceBinding(
        uid: String,
        idToken: String,
    ): HttpResponseWithClock<String?> {
        val url = buildSingleNodeJsonUrl("deviceBindings", uid, idToken)
        return executeNullableStringGet(url, "rtdb_device_binding")
    }

    suspend fun registerPairingCode(
        code: String,
        uid: String,
        idToken: String,
    ) {
        require(code.matches(Regex("^\\d{6}$"))) { "Pairing code must be 6 digits" }
        val url = buildSingleNodeJsonUrl("pairingCodes", code, idToken)
        val body = NetworkJson.encodeToString(PairingCodeRequestDto(uid = uid))
        val request = Request.Builder()
            .url(url)
            .put(body.toRequestBody(JSON_MEDIA_TYPE))
            .build()

        val dateHeader = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            response.header("Date")
        }
        onHttpDateHeader?.invoke(dateHeader, "rtdb_pairing_register")
    }

    suspend fun deletePairingCode(
        code: String,
        idToken: String,
    ) {
        val url = buildSingleNodeJsonUrl("pairingCodes", code, idToken)
        val request = Request.Builder().url(url).delete().build()
        executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
        }
    }

    suspend fun reportDeviceHealth(
        mosqueId: String,
        uid: String,
        idToken: String,
        health: DeviceHealthPayloadDto,
    ) {
        val url = buildPathUrl("deviceHealth", mosqueId, "$uid.json")
            .newBuilder()
            .addQueryParameter("auth", idToken)
            .build()
        val body = NetworkJson.encodeToString(health)
        val request = Request.Builder()
            .url(url)
            .put(body.toRequestBody(JSON_MEDIA_TYPE))
            .build()

        val dateHeader = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            response.header("Date")
        }
        onHttpDateHeader?.invoke(dateHeader, "rtdb_health_report")
    }

    private suspend fun executeNullableStringGet(
        url: String,
        source: String,
    ): HttpResponseWithClock<String?> {
        val request = Request.Builder().url(url).get().build()
        val result = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            val trimmed = bodyText.trim()
            val value = if (trimmed == "null" || trimmed.isEmpty()) {
                null
            } else {
                NetworkJson.decodeFromString<String>(trimmed)
            }
            HttpResponseWithClock(
                data = value,
                httpDateHeader = response.header("Date"),
                eTag = response.header("ETag"),
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, source)
        return result
    }

    private fun buildPathUrl(vararg segments: String) =
        baseUrl.toHttpUrl().newBuilder().apply {
            segments.forEach { raw ->
                val clean = raw.trim('/')
                if (clean.isNotEmpty()) {
                    addPathSegment(clean)
                }
            }
        }.build()

    private fun buildSingleNodeJsonUrl(parent: String, childKey: String, idToken: String): String {
        return buildPathUrl(parent, "$childKey.json")
            .newBuilder()
            .addQueryParameter("auth", idToken)
            .build()
            .toString()
    }
}
