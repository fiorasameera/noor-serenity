package id.masjid.signage.core.network

import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.test.runTest
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Before
import org.junit.Test
import java.time.YearMonth

class RestClientsTest {
    private lateinit var server: MockWebServer
    private lateinit var httpClient: OkHttpClient
    private val recordedDates = mutableListOf<Pair<String?, String>>()

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        httpClient = OkHttpClient()
        recordedDates.clear()
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun syncVersionPoll_supportsEtag304_andCapturesHttpDateHeader() = runTest {
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .addHeader("ETag", "v-12")
                .addHeader("Date", "Tue, 17 Nov 2026 09:30:00 GMT")
                .body("12")
                .build()
        )
        server.enqueue(
            MockResponse.Builder()
                .code(304)
                .addHeader("ETag", "v-12")
                .addHeader("Date", "Tue, 17 Nov 2026 09:35:00 GMT")
                .build()
        )

        val client = FirebaseRtdbRestClient(
            client = httpClient,
            onHttpDateHeader = { header, src -> recordedDates += header to src },
            baseUrl = server.url("/").toString().trimEnd('/'),
        )

        val first = client.fetchSyncVersion("Masjid-royal-campaka", "tok-1")
        assertThat(first.syncVersion).isEqualTo(12L)
        assertThat(first.eTag).isEqualTo("v-12")
        assertThat(first.notModified).isFalse()

        val second = client.fetchSyncVersion("Masjid-royal-campaka", "tok-1", ifNoneMatch = "v-12")
        assertThat(second.notModified).isTrue()
        assertThat(second.syncVersion).isNull()

        val req1 = server.takeRequest()
        assertThat(req1.url.encodedPath).isEqualTo("/mosques/Masjid-royal-campaka/meta/syncVersion.json")
        assertThat(req1.url.queryParameter("auth")).isEqualTo("tok-1")
        assertThat(req1.headers["X-Firebase-ETag"]).isEqualTo("true")

