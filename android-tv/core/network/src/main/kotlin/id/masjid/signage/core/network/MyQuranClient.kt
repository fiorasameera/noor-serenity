package id.masjid.signage.core.network

import okhttp3.HttpUrl.Companion.toHttpUrl
import okhttp3.OkHttpClient
import okhttp3.Request
import java.time.YearMonth
import java.time.format.DateTimeFormatter
import java.util.Locale

/**
 * Fetches monthly Kemenag prayer schedules from MyQuran API v3 ({yyyy}-{mm} format).
 */
class MyQuranClient(
    private val client: OkHttpClient,
    private val onHttpDateHeader: (suspend (dateHeader: String?, source: String) -> Unit)? = null,
    private val baseUrl: String = SignageNetworkDefaults.MYQURAN_BASE_URL,
) {
    suspend fun fetchMonthlySchedule(
        cityId: String,
        yearMonth: YearMonth,
    ): HttpResponseWithClock<MyQuranMonthlyDataDto> {
        require(cityId.isNotBlank()) { "MyQuran cityId cannot be blank" }
        val ym = yearMonth.format(MONTH_FORMAT)
        val url = baseUrl.toHttpUrl().newBuilder()
            .addPathSegments("v3/sholat/jadwal")
            .addPathSegment(cityId.trim())
            .addPathSegment(ym)
            .build()
        val request = Request.Builder().url(url).get().build()

        val result = executeOnIo(client, request) { response, bodyText ->
            if (!response.isSuccessful) {
                throw HttpStatusException(response.code, bodyText)
            }
            val parsed = NetworkJson.decodeFromString<MyQuranMonthlyResponseDto>(bodyText)
            val data = parsed.data
            if (!parsed.status || data == null || data.jadwal.isEmpty()) {
                throw IllegalStateException("MyQuran schedule unavailable for cityId=$cityId month=$ym")
            }
            HttpResponseWithClock(
                data = data,
                httpDateHeader = response.header("Date"),
            )
        }
        onHttpDateHeader?.invoke(result.httpDateHeader, "myquran_v3")
        return result
    }

    private companion object {
        val MONTH_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("yyyy-MM", Locale.US)
    }
}
