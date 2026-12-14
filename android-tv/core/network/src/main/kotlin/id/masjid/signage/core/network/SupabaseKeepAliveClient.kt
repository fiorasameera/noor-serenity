package id.masjid.signage.core.network

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request

/**
 * Lightweight weekly ping to keep free-tier Supabase project active alongside GitHub cron backup.
 */
class SupabaseKeepAliveClient(
    private val client: OkHttpClient,
    private val apiKey: String,
    private val onHttpDateHeader: (suspend (dateHeader: String?, source: String) -> Unit)? = null,
    private val baseUrl: String = SignageNetworkDefaults.SUPABASE_BASE_URL,
) {
    suspend fun pingKeepAlive(): HttpResponseWithClock<Boolean> {
        val url = baseUrl.toHttpUrl().newBuilder()
            .addPathSegments("rest/v1/keepalive")
            .addQueryParameter("select", "id")
            .addQueryParameter("limit", "1")
            .build()
        val request = Request.Builder()
            .url(url)
            .header("apikey", apiKey)
            .header("Authorization", "Bearer $apiKey")
            .get()
            .build()

        val result = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            HttpResponseWithClock(
                data = true,
                httpDateHeader = response.header("Date"),
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, "supabase_keepalive")
        return result
    }
}