        val req2 = server.takeRequest()
        assertThat(req2.headers["If-None-Match"]).isEqualTo("v-12")
        assertThat(recordedDates).hasSize(2)
        assertThat(recordedDates[0].first).isEqualTo("Tue, 17 Nov 2026 09:30:00 GMT")
    }

    @Test
    fun fetchMosqueData_parsesBootstrapSchemaCleanly() = runTest {
        val sampleJson = """
            {
              "meta": { "syncVersion": 7, "lastUpdated": 1794880000000 },
              "config": {
                "name": "Masjid Royal Campaka",
                "address": "Perumnas Royal Campaka Purwakarta",
                "latitude": -6.5569,
                "longitude": 107.4421,
                "elevationM": 80,
                "slideIntervalSec": 18,
                "prayerSource": "AUTO",
                "myquranCityId": "38af86134b65d0f10fe33d30dd76442e"
              },
              "fridayOfficers": {
                "date": "2026-11-20",
                "imamKhatib": "Ust. H. Ahmad Fauzi",
                "muadzin": "Sdr. Rizky Pratama",
                "displayRule": "EVERYDAY"
              },
              "quotes": {
                "q1": { "text": "Sholat berjamaah", "source": "HR. Bukhari", "order": 1, "active": true }
              },
              "runningTexts": {
                "r1": { "text": "Luruskan shaf", "order": 1, "active": true }
              },
              "financeSummary": {
                "periodStart": "2026-11-13",
                "periodEnd": "2026-11-19",
                "periodLabel": "13 Nov 2026 - 19 Nov 2026",
                "cycleMode": "FRIDAY_TO_THURSDAY",
                "openingBalance": 12500000,
                "totalIncome": 3250000,
                "totalExpense": 650000,
                "closingBalance": 15100000,
                "recentTransactions": [
                  { "date": "2026-11-17", "type": "OUT", "title": "Token Listrik", "amount": 650000 }
                ],
                "computedAt": 1794880000000,
                "ledgerRev": 1
              }
            }
        """.trimIndent()

        server.enqueue(MockResponse.Builder().code(200).body(sampleJson).build())
        val client = FirebaseRtdbRestClient(
            client = httpClient,
            baseUrl = server.url("/").toString().trimEnd('/'),
        )

        val response = client.fetchMosqueData("Masjid-royal-campaka", "tok-abc")
        val req = server.takeRequest()
        assertThat(req.url.encodedPath).isEqualTo("/mosques/Masjid-royal-campaka.json")
        assertThat(response.data.meta.syncVersion).isEqualTo(7L)
        assertThat(response.data.config.name).isEqualTo("Masjid Royal Campaka")
        assertThat(response.data.financeSummary?.closingBalance).isEqualTo(15100000L)
        assertThat(response.data.quotes["q1"]?.active).isTrue()
    }

    @Test
    fun authClient_signsUpAnonymously_andRefreshesToken() = runTest {
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"idToken":"id-1","refreshToken":"ref-1","localId":"uid-99","expiresIn":"3600"}""")
                .build()
        )
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("""{"id_token":"id-2","refresh_token":"ref-2","user_id":"uid-99","expires_in":"3600"}""")
                .build()
        )

        val base = server.url("/").toString().trimEnd('/')
        val auth = FirebaseAuthRestClient(
            client = httpClient,
            apiKey = "test-api-key",
            currentEpochMs = { 1794880000000L },
            identityBaseUrl = base,
            secureTokenBaseUrl = base,
        )

        val signedUp = auth.signInAnonymously().data
        assertThat(signedUp.localId).isEqualTo("uid-99")
        assertThat(signedUp.expiresAtEpochMs).isEqualTo(1794880000000L + 3_600_000L)

        val refreshed = auth.refreshToken("ref-1").data
        assertThat(refreshed.idToken).isEqualTo("id-2")

        val req1 = server.takeRequest()
        assertThat(req1.url.encodedPath).isEqualTo("/v1/accounts:signUp")
        assertThat(req1.url.queryParameter("key")).isEqualTo("test-api-key")

        val req2 = server.takeRequest()
        assertThat(req2.url.encodedPath).isEqualTo("/v1/token")
        assertThat(req2.body?.utf8()).contains("grant_type=refresh_token&refresh_token=ref-1")
    }

    @Test
    fun myQuranClient_formatsHyphenatedYearMonth_andParsesSchedule() = runTest {
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "status": true,
                      "data": {
                        "id": "38af86134b65d0f10fe33d30dd76442e",
                        "kabko": "KAB. PURWAKARTA",
                        "prov": "JAWA BARAT",
                        "jadwal": {
                          "2026-11-17": {
                            "tanggal": "Selasa, 17/11/2026",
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
                    """.trimIndent()
                )
                .build()
        )

        val myQuran = MyQuranClient(
            client = httpClient,
            baseUrl = server.url("/").toString().trimEnd('/'),
        )
        val result = myQuran.fetchMonthlySchedule(
            cityId = "38af86134b65d0f10fe33d30dd76442e",
            yearMonth = YearMonth.of(2026, 11),
        )
        val req = server.takeRequest()
        assertThat(req.url.encodedPath)
            .isEqualTo("/v3/sholat/jadwal/38af86134b65d0f10fe33d30dd76442e/2026-11")
        assertThat(result.data.jadwal["2026-11-17"]?.maghrib).isEqualTo("17:48")
    }

    @Test
    fun supabaseKeepAliveClient_sendsApiKeyHeaders() = runTest {
        server.enqueue(MockResponse.Builder().code(200).body("""[{"id":1}]""").build())
        val client = SupabaseKeepAliveClient(
            client = httpClient,
            apiKey = "sb_pub_test",
            baseUrl = server.url("/").toString().trimEnd('/'),
        )

        assertThat(client.pingKeepAlive().data).isTrue()
        val req = server.takeRequest()
        assertThat(req.url.encodedPath).isEqualTo("/rest/v1/keepalive")
        assertThat(req.headers["apikey"]).isEqualTo("sb_pub_test")
        assertThat(req.headers["Authorization"]).isEqualTo("Bearer sb_pub_test")
    }

    @Test
    fun otaUpdateClient_parsesValidManifestSupports304AndRejectsInvalidSecurityFields() = runTest {
        val validSha = "a".repeat(64)
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .addHeader("ETag", "\"ota-v3\"")
                .body(
                    """
                    {
                      "versionCode": 3,
                      "versionName": "1.2.0",
                      "apkUrl": "https://royalcampakamosque.web.app/tv-updates/masjid-signage-v1.2.0.apk",
                      "sha256": "${validSha.uppercase()}",
                      "sizeBytes": 4900000,
                      "releasedAt": "2026-12-04T08:00:00+07:00",
                      "changelog": "Perbaikan OTA"
                    }
                    """.trimIndent(),
                )
                .build(),
        )
        server.enqueue(MockResponse.Builder().code(304).addHeader("ETag", "\"ota-v3\"").build())
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "versionCode": 4,
                      "versionName": "1.3.0",
                      "apkUrl": "ftp://insecure.example.com/app.apk",
                      "sha256": "$validSha"
                    }
                    """.trimIndent(),
                )
                .build(),
        )
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "versionCode": 4,
                      "versionName": "1.3.0",
                      "apkUrl": "https://royalcampakamosque.web.app/tv-updates/app.apk",
                      "sha256": "invalid-sha"
                    }
                    """.trimIndent(),
                )
                .build(),
        )

        val otaClient = TvOtaUpdateClient(
            client = httpClient,
            manifestUrl = server.url("/tv-updates/latest.json").toString(),
            allowCleartextForTests = true,
        )

        val first = otaClient.fetchLatestManifest()
        assertThat(first.notModified).isFalse()
        assertThat(first.eTag).isEqualTo("\"ota-v3\"")
        assertThat(first.manifest?.versionCode).isEqualTo(3)
        assertThat(first.manifest?.sha256).isEqualTo(validSha)

        val second = otaClient.fetchLatestManifest(ifNoneMatch = "\"ota-v3\"")
        assertThat(second.notModified).isTrue()
        assertThat(second.manifest).isNull()

        val cleartextErr = runCatching {
            TvOtaUpdateClient(
                client = httpClient,
                manifestUrl = "http://example.com/latest.json",
                allowCleartextForTests = false,
            ).fetchLatestManifest()
        }
        assertThat(cleartextErr.isFailure).isTrue()

        val badSchemeErr = runCatching { otaClient.fetchLatestManifest() }
        assertThat(badSchemeErr.isFailure).isTrue()

        val badShaErr = runCatching { otaClient.fetchLatestManifest() }
        assertThat(badShaErr.isFailure).isTrue()
    }

    @Test
    fun otaUpdateClient_returnsFriendlyErrorWhenServerReturnsHtmlFallback() = runTest {
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .addHeader("Content-Type", "text/html; charset=utf-8")
                .body("<!doctype html><html><body>SPA Fallback</body></html>")
                .build(),
        )

        val otaClient = TvOtaUpdateClient(
            client = httpClient,
            manifestUrl = server.url("/tv-updates/latest.json").toString(),
            allowCleartextForTests = true,
        )

        val result = runCatching { otaClient.fetchLatestManifest() }
        assertThat(result.isFailure).isTrue()
        assertThat(result.exceptionOrNull()?.message).contains("Manifest pembaruan belum tersedia")
    }
}
