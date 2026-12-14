package id.masjid.signage.core.media

import com.google.common.truth.Truth.assertThat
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
import java.io.File
import java.security.MessageDigest

class MediaStorageManagerTest {
    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var server: MockWebServer
    private lateinit var mediaDir: File
    private lateinit var httpClient: OkHttpClient

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        mediaDir = tempFolder.newFolder("signage_media")
        httpClient = OkHttpClient()
    }

    @After
    fun tearDown() {
        server.close()
    }

    @Test
    fun downloadAndVerify_writesVerifiedFile_andReusesCacheOnSecondCall() = runTest {
        val bytes = "masjid-royal-campaka-slide-payload".toByteArray()
        val expectedSha = sha256Hex(bytes)

        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body(Buffer().write(bytes))
                .build()
        )

        val manager = MediaStorageManager(mediaDir, httpClient) { 2_000_000_000L }
        val url = server.url("/mosque-media/slide1.jpg").toString()

        val first = manager.downloadAndVerify(
            url = url,
            expectedSha256 = expectedSha,
            mediaType = "IMAGE",
            storagePath = "mosques/Masjid-royal-campaka/slide1.jpg",
        )
        assertThat(first).isInstanceOf(MediaDownloadOutcome.Verified::class.java)
        val verifiedFirst = first as MediaDownloadOutcome.Verified
        assertThat(verifiedFirst.reusedFromCache).isFalse()
        assertThat(verifiedFirst.file.name).isEqualTo("$expectedSha.jpg")
        assertThat(server.requestCount).isEqualTo(1)

        // Second call with matching file on disk must not perform another HTTP request.
        val second = manager.downloadAndVerify(
            url = url,
            expectedSha256 = expectedSha,
            mediaType = "IMAGE",
            storagePath = "mosques/Masjid-royal-campaka/slide1.jpg",
        ) as MediaDownloadOutcome.Verified
        assertThat(second.reusedFromCache).isTrue()
        assertThat(server.requestCount).isEqualTo(1)
    }

    @Test
    fun downloadAndVerify_rejectsCorruptedSha_andDeletesTempPart() = runTest {
        val wrongSha = "a".repeat(64)
        server.enqueue(
            MockResponse.Builder()
                .code(200)
                .body("corrupted-content")
                .build()
        )

        val manager = MediaStorageManager(mediaDir, httpClient) { 2_000_000_000L }
        val outcome = manager.downloadAndVerify(
            url = server.url("/bad.jpg").toString(),
            expectedSha256 = wrongSha,
            mediaType = "IMAGE",
        )

        assertThat(outcome).isInstanceOf(MediaDownloadOutcome.Failed::class.java)
        assertThat(mediaDir.listFiles().orEmpty()).isEmpty()
    }

    @Test
    fun downloadAndVerify_blocksVideoBelow200MbFreeStorage() = runTest {
        val validSha = sha256Hex("video".toByteArray())
        val lowFreeBytes = 150L * MediaStorageManager.BYTES_PER_MB
        val manager = MediaStorageManager(mediaDir, httpClient) { lowFreeBytes }

        val health = manager.inspectStorage()
        assertThat(health.isLowStorageWarning).isTrue()
        assertThat(health.isVideoHardStop).isTrue()

        val outcome = manager.downloadAndVerify(
            url = server.url("/kajian.mp4").toString(),
            expectedSha256 = validSha,
            mediaType = "VIDEO",
        )
        assertThat(outcome).isInstanceOf(MediaDownloadOutcome.SkippedLowStorage::class.java)
        assertThat(server.requestCount).isEqualTo(0)
    }

    @Test
    fun purgeOrphans_deletesUnreferencedVerifiedFiles_andStalePartFiles() = runTest {
        val keepSha = "b".repeat(64)
        val orphanSha = "c".repeat(64)
        val keepFile = File(mediaDir, "$keepSha.jpg").apply { writeText("keep") }
        val orphanFile = File(mediaDir, "$orphanSha.jpg").apply { writeText("orphan") }
        val nowMs = 1_794_880_000_000L
        val stalePart = File(mediaDir, "${"d".repeat(64)}.mp4.part").apply {
            writeText("stale")
            setLastModified(nowMs - (25L * 60 * 60 * 1000L))
        }
        val freshPart = File(mediaDir, "${"e".repeat(64)}.mp4.part").apply {
            writeText("fresh")
            setLastModified(nowMs - (1L * 60 * 60 * 1000L))
        }

        val manager = MediaStorageManager(mediaDir, httpClient)
        val report = manager.purgeOrphans(setOf(keepSha), nowEpochMs = nowMs)

        assertThat(report.deletedOrphanCount).isEqualTo(1)
        assertThat(report.deletedStalePartCount).isEqualTo(1)
        assertThat(keepFile.exists()).isTrue()
        assertThat(orphanFile.exists()).isFalse()
        assertThat(stalePart.exists()).isFalse()
        assertThat(freshPart.exists()).isTrue()
    }

    private fun sha256Hex(bytes: ByteArray): String {
        return MessageDigest.getInstance("SHA-256")
            .digest(bytes)
            .joinToString("") { "%02x".format(it) }
    }
}
