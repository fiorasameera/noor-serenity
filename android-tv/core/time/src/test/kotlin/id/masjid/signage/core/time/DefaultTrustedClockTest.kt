package id.masjid.signage.core.time

import com.google.common.truth.Truth.assertThat
import java.time.ZonedDateTime
import kotlinx.coroutines.test.runTest
import org.junit.Test

class DefaultTrustedClockTest {

    private class FakeTimeProvider(
        var elapsed: Long = 10_000L,
        var systemTime: Long = TrustedClock.MIN_VALID_EPOCH_MS + 1_000_000L,
    ) : MonotonicTimeProvider {
        override fun elapsedRealtimeMs(): Long = elapsed
        override fun systemCurrentTimeMs(): Long = systemTime
    }

    private class InMemoryPersistence(var saved: Long? = null) : TimePersistence {
        override suspend fun readLastKnownGoodEpochMs(): Long? = saved
        override suspend fun writeLastKnownGoodEpochMs(epochMs: Long) {
            saved = epochMs
        }
    }

    @Test
    fun `detects 1970 RTC reset on boot and triggers Suspect using saved lastKnownGoodEpochMs`() = runTest {
        val lastGood = TrustedClock.MIN_VALID_EPOCH_MS + 86_400_000L
        val provider = FakeTimeProvider(elapsed = 5_000L, systemTime = 946_684_800_000L) // year 2000
        val persistence = InMemoryPersistence(saved = lastGood)
        val clock = DefaultTrustedClock(persistence, provider)

        val confidence = clock.initializeOnBoot()
        assertThat(confidence).isInstanceOf(ClockConfidence.Suspect::class.java)
        val suspect = confidence as ClockConfidence.Suspect
        assertThat(suspect.lastKnownGoodEpochMs).isEqualTo(lastGood)

        // Jam monotonic terus berjalan dari anchor lastGood tanpa terpengaruh jam sistem yang reset.
        provider.elapsed += 12_000L
        assertThat(clock.nowEpochMs()).isEqualTo(lastGood + 12_000L)
    }

    @Test
    fun `recovers from Suspect via HTTP Date header or manual D-Pad adjustment`() = runTest {
        val provider = FakeTimeProvider(elapsed = 2_000L, systemTime = 1_000L)
        val persistence = InMemoryPersistence(saved = TrustedClock.MIN_VALID_EPOCH_MS + 60_000L)
        val clock = DefaultTrustedClock(persistence, provider)

        assertThat(clock.initializeOnBoot()).isInstanceOf(ClockConfidence.Suspect::class.java)

        val manual = ZonedDateTime.of(2026, 11, 17, 16, 30, 0, 0, TrustedClock.WIB_ZONE)
        clock.applyManualWibDateTime(manual)
        assertThat(clock.confidence.value).isEqualTo(ClockConfidence.ManuallyAdjusted)
        assertThat(persistence.saved).isEqualTo(manual.toInstant().toEpochMilli())

        val accepted = clock.applyHttpDateHeader("Tue, 17 Nov 2026 09:35:00 GMT", "HTTP:firebase")
        assertThat(accepted).isTrue()
        assertThat(clock.confidence.value).isInstanceOf(ClockConfidence.NetworkVerified::class.java)
        assertThat(clock.nowWib().hour).isEqualTo(16)
        assertThat(clock.nowWib().minute).isEqualTo(35)
    }
}
