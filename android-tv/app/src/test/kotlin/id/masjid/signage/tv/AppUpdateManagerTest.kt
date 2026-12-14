package id.masjid.signage.tv

import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.google.common.truth.Truth.assertThat
import id.masjid.signage.core.network.TvOtaUpdateClient
import id.masjid.signage.feature.admin.AppUpdateStatus
import id.masjid.signage.tv.sync.AppUpdateManager
import java.io.File
import java.security.MessageDigest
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
class AppUpdateManagerTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer
    private lateinit var httpClient: OkHttpClient
    private lateinit var otaDir: File
    private lateinit var context: Context

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        httpClient = OkHttpClient()
        otaDir = tempFolder.newFolder("ota_updates")
        context = ApplicationProvider.getApplicationContext()
    }

    @After
    fun tearDown() {
        server.close()
    }

    private fun createManager(
        currentVersionCode: Int = 2,
        currentVersionName: String = "1.1.0",
        usableBytes: Long = 500L * 1024L * 1024L,
    ): AppUpdateManager {
        val otaClient = TvOtaUpdateClient(
            client = httpClient,
            manifestUrl = server.url("/tv-updates/latest.json").toString(),
            allowCleartextForTests = true,
        )
        return AppUpdateManager(
            context = context,
            otaClient = otaClient,
            httpClient = httpClient,
            currentVersionCode = currentVersionCode,
            currentVersionName = currentVersionName,
            nowEpochMsProvider = { 1_795_000_000_000L },
            otaDir = otaDir,
            usableSpaceProvider = { usableBytes },
            canRequestPackageInstallsProvider = { true },
        )
    }

    @Test
    fun checkForUpdates_detectsNewerVersionAndUpToDateStates() = runTest {
        val sha = "b".repeat(64)
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .addHeader("ETag", "\"v3\"")
                .body(
                    """
                    {
                      "versionCode": 3,
                      "versionName": "1.2.0",
                      "apkUrl": "${server.url("/tv-updates/v3.apk")}",
                      "sha256": "$sha",
                      "sizeBytes": 1024,
                      "changelog": "Rilis baru"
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
                      "versionCode": 2,
                      "versionName": "1.1.0",
                      "apkUrl": "${server.url("/tv-updates/v2.apk")}",
                      "sha256": "$sha",
                      "sizeBytes": 1024
                    }
                    """.trimIndent(),
                )
                .build(),
        )

        val manager = createManager(currentVersionCode = 2)
        assertThat(manager.checkForUpdates(force = false)).isTrue()
        assertThat(manager.state.value.status).isEqualTo(AppUpdateStatus.UPDATE_AVAILABLE)
        assertThat(manager.state.value.availableVersionName).isEqualTo("1.2.0")
        assertThat(manager.state.value.changelog).isEqualTo("Rilis baru")

        assertThat(manager.checkForUpdates(force = true)).isTrue()
        assertThat(manager.state.value.status).isEqualTo(AppUpdateStatus.UP_TO_DATE)
        assertThat(manager.state.value.availableVersionCode).isNull()
    }

    @Test
    fun downloadUpdate_verifiesSha256ReusesVerifiedFileAndRejectsCorruptPayload() = runTest {
        val apkBytes = "fake-signed-android-tv-apk-payload".toByteArray()
        val validSha = MessageDigest.getInstance("SHA-256")
            .digest(apkBytes)
            .joinToString("") { "%02x".format(it) }
        val apkUrl = server.url("/tv-updates/v3.apk").toString()

        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(
                    """
                    {
                      "versionCode": 3,
                      "versionName": "1.2.0",
                      "apkUrl": "$apkUrl",
                      "sha256": "$validSha",
                      "sizeBytes": ${apkBytes.size},
                      "changelog": "OTA valid"
                    }
                    """.trimIndent(),
                )
                .build(),
        )
        // 1st download returns corrupted bytes -> must fail SHA-256 check & delete .part
        server.enqueue(MockResponse.Builder().code(200).body("corrupted-bytes").build())
        // 2nd download returns valid APK bytes -> READY_TO_INSTALL
        server.enqueue(MockResponse.Builder().code(200).body(Buffer().write(apkBytes)).build())

        val manager = createManager(currentVersionCode = 2)
        assertThat(manager.checkForUpdates()).isTrue()

        assertThat(manager.downloadUpdate()).isFalse()
        assertThat(manager.state.value.status).isEqualTo(AppUpdateStatus.ERROR)
        assertThat(manager.state.value.errorMessage).contains("SHA-256")
        assertThat(File(otaDir, "update-v3.apk.part").exists()).isFalse()
        assertThat(File(otaDir, "update-v3.apk").exists()).isFalse()

        val reqCountBeforeValid = server.requestCount
        assertThat(manager.downloadUpdate()).isTrue()
        assertThat(manager.state.value.status).isEqualTo(AppUpdateStatus.READY_TO_INSTALL)
        assertThat(manager.state.value.downloadProgressPct).isEqualTo(100)
        assertThat(File(otaDir, "update-v3.apk").exists()).isTrue()

        // Repeating downloadUpdate() reuses verified APK without hitting network.
        val reqCountAfterValid = server.requestCount
        assertThat(reqCountAfterValid - reqCountBeforeValid).isEqualTo(1)
        assertThat(manager.downloadUpdate()).isTrue()
        assertThat(server.requestCount).isEqualTo(reqCountAfterValid)
    }

    @Test
    fun cleanupInstalledApks_removesCurrentOrOlderApksAndStalePartFiles() = runTest {
        val oldApk = File(otaDir, "update-v1.apk").apply { writeText("old") }
        val currentApk = File(otaDir, "update-v2.apk").apply { writeText("current") }
        val futureApk = File(otaDir, "update-v3.apk").apply { writeText("future") }
        val stalePart = File(otaDir, "update-v3.apk.part").apply { writeText("partial") }

        val manager = createManager(currentVersionCode = 2)
        manager.cleanupInstalledApks()

        assertThat(oldApk.exists()).isFalse()
        assertThat(currentApk.exists()).isFalse()
        assertThat(stalePart.exists()).isFalse()
        assertThat(futureApk.exists()).isTrue()
    }
}
