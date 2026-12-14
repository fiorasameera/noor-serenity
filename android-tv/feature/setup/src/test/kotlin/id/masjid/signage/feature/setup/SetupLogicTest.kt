package id.masjid.signage.feature.setup

import com.google.common.truth.Truth.assertThat
import id.masjid.signage.core.time.TrustedClock
import java.time.ZonedDateTime
import org.junit.Test

class SetupLogicTest {
    @Test
    fun emergencyClockDraft_wrapsAndClampsLeapDayCleanly() {
        val start = EmergencyClockDraft(year = 2026, month = 1, day = 31, hour = 23, minute = 59)
        val febAdjusted = start.adjustMonth(1)
        assertThat(febAdjusted.month).isEqualTo(2)
        assertThat(febAdjusted.day).isEqualTo(28)

        val wrappedHour = start.adjustHour(1)
        val wrappedMinute = start.adjustMinute(1)
        assertThat(wrappedHour.hour).isEqualTo(0)
        assertThat(wrappedMinute.minute).isEqualTo(0)
    }

    @Test
    fun emergencyClockDraft_validatesMinimumValidEpoch() {
        val validDraft = EmergencyClockDraft(year = 2026, month = 11, day = 17, hour = 5, minute = 0)
        assertThat(validDraft.isValidMinEpoch()).isTrue()
        assertThat(validDraft.toZonedDateTimeWib().zone).isEqualTo(TrustedClock.WIB_ZONE)

        val tooEarly = EmergencyClockDraft(year = 2026, month = 1, day = 1, hour = 10, minute = 0)
        assertThat(tooEarly.isValidMinEpoch()).isFalse()
    }

    @Test
    fun setupPinValidator_enforcesSixDigitsAndConfirmationMatch() {
        assertThat(SetupPinValidator.validate("12345", "12345")).isInstanceOf(PinValidationResult.Invalid::class.java)
        assertThat(SetupPinValidator.validate("123456", "123450")).isInstanceOf(PinValidationResult.Invalid::class.java)
        assertThat(SetupPinValidator.validate("258147", "258147")).isEqualTo(PinValidationResult.Valid)
    }

    @Test
    fun fromWib_recoversFrom1970SystemResetClockToValid2026Default() {
        val resetEpoch = ZonedDateTime.of(1970, 1, 1, 7, 0, 0, 0, TrustedClock.WIB_ZONE)
        val recovered = EmergencyClockDraft.fromWib(resetEpoch)
        assertThat(recovered.isValidMinEpoch()).isTrue()
        assertThat(recovered.year).isAtLeast(2026)
    }

    @Test
    fun cityPresets_allUseValidMyQuranV3HexIds() {
        val hex32 = Regex("^[0-9a-f]{32}$")
        assertThat(SetupDefaults.cityPresets).isNotEmpty()
        SetupDefaults.cityPresets.forEach { preset ->
            assertThat(preset.myQuranCityId).matches(hex32.toPattern())
        }
    }
}
