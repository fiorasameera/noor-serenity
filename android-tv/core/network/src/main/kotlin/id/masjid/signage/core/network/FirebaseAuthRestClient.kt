package id.masjid.signage.core.network

import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okio.ByteString.Companion.decodeBase64
import java.net.URLEncoder

/**
 * Pure REST Firebase Auth client for Anonymous Device Accounts without Google Play Services.
 */
class FirebaseAuthRestClient(
    private val client: OkHttpClient,
    private val apiKey: String,
    private val currentEpochMs: () -> Long,
    private val onHttpDateHeader: (suspend (dateHeader: String?, source: String) -> Unit)? = null,
    private val identityBaseUrl: String = SignageNetworkDefaults.IDENTITY_TOOLKIT_BASE_URL,
    private val secureTokenBaseUrl: String = SignageNetworkDefaults.SECURE_TOKEN_BASE_URL,
) {
    suspend fun signInAnonymously(): HttpResponseWithClock<FirebaseAuthSession> {
        val url = identityBaseUrl.toHttpUrl().newBuilder()
            .addPathSegments("v1/accounts:signUp")
            .addQueryParameter("key", apiKey)
            .build()
        val payload = NetworkJson.encodeToString(FirebaseSignUpRequest())
        val request = Request.Builder()
            .url(url)
            .post(payload.toRequestBody(JSON_MEDIA_TYPE))
            .build()

        val result = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            val dto = NetworkJson.decodeFromString<FirebaseSignUpResponse>(bodyText)
            val ttlMs = (dto.expiresIn.toLongOrNull() ?: 3600L) * 1000L
            val expiryMs = extractJwtExpiryEpochMs(dto.idToken) ?: (currentEpochMs() + ttlMs)
            HttpResponseWithClock(
                data = FirebaseAuthSession(
                    idToken = dto.idToken,
                    refreshToken = dto.refreshToken,
                    localId = dto.localId,
                    expiresAtEpochMs = expiryMs,
                ),
                httpDateHeader = response.header("Date"),
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, "firebase_auth_signup")
        return result
    }

    suspend fun refreshToken(refreshToken: String): HttpResponseWithClock<FirebaseAuthSession> {
        require(refreshToken.isNotBlank()) { "Refresh token cannot be blank" }
        val url = secureTokenBaseUrl.toHttpUrl().newBuilder()
            .addPathSegments("v1/token")
            .addQueryParameter("key", apiKey)
            .build()
        val encoded = URLEncoder.encode(refreshToken, Charsets.UTF_8.name())
        val formBody = "grant_type=refresh_token&refresh_token=$encoded"
        val request = Request.Builder()
            .url(url)
            .post(formBody.toRequestBody(FORM_MEDIA_TYPE))
            .build()

        val result = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            val dto = NetworkJson.decodeFromString<SecureTokenResponse>(bodyText)
            if (dto.id_token.isBlank() || dto.user_id.isBlank()) {
                throw IllegalStateException("Invalid refresh token response")
            }
            val ttlMs = (dto.expires_in.toLongOrNull() ?: 3600L) * 1000L
            val expiryMs = extractJwtExpiryEpochMs(dto.id_token) ?: (currentEpochMs() + ttlMs)
            HttpResponseWithClock(
                data = FirebaseAuthSession(
                    idToken = dto.id_token,
                    refreshToken = dto.refresh_token.ifBlank { refreshToken },
                    localId = dto.user_id,
                    expiresAtEpochMs = expiryMs,
                ),
                httpDateHeader = response.header("Date"),
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, "firebase_auth_refresh")
        return result
    }

    companion object {
        /** Extracts real server-signed JWT expiration (`exp` claim) in epoch ms if well-formed. */
        fun extractJwtExpiryEpochMs(idToken: String): Long? {
            val parts = idToken.split('.')
            if (parts.size < 2) return null
            val base64Std = parts[1]
                .replace('-', '+')
                .replace('_', '/')
                .let { raw ->
                    val mod = raw.length % 4
                    if (mod == 0) raw else raw + "=".repeat(4 - mod)
                }
            val decoded = base64Std.decodeBase64()?.utf8() ?: return null
            val expSec = runCatching {
                NetworkJson.parseToJsonElement(decoded).jsonObject["exp"]?.jsonPrimitive?.longOrNull
            }.getOrNull() ?: return null
            return if (expSec > 1_000_000_000L) expSec * 1000L else null
        }
    }
}
