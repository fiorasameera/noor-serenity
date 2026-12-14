package id.masjid.signage.feature.standby

import com.google.common.truth.Truth.assertThat
import org.junit.Test
import kotlin.math.abs

class StandbyPixelShiftTest {
    @Test
    fun pixelShift_cyclesAcrossMultiplePositionsWithinMax16DpBound() {
        val offsets = (0L until 8L).map { minute ->
            StandbyPixelShift.offsetDpForEpochSeconds(minute * 60L)
        }.toSet()

        assertThat(offsets.size).isEqualTo(8)
        offsets.forEach { (x, y) ->
            assertThat(abs(x)).isAtMost(StandbyPixelShift.MAX_SHIFT_DP)
            assertThat(abs(y)).isAtMost(StandbyPixelShift.MAX_SHIFT_DP)
        }
    }

    @Test
    fun pixelShift_remainsConstantWithinSameMinuteWindow() {
        val a = StandbyPixelShift.offsetDpForEpochSeconds(120L)
        val b = StandbyPixelShift.offsetDpForEpochSeconds(179L)
        val next = StandbyPixelShift.offsetDpForEpochSeconds(180L)

        assertThat(a).isEqualTo(b)
        assertThat(next).isNotEqualTo(a)
    }
}
