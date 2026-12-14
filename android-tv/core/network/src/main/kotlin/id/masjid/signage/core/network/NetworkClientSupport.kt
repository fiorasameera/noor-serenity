package id.masjid.signage.core.network

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import java.util.concurrent.TimeUnit

internal val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()
internal val FORM_MEDIA_TYPE = "application/x-www-form-urlencoded; charset=utf-8".toMediaType()

object SignageNetworkDefaults {
    const val RTDB_BASE_URL = "https://signage-project-masjid2-default-rtdb.asia-southeast1.firebasedatabase.app"
    const val SUPABASE_BASE_URL = "https://kxyytqbuvfwinwiounce.supabase.co"
    const val MYQURAN_BASE_URL = "https://api.myquran.com"
    const val IDENTITY_TOOLKIT_BASE_URL = "https://identitytoolkit.googleapis.com"
    const val SECURE_TOKEN_BASE_URL = "https://securetoken.googleapis.com"
    const val DEFAULT_CITY_ID = "38af86134b65d0f10fe33d30dd76442e"
}

fun createDefaultHttpClient(): OkHttpClient {
    return OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(20, TimeUnit.SECONDS)
        .writeTimeout(20, TimeUnit.SECONDS)
        .retryOnConnectionFailure(true)
        .build()
}

internal suspend inline fun <T> executeOnIo(
    client: OkHttpClient,
    request: Request,
    crossinline mapper: (Response, String) -> T,
): T = withContext(Dispatchers.IO) {
    client.newCall(request).execute().use { response ->
        val bodyText = response.body.string()
        mapper(response, bodyText)
    }
}
