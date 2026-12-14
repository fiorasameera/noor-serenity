package id.masjid.signage.core.database

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import androidx.room.Transaction
import kotlinx.coroutines.flow.Flow

@Dao
interface SyncStateDao {
    @Query("SELECT * FROM sync_state WHERE id = 1")
    fun observe(): Flow<SyncStateEntity?>

    @Query("SELECT * FROM sync_state WHERE id = 1")
    suspend fun get(): SyncStateEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: SyncStateEntity)
}

@Dao
interface MosqueConfigDao {
    @Query("SELECT * FROM mosque_config")
    fun observeAll(): Flow<List<MosqueConfigEntity>>

    @Query("SELECT * FROM mosque_config WHERE section = :section")
    suspend fun getSection(section: String): MosqueConfigEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(section: MosqueConfigEntity)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(sections: List<MosqueConfigEntity>)
}

@Dao
interface FridayOfficersDao {
    @Query("SELECT * FROM friday_officers WHERE id = 1")
    fun observe(): Flow<FridayOfficersEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: FridayOfficersEntity)

    @Query("DELETE FROM friday_officers")
    suspend fun deleteAll()
}

@Dao
interface QuoteDao {
    @Query("SELECT * FROM quotes ORDER BY sortOrder ASC")
    fun observeAll(): Flow<List<QuoteEntity>>

    @Query("SELECT * FROM quotes WHERE active = 1 ORDER BY sortOrder ASC LIMIT 10")
    fun observeActive(): Flow<List<QuoteEntity>>

    @Query("DELETE FROM quotes WHERE origin = :origin")
    suspend fun deleteByOrigin(origin: String)

    @Query("DELETE FROM quotes WHERE id LIKE 'offline_%'")
    suspend fun deleteOfflineSeeds()

    @Query("DELETE FROM quotes WHERE id = :id")
    suspend fun deleteById(id: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<QuoteEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: QuoteEntity)
}

@Dao
interface AiQuoteScheduleDao {
    @Query("SELECT * FROM ai_quote_schedule ORDER BY dateIso ASC, prayerSlot ASC, sortOrder ASC")
    fun observeAll(): Flow<List<AiQuoteScheduleEntity>>

    @Query("SELECT * FROM ai_quote_schedule ORDER BY dateIso ASC, prayerSlot ASC, sortOrder ASC")
    suspend fun getAll(): List<AiQuoteScheduleEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<AiQuoteScheduleEntity>)

    @Query("DELETE FROM ai_quote_schedule")
    suspend fun deleteAll()
}

@Dao
interface RunningTextDao {
    @Query("SELECT * FROM running_texts ORDER BY sortOrder ASC")
    fun observeAll(): Flow<List<RunningTextEntity>>

    @Query("SELECT * FROM running_texts WHERE active = 1 ORDER BY sortOrder ASC LIMIT 10")
    fun observeActive(): Flow<List<RunningTextEntity>>

    @Query("DELETE FROM running_texts WHERE origin = :origin")
    suspend fun deleteByOrigin(origin: String)

    @Query("DELETE FROM running_texts WHERE id LIKE 'offline_%'")
    suspend fun deleteOfflineSeeds()

    @Query("DELETE FROM running_texts WHERE id = :id")
    suspend fun deleteById(id: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<RunningTextEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: RunningTextEntity)
}

@Dao
interface MediaItemDao {
    @Query("SELECT * FROM media_items ORDER BY sortOrder ASC")
    fun observeAll(): Flow<List<MediaItemEntity>>

    @Query("SELECT * FROM media_items WHERE status = 'VERIFIED' ORDER BY sortOrder ASC")
    fun observeVerified(): Flow<List<MediaItemEntity>>

    @Query("SELECT * FROM media_items")
    suspend fun getAll(): List<MediaItemEntity>

    @Query("UPDATE media_items SET status = :status, localPath = :localPath WHERE id = :id")
    suspend fun updateDownloadStatus(id: String, status: String, localPath: String?)

    @Query("DELETE FROM media_items WHERE id NOT IN (:activeIds)")
    suspend fun deleteRemoved(activeIds: List<String>)

    @Query("DELETE FROM media_items")
    suspend fun deleteAll()

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<MediaItemEntity>)
}

@Dao
interface FinanceSummaryDao {
    @Query("SELECT * FROM finance_summary WHERE id = 1")
    fun observe(): Flow<FinanceSummaryEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: FinanceSummaryEntity)

    @Query("DELETE FROM finance_summary")
    suspend fun deleteAll()
}

@Dao
interface PrayerScheduleApiDao {
    @Query("SELECT * FROM prayer_schedule_api WHERE dateIso = :dateIso")
    suspend fun getByDate(dateIso: String): PrayerScheduleApiEntity?

    @Query("SELECT * FROM prayer_schedule_api WHERE dateIso = :dateIso")
    fun observeByDate(dateIso: String): Flow<PrayerScheduleApiEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<PrayerScheduleApiEntity>)

    @Query("DELETE FROM prayer_schedule_api WHERE dateIso < :cutoffIso")
    suspend fun deleteOlderThan(cutoffIso: String)

    @Query("DELETE FROM prayer_schedule_api")
    suspend fun deleteAll()
}

@Dao
interface EventLogDao {
    @Query("SELECT * FROM event_log ORDER BY id DESC LIMIT :limit")
    fun observeRecent(limit: Int = 200): Flow<List<EventLogEntity>>

    @Query("SELECT COUNT(*) FROM event_log")
    suspend fun count(): Int

    @Insert
    suspend fun insert(log: EventLogEntity)

    @Query("DELETE FROM event_log WHERE id NOT IN (SELECT id FROM event_log ORDER BY id DESC LIMIT :maxRows)")
    suspend fun trimToRingSize(maxRows: Int = 2000)

    @Transaction
    suspend fun appendAndTrim(category: String, message: String, nowEpochMs: Long) {
        insert(EventLogEntity(createdAtEpochMs = nowEpochMs, category = category, message = message))
        trimToRingSize(2000)
    }
}

@Dao
interface AdminSecurityDao {
    @Query("SELECT * FROM admin_security WHERE id = 1")
    suspend fun get(): AdminSecurityEntity?

    @Query("SELECT * FROM admin_security WHERE id = 1")
    fun observe(): Flow<AdminSecurityEntity?>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: AdminSecurityEntity)
}
