package id.masjid.signage.core.database

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "sync_state")
data class SyncStateEntity(
    @PrimaryKey val id: Int = 1,
    val mosqueId: String,
    val localSyncVersion: Long,
    val lastSyncAtEpochMs: Long,
    val lastError: String? = null,
)

@Entity(tableName = "mosque_config")
data class MosqueConfigEntity(
    @PrimaryKey val section: String,
    val jsonPayload: String,
    val updatedAtEpochMs: Long,
    val source: String, // "CLOUD" or "LOCAL"
)

@Entity(tableName = "friday_officers")
data class FridayOfficersEntity(
    @PrimaryKey val id: Int = 1,
    val date: String,
    val imamKhatib: String,
    val muadzin: String,
    val displayRule: String,
)

@Entity(tableName = "quotes")
data class QuoteEntity(
    @PrimaryKey val id: String,
    val text: String,
    val source: String,
    val sortOrder: Int,
    val active: Boolean,
    val origin: String, // "CLOUD" or "LOCAL"
)

@Entity(tableName = "ai_quote_schedule")
data class AiQuoteScheduleEntity(
    @PrimaryKey val id: String,
    val dateIso: String,
    val prayerSlot: String, // SUBUH, ZUHUR, ASAR, MAGRIB, ISYA
    val corpusId: String,
    val kind: String, // QURAN or HADITH_SHAHIH
    val text: String,
    val source: String,
    val sortOrder: Int,
)

@Entity(tableName = "running_texts")
data class RunningTextEntity(
    @PrimaryKey val id: String,
    val text: String,
    val sortOrder: Int,
    val active: Boolean,
    val origin: String,
)

@Entity(tableName = "media_items")
data class MediaItemEntity(
    @PrimaryKey val id: String,
    val type: String, // "IMAGE" or "VIDEO"
    val remoteUrl: String,
    val storagePath: String,
    val sha256: String,
    val durationSec: Int,
    val sortOrder: Int,
    val status: String, // "PENDING", "VERIFIED", "FAILED"
    val localPath: String? = null,
    val sizeBytes: Long,
    val expiresAt: String? = null, // Optional inclusive YYYY-MM-DD end date
)

@Entity(tableName = "finance_summary")
data class FinanceSummaryEntity(
    @PrimaryKey val id: Int = 1,
    val periodStart: String,
    val periodEnd: String,
    val periodLabel: String,
    val cycleMode: String,
    val openingBalance: Long,
    val totalIncome: Long,
    val totalExpense: Long,
    val closingBalance: Long,
    val recentTransactionsJson: String,
    val computedAtEpochMs: Long,
    val ledgerRev: Long,
)

@Entity(tableName = "prayer_schedule_api")
data class PrayerScheduleApiEntity(
    @PrimaryKey val dateIso: String,
    val subuh: String,
    val terbit: String,
    val dhuha: String,
    val zuhur: String,
    val asar: String,
    val magrib: String,
    val isya: String,
    val source: String,
    val fetchedAtEpochMs: Long,
)

@Entity(tableName = "event_log")
data class EventLogEntity(
    @PrimaryKey(autoGenerate = true) val id: Long = 0,
    val createdAtEpochMs: Long,
    val category: String,
    val message: String,
)

@Entity(tableName = "admin_security")
data class AdminSecurityEntity(
    @PrimaryKey val id: Int = 1,
    val tvPinHash: String,
    val failedAttempts: Int = 0,
    val lockUntilEpochMs: Long = 0L,
)
