package id.masjid.signage.feature.setup

import id.masjid.signage.core.time.TrustedClock
import java.security.SecureRandom
import java.time.LocalDate
import java.time.LocalTime
import java.time.YearMonth
import java.time.ZonedDateTime

data class CityPreset(
    val label: String,
    val latitude: Double,
    val longitude: Double,
    val elevationM: Double,
    val myQuranCityId: String,
)

object SetupDefaults {
    val cityPresets = listOf(
        CityPreset(
            label = "Kab. Purwakarta (Default Campaka)",
            latitude = -6.5569,
            longitude = 107.4421,
            elevationM = 80.0,
            myQuranCityId = "38af86134b65d0f10fe33d30dd76442e",
        ),
        CityPreset(
            label = "Kota Bandung",
            latitude = -6.9175,
            longitude = 107.6191,
            elevationM = 768.0,
            myQuranCityId = "fc221309746013ac554571fbd180e1c8",
        ),
        CityPreset(
            label = "DKI Jakarta",
            latitude = -6.2088,
            longitude = 106.8456,
            elevationM = 8.0,
            myQuranCityId = "58a2fc6ed39fd083f55d4182bf88826d",
        ),
        CityPreset(
            label = "Kota Bekasi",
            latitude = -6.2383,
            longitude = 106.9756,
            elevationM = 19.0,
            myQuranCityId = "cedebb6e872f539bef8c3f919874e9d7",
        ),
        CityPreset(
            label = "Kota Surabaya",
            latitude = -7.2575,
            longitude = 112.7521,
            elevationM = 5.0,
            myQuranCityId = "4734ba6f3de83d861c3176a6273cac6d",
        ),
    )

    private val random = SecureRandom()

    fun generateSixDigitPairingCode(): String = "%06d".format(random.nextInt(1_000_000))
}

data class EmergencyClockDraft(
    val year: Int = 2026,
    val month: Int = 11,
    val day: Int = 17,
    val hour: Int = 12,
    val minute: Int = 0,
) {
    fun adjustYear(delta: Int): EmergencyClockDraft {
        val nextYear = (year + delta).coerceIn(2026, 2036)
        return copy(year = nextYear).clampDay()
    }

    fun adjustMonth(delta: Int): EmergencyClockDraft {
        val nextMonth = ((month - 1 + delta) % 12 + 12) % 12 + 1
        return copy(month = nextMonth).clampDay()
    }

    fun adjustDay(delta: Int): EmergencyClockDraft {
        val maxDay = YearMonth.of(year, month).lengthOfMonth()
        val nextDay = ((day - 1 + delta) % maxDay + maxDay) % maxDay + 1
        return copy(day = nextDay)
    }

    fun adjustHour(delta: Int): EmergencyClockDraft {
        val nextHour = ((hour + delta) % 24 + 24) % 24
        return copy(hour = nextHour)
    }

    fun adjustMinute(delta: Int): EmergencyClockDraft {
        val nextMinute = ((minute + delta) % 60 + 60) % 60
        return copy(minute = nextMinute)
    }

    private fun clampDay(): EmergencyClockDraft {
        val maxDay = YearMonth.of(year, month).lengthOfMonth()
        return copy(day = day.coerceIn(1, maxDay))
    }

    fun toZonedDateTimeWib(): ZonedDateTime {
        val clamped = clampDay()
        return ZonedDateTime.of(
            LocalDate.of(clamped.year, clamped.month, clamped.day),
            LocalTime.of(clamped.hour, clamped.minute, 0),
            TrustedClock.WIB_ZONE,
        )
    }

    fun isValidMinEpoch(): Boolean =
        toZonedDateTimeWib().toInstant().toEpochMilli() >= TrustedClock.MIN_VALID_EPOCH_MS

    companion object {
        fun fromWib(wib: ZonedDateTime): EmergencyClockDraft {
            val safe = if (wib.toInstant().toEpochMilli() < TrustedClock.MIN_VALID_EPOCH_MS) {
                ZonedDateTime.of(2026, 11, 17, 12, 0, 0, 0, TrustedClock.WIB_ZONE)
            } else {
                wib
            }
            return EmergencyClockDraft(
                year = safe.year.coerceIn(2026, 2036),
                month = safe.monthValue,
                day = safe.dayOfMonth,
                hour = safe.hour,
                minute = safe.minute,
            )
        }
    }
}

sealed interface PinValidationResult {
    data object Valid : PinValidationResult
    data class Invalid(val message: String) : PinValidationResult
}

object SetupPinValidator {
    private val SIX_DIGITS = Regex("^\\d{6}$")

    fun validate(pin: String, confirmation: String): PinValidationResult {
        return when {
            !SIX_DIGITS.matches(pin) -> PinValidationResult.Invalid("PIN admin harus terdiri dari 6 digit angka.")
            pin != confirmation -> PinValidationResult.Invalid("Konfirmasi PIN tidak cocok.")
            else -> PinValidationResult.Valid
        }
    }
}

sealed interface SetupStep {
    data object ModeSelection : SetupStep
    data object CloudPairing : SetupStep
    data object LocalProfile : SetupStep
    data object LocalPinCreate : SetupStep
    data object LocalPinConfirm : SetupStep
}

data class CloudPairingUiState(
    val pairingCode: String? = null,
    val statusMessage: String = "Siap membuat kode pairing 6 digit...",
    val isBusy: Boolean = false,
    val isPaired: Boolean = false,
    val pairedMosqueId: String? = null,
    val errorMessage: String? = null,
)
