package id.masjid.signage.core.time

import android.os.SystemClock
import java.time.Instant
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlinx.coroutines.flow.StateFlow

sealed interface ClockConfidence {
    /** Terkalibrasi via SNTP atau HTTP Date header selama sesi menyala ini. */
    data class NetworkVerified(val source: String, val syncedAtElapsedMs: Long) : ClockConfidence

    /** Jam sistem valid (>= lastKnownGoodEpochMs), belum diverifikasi jaringan sejak boot. */
    data object RtcPlausible : ClockConfidence

    /** Ditetapkan oleh pengurus/marbot melalui layar "Atur Jam" D-Pad saat offline. */
    data object ManuallyAdjusted : ClockConfidence

    /** Jam sistem terdeteksi mundur/reset ke 1970 dan belum ada koneksi internet. */
    data class Suspect(val systemEpochMs: Long, val lastKnownGoodEpochMs: Long) : ClockConfidence
}

interface TrustedClock {
    val confidence: StateFlow<ClockConfidence>
    fun nowInstant(): Instant
    fun nowWib(): ZonedDateTime = nowInstant().atZone(WIB_ZONE)
    fun nowEpochMs(): Long = nowInstant().toEpochMilli()

    companion object {
        val WIB_ZONE: ZoneId = ZoneId.of("Asia/Jakarta")
        // Batas minimum absolut: 16 Nov 2026 00:00 WIB (2026-11-15T17:00:00Z).
        const val MIN_VALID_EPOCH_MS: Long = 1794762000000L
        // Batas maksimum masuk akal: 01 Jan 2050 00:00 UTC untuk menolak loncatan korup (mis. tahun 2090).
        const val MAX_VALID_EPOCH_MS: Long = 2524608000000L
    }
}

interface MonotonicTimeProvider {
    fun elapsedRealtimeMs(): Long
    fun systemCurrentTimeMs(): Long
}

object AndroidMonotonicTimeProvider : MonotonicTimeProvider {
    override fun elapsedRealtimeMs(): Long = SystemClock.elapsedRealtime()
    override fun systemCurrentTimeMs(): Long = System.currentTimeMillis()
}

interface TimePersistence {
    suspend fun readLastKnownGoodEpochMs(): Long?
    suspend fun writeLastKnownGoodEpochMs(epochMs: Long)
}
