package id.masjid.signage.core.database

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

@Database(
    entities = [
        SyncStateEntity::class,
        MosqueConfigEntity::class,
        FridayOfficersEntity::class,
        QuoteEntity::class,
        AiQuoteScheduleEntity::class,
        RunningTextEntity::class,
        MediaItemEntity::class,
        FinanceSummaryEntity::class,
        PrayerScheduleApiEntity::class,
        EventLogEntity::class,
        AdminSecurityEntity::class,
    ],
    version = 3,
    exportSchema = true,
)
abstract class SignageDatabase : RoomDatabase() {
    abstract fun syncStateDao(): SyncStateDao
    abstract fun mosqueConfigDao(): MosqueConfigDao
    abstract fun fridayOfficersDao(): FridayOfficersDao
    abstract fun quoteDao(): QuoteDao
    abstract fun aiQuoteScheduleDao(): AiQuoteScheduleDao
    abstract fun runningTextDao(): RunningTextDao
    abstract fun mediaItemDao(): MediaItemDao
    abstract fun financeSummaryDao(): FinanceSummaryDao
    abstract fun prayerScheduleApiDao(): PrayerScheduleApiDao
    abstract fun eventLogDao(): EventLogDao
    abstract fun adminSecurityDao(): AdminSecurityDao

    suspend fun checkpointTruncate() = withContext(Dispatchers.IO) {
        openHelper.writableDatabase.query("PRAGMA wal_checkpoint(TRUNCATE);").close()
    }

    companion object {
        val MIGRATION_1_2 = object : Migration(1, 2) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("ALTER TABLE media_items ADD COLUMN expiresAt TEXT")
            }
        }

        val MIGRATION_2_3 = object : Migration(2, 3) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL(
                    """
                    CREATE TABLE IF NOT EXISTS `ai_quote_schedule` (
                        `id` TEXT NOT NULL,
                        `dateIso` TEXT NOT NULL,
                        `prayerSlot` TEXT NOT NULL,
                        `corpusId` TEXT NOT NULL,
                        `kind` TEXT NOT NULL,
                        `text` TEXT NOT NULL,
                        `source` TEXT NOT NULL,
                        `sortOrder` INTEGER NOT NULL,
                        PRIMARY KEY(`id`)
                    )
                    """.trimIndent(),
                )
            }
        }

        fun build(context: Context): SignageDatabase =
            Room.databaseBuilder(
                context.applicationContext,
                SignageDatabase::class.java,
                "masjid_signage.db",
            )
                // WAJIB: Paksa WRITE_AHEAD_LOGGING agar tidak turun ke TRUNCATE pada perangkat RAM < 1 GB.
                .setJournalMode(JournalMode.WRITE_AHEAD_LOGGING)
                .addMigrations(MIGRATION_1_2, MIGRATION_2_3)
                .addCallback(
                    object : Callback() {
                        override fun onOpen(db: SupportSQLiteDatabase) {
                            super.onOpen(db)
                            db.setForeignKeyConstraintsEnabled(true)
                            db.query("PRAGMA journal_mode=WAL;").close()
                            db.query("PRAGMA synchronous=NORMAL;").close()
                            db.query("PRAGMA wal_autocheckpoint=100;").close()
                            db.query("PRAGMA journal_size_limit=1048576;").close()
                        }
                    },
                )
                .build()
    }
}
