package id.masjid.signage.core.prayer

import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import kotlinx.serialization.Serializable

enum class PrayerSlot(val displayName: String, val isFardhu: Boolean) {
    SUBUH("Subuh", true),
    TERBIT("Terbit", false),
    DHUHA("Dhuha", false),
    ZUHUR("Zuhur", true),
    ASAR("Asar", true),
    MAGRIB("Magrib", true),
    ISYA("Isya", true),
}

data class DailyPrayerSchedule(
    val date: LocalDate,
    val subuh: LocalTime,
    val terbit: LocalTime,
    val dhuha: LocalTime,
    val zuhur: LocalTime,
    val asar: LocalTime,
    val magrib: LocalTime,
    val isya: LocalTime,
    val source: String = "INTERNAL_MEEUS",
) {
    fun timeFor(slot: PrayerSlot): LocalTime = when (slot) {
        PrayerSlot.SUBUH -> subuh
        PrayerSlot.TERBIT -> terbit
        PrayerSlot.DHUHA -> dhuha
        PrayerSlot.ZUHUR -> zuhur
        PrayerSlot.ASAR -> asar
        PrayerSlot.MAGRIB -> magrib
        PrayerSlot.ISYA -> isya
    }

    fun applyOffsets(offsets: PrayerOffsets): DailyPrayerSchedule = copy(
        subuh = subuh.plusMinutes(offsets.subuh.toLong()),
        terbit = terbit.plusMinutes(offsets.terbit.toLong()),
        dhuha = dhuha.plusMinutes(offsets.dhuha.toLong()),
        zuhur = zuhur.plusMinutes(offsets.zuhur.toLong()),
        asar = asar.plusMinutes(offsets.asar.toLong()),
        magrib = magrib.plusMinutes(offsets.magrib.toLong()),
        isya = isya.plusMinutes(offsets.isya.toLong()),
    )

    fun toSlotList(isFriday: Boolean): List<Pair<String, LocalTime>> = listOf(
        PrayerSlot.SUBUH.displayName to subuh,
        PrayerSlot.TERBIT.displayName to terbit,
        PrayerSlot.DHUHA.displayName to dhuha,
        (if (isFriday) "Jumat" else PrayerSlot.ZUHUR.displayName) to zuhur,
        PrayerSlot.ASAR.displayName to asar,
        PrayerSlot.MAGRIB.displayName to magrib,
        PrayerSlot.ISYA.displayName to isya,
    )
}

@Serializable
data class PrayerOffsets(
    val subuh: Int = 0,
    val terbit: Int = 0,
    val dhuha: Int = 0,
    val zuhur: Int = 0,
    val asar: Int = 0,
    val magrib: Int = 0,
    val isya: Int = 0,
)

@Serializable
data class IqamahDurationsSec(
    val subuh: Int = 600,
    val zuhur: Int = 420,
    val asar: Int = 420,
    val magrib: Int = 300,
    val isya: Int = 420,
) {
    fun forSlot(slot: PrayerSlot): Int = when (slot) {
        PrayerSlot.SUBUH -> subuh
        PrayerSlot.ZUHUR -> zuhur
        PrayerSlot.ASAR -> asar
        PrayerSlot.MAGRIB -> magrib
        PrayerSlot.ISYA -> isya
        PrayerSlot.TERBIT, PrayerSlot.DHUHA -> 0
    }
}

@Serializable
data class PhaseDurationsSec(
    val preAdhanSubuh: Int = 600,
    val preAdhanDefault: Int = 300,
    val adhan: Int = 210,
    val iqamah: IqamahDurationsSec = IqamahDurationsSec(),
    val prayer: Int = 600,
    val khutbahQuiet: Int = 2700,
) {
    fun preAdhanFor(slot: PrayerSlot): Int = when (slot) {
        PrayerSlot.SUBUH -> preAdhanSubuh
        PrayerSlot.ZUHUR, PrayerSlot.ASAR, PrayerSlot.MAGRIB, PrayerSlot.ISYA -> preAdhanDefault
        PrayerSlot.TERBIT, PrayerSlot.DHUHA -> 0
    }
}

@Serializable
data class FardhuAudioFlags(
    val subuh: Boolean = true,
    val zuhur: Boolean = false,
    val asar: Boolean = false,
    val magrib: Boolean = false,
    val isya: Boolean = false,
) {
    fun isEnabled(slot: PrayerSlot): Boolean = when (slot) {
        PrayerSlot.SUBUH -> subuh
        PrayerSlot.ZUHUR -> zuhur
        PrayerSlot.ASAR -> asar
        PrayerSlot.MAGRIB -> magrib
        PrayerSlot.ISYA -> isya
        PrayerSlot.TERBIT, PrayerSlot.DHUHA -> false
    }
}

@Serializable
data class AudioSettings(
    val tarhim: FardhuAudioFlags = FardhuAudioFlags(subuh = true),
    val beep: FardhuAudioFlags = FardhuAudioFlags(
        subuh = true,
        zuhur = true,
        asar = true,
        magrib = true,
        isya = true,
    ),
)

@Serializable
data class StandbyConfig(
    val enabled: Boolean = true,
    val startTime: String = "22:30",
    val endTime: String = "03:00",
    val wakeEarlyMinutes: Int = 15,
)

@Serializable
data class PrayerEngineConfig(
    val latitude: Double = -6.5569,
    val longitude: Double = 107.4421,
    val elevationM: Double = 80.0,
    val hijriOffsetDays: Int = 0,
    val prayerOffsets: PrayerOffsets = PrayerOffsets(),
    val phaseDurationsSec: PhaseDurationsSec = PhaseDurationsSec(),
    val audioSettings: AudioSettings = AudioSettings(),
    val standby: StandbyConfig = StandbyConfig(),
)

sealed interface ScreenState {
    data class Normal(
        val nextSlot: PrayerSlot,
        val nextSlotLabel: String,
        val remainingToNextSec: Long,
        val totalWindowToNextSec: Long = 0L,
        val isFriday: Boolean,
        val schedule: DailyPrayerSchedule,
    ) : ScreenState

    data class PreAdhan(
        val slot: PrayerSlot,
        val slotLabel: String,
        val remainingSec: Long,
        val totalSec: Long,
        val targetTime: LocalTime,
        val playTarhim: Boolean,
    ) : ScreenState

    data class Adhan(
        val slot: PrayerSlot,
        val slotLabel: String,
        val remainingSec: Long,
        val totalSec: Long,
        val triggerKey: String,
        val playBeep: Boolean,
    ) : ScreenState

    data class PreIqamah(
        val slot: PrayerSlot,
        val slotLabel: String,
        val remainingSec: Long,
        val totalSec: Long,
        val triggerBeepKey: String,
        val playBeepOnEnd: Boolean,
    ) : ScreenState

    data class Prayer(
        val slot: PrayerSlot,
        val slotLabel: String,
        val remainingSec: Long,
        val triggerBeepKey: String,
        val playBeepOnStart: Boolean,
    ) : ScreenState

    data class KhutbahQuiet(
        val remainingSec: Long,
        val schedule: DailyPrayerSchedule,
    ) : ScreenState

    data class Standby(
        val wakeAtTime: LocalTime,
    ) : ScreenState
}

data class DemoTimeOverride(
    val simulatedWib: ZonedDateTime,
) {
    companion object {
        val WIB: ZoneId = ZoneId.of("Asia/Jakarta")
    }
}
