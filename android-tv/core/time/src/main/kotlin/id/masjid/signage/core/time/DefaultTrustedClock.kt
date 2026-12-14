package id.masjid.signage.core.time

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import java.time.Instant
import java.time.ZonedDateTime
import java.util.concurrent.atomic.AtomicLong
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first

private val Context.timeDataStore: DataStore<Preferences> by preferencesDataStore(name = "trusted_clock")

class DataStoreLastKnownTimeStore(private val context: Context) : TimePersistence {
    private val keyLastGoodEpoch = longPreferencesKey("last_known_good_epoch_ms")

    override suspend fun readLastKnownGoodEpochMs(): Long? {
        val prefs = context.timeDataStore.data.first()
        return prefs[keyLastGoodEpoch]
    }

    override suspend fun writeLastKnownGoodEpochMs(epochMs: Long) {
        context.timeDataStore.edit { prefs ->
            prefs[keyLastGoodEpoch] = epochMs
        }
    }
}

/**
 * Menghitung seluruh waktu dari SystemClock.elapsedRealtime() + baseEpochMs sehingga kebal
 * terhadap loncatan jam sistem selama perangkat menyala.
 */
class DefaultTrustedClock(
    private val persistence: TimePersistence,
    private val timeProvider: MonotonicTimeProvider = AndroidMonotonicTimeProvider,
) : TrustedClock {

    private val baseEpochMs = AtomicLong(
        maxOf(TrustedClock.MIN_VALID_EPOCH_MS, timeProvider.systemCurrentTimeMs()) -
            timeProvider.elapsedRealtimeMs(),
    )

    private val _confidence = MutableStateFlow<ClockConfidence>(ClockConfidence.RtcPlausible)
    override val confidence: StateFlow<ClockConfidence> = _confidence.asStateFlow()

    suspend fun initializeOnBoot(): ClockConfidence {
        val saved = persistence.readLastKnownGoodEpochMs()
        val sysNow = timeProvider.systemCurrentTimeMs()
        val elapsed = timeProvider.elapsedRealtimeMs()
        val (anchorEpochMs, initialConfidence) = ClockSanityChecker.evaluateBootClock(sysNow, saved)
        baseEpochMs.set(anchorEpochMs - elapsed)
        _confidence.value = initialConfidence
        return initialConfidence
    }

    suspend fun applyNetworkEpoch(epochMs: Long, source: String) {
        if (epochMs !in TrustedClock.MIN_VALID_EPOCH_MS..TrustedClock.MAX_VALID_EPOCH_MS) return
        val elapsed = timeProvider.elapsedRealtimeMs()
        baseEpochMs.set(epochMs - elapsed)
        _confidence.value = ClockConfidence.NetworkVerified(source = source, syncedAtElapsedMs = elapsed)
        persistence.writeLastKnownGoodEpochMs(epochMs)
    }

    suspend fun applyHttpDateHeader(dateHeader: String?, source: String): Boolean {
        val parsed = HttpDateParser.parseEpochMsOrNull(dateHeader) ?: return false
        if (parsed !in TrustedClock.MIN_VALID_EPOCH_MS..TrustedClock.MAX_VALID_EPOCH_MS) return false
        // Jangan menimpa NetworkVerified dari SNTP yang lebih akurat jika baru saja sinkron.
        val current = _confidence.value
        if (current is ClockConfidence.NetworkVerified && current.source.startsWith("SNTP:")) {
            return true
        }
        applyNetworkEpoch(parsed, source)
        return true
    }

    suspend fun applyManualWibDateTime(manualWib: ZonedDateTime) {
        val epochMs = manualWib.toInstant().toEpochMilli()
        val elapsed = timeProvider.elapsedRealtimeMs()
        baseEpochMs.set(epochMs - elapsed)
        _confidence.value = ClockConfidence.ManuallyAdjusted
        persistence.writeLastKnownGoodEpochMs(epochMs)
    }

    suspend fun persistLastKnownGoodIfReliable() {
        if (_confidence.value !is ClockConfidence.Suspect) {
            persistence.writeLastKnownGoodEpochMs(nowEpochMs())
        }
    }

    override fun nowInstant(): Instant =
        Instant.ofEpochMilli(baseEpochMs.get() + timeProvider.elapsedRealtimeMs())
}
