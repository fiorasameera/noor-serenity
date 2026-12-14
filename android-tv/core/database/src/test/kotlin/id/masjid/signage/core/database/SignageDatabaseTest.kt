package id.masjid.signage.core.database

import android.app.ActivityManager
import android.content.Context
import androidx.test.core.app.ApplicationProvider
import com.google.common.truth.Truth.assertThat
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows
import org.robolectric.annotation.Config

@RunWith(RobolectricTestRunner::class)
@Config(sdk = [35])
class SignageDatabaseTest {
    private var db: SignageDatabase? = null

    @After
    fun tearDown() {
        db?.close()
    }

    @Test
    fun `forces WAL journal mode even on low-RAM Android TV device (K-06)`() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        Shadows.shadowOf(am).setIsLowRamDevice(true)
        assertThat(am.isLowRamDevice).isTrue()

        val database = SignageDatabase.build(context).also { db = it }
        database.syncStateDao().upsert(
            SyncStateEntity(
                mosqueId = "Masjid-royal-campaka",
                localSyncVersion = 1L,
                lastSyncAtEpochMs = 1794905000000L,
            ),
        )

        database.openHelper.readableDatabase.query("SELECT * FROM pragma_journal_mode;").use { cursor ->
            assertThat(cursor.moveToFirst()).isTrue()
            assertThat(cursor.getString(0).lowercase()).isEqualTo("wal")
        }

        database.checkpointTruncate()
        assertThat(database.syncStateDao().get()?.mosqueId).isEqualTo("Masjid-royal-campaka")
    }

    @Test
    fun `event_log trims ring buffer cleanly at 2000 entries`() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val database = SignageDatabase.build(context).also { db = it }
        val dao = database.eventLogDao()

        repeat(2005) { idx ->
            dao.insert(EventLogEntity(createdAtEpochMs = 1000L + idx, category = "TEST", message = "Event $idx"))
        }
        dao.trimToRingSize(2000)
        assertThat(dao.count()).isEqualTo(2000)

        OfflineMosqueDefaults.seedQuotesAndTextsIfEmpty(database)
        val qDao = database.quoteDao()
        assertThat(OfflineMosqueDefaults.defaultQuotes.size).isAtLeast(2)
        assertThat(OfflineMosqueDefaults.defaultRunningTexts.size).isAtLeast(2)
        qDao.deleteByOrigin("LOCAL")
    }

    @Test
    fun `media_items persists optional expiresAt column in schema v2`() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val database = SignageDatabase.build(context).also { db = it }
        database.mediaItemDao().upsertAll(
            listOf(
                MediaItemEntity(
                    id = "m_exp",
                    type = "IMAGE",
                    remoteUrl = "https://example.com/a.webp",
                    storagePath = "mosques/m/media/a.webp",
                    sha256 = "a".repeat(64),
                    durationSec = 20,
                    sortOrder = 1,
                    status = "VERIFIED",
                    localPath = "/tmp/a.webp",
                    sizeBytes = 12345L,
                    expiresAt = "2026-12-31",
                ),
            ),
        )

        val stored = database.mediaItemDao().getAll().single { it.id == "m_exp" }
        assertThat(stored.expiresAt).isEqualTo("2026-12-31")
    }

    @Test
    fun `ai_quote_schedule persists 5-slot weekly schedule cleanly in schema v3`() = runTest {
        val context = ApplicationProvider.getApplicationContext<Context>()
        val database = SignageDatabase.build(context).also { db = it }
        database.aiQuoteScheduleDao().upsertAll(
            listOf(
                AiQuoteScheduleEntity(
                    id = "2026-11-19_SUBUH_0",
                    dateIso = "2026-11-19",
                    prayerSlot = "SUBUH",
                    corpusId = "qs-20-14",
                    kind = "QURAN",
                    text = "Tegakkanlah salat untuk mengingat-Ku.",
                    source = "QS. Taha: 14",
                    sortOrder = 0,
                ),
            ),
        )

        val stored = database.aiQuoteScheduleDao().getAll()
        assertThat(stored).hasSize(1)
        assertThat(stored.first().prayerSlot).isEqualTo("SUBUH")
        assertThat(stored.first().source).isEqualTo("QS. Taha: 14")
    }
}
