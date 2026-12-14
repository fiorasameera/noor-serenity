package id.masjid.signage.core.prayer

import java.time.DayOfWeek
import java.time.Duration
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime

/**
 * Fungsi murni penentu fase layar TV per detik tanpa timer tersembunyi sehingga tahan restart,
 * mati listrik, atau perubahan jam.
 */
object PhaseResolver {

    private val WORSHIP_SLOTS = listOf(
        PrayerSlot.SUBUH,
        PrayerSlot.ZUHUR,
        PrayerSlot.ASAR,
        PrayerSlot.MAGRIB,
        PrayerSlot.ISYA,
    )

    fun resolve(
        nowWib: ZonedDateTime,
        todaySchedule: DailyPrayerSchedule,
        tomorrowSchedule: DailyPrayerSchedule,
        config: PrayerEngineConfig,
        demoOverride: DemoTimeOverride? = null,
    ): ScreenState {
        val effectiveNow = demoOverride?.simulatedWib ?: nowWib
        val today = effectiveNow.toLocalDate()
        val isFriday = effectiveNow.dayOfWeek == DayOfWeek.FRIDAY
        val durations = config.phaseDurationsSec

        // 1. Cek jendela fase ibadah hari ini (Subuh, Zuhur/Jumat, Asar, Magrib, Isya).
        for (slot in WORSHIP_SLOTS) {
            val targetTime = todaySchedule.timeFor(slot)
            val targetInstant = ZonedDateTime.of(today, targetTime, effectiveNow.zone)
            val preAdhanSec = durations.preAdhanFor(slot).toLong()
            val adhanSec = durations.adhan.toLong()
            val slotLabel = if (isFriday && slot == PrayerSlot.ZUHUR) "Jumat" else slot.displayName
            val dateKey = today.toString()

            val preAdhanStart = targetInstant.minusSeconds(preAdhanSec)
            val adhanEnd = targetInstant.plusSeconds(adhanSec)

            if (!effectiveNow.isBefore(preAdhanStart) && effectiveNow.isBefore(targetInstant)) {
                val rem = Duration.between(effectiveNow, targetInstant).seconds.coerceAtLeast(0L)
                return ScreenState.PreAdhan(
                    slot = slot,
                    slotLabel = slotLabel,
                    remainingSec = rem,
                    totalSec = preAdhanSec,
                    targetTime = targetTime,
                    playTarhim = config.audioSettings.tarhim.isEnabled(slot),
                )
            }

            if (!effectiveNow.isBefore(targetInstant) && effectiveNow.isBefore(adhanEnd)) {
                val rem = Duration.between(effectiveNow, adhanEnd).seconds.coerceAtLeast(0L)
                return ScreenState.Adhan(
                    slot = slot,
                    slotLabel = slotLabel,
                    remainingSec = rem,
                    totalSec = adhanSec,
                    triggerKey = "adhan_${slot.name}_$dateKey",
                    playBeep = config.audioSettings.beep.isEnabled(slot),
                )
            }

            // Hari Jumat saat Zuhur: lewati Pre-Iqamah dan Prayer, masuk ke Mode Hening Khutbah.
            if (isFriday && slot == PrayerSlot.ZUHUR) {
                val khutbahEnd = adhanEnd.plusSeconds(durations.khutbahQuiet.toLong())
                if (!effectiveNow.isBefore(adhanEnd) && effectiveNow.isBefore(khutbahEnd)) {
                    val rem = Duration.between(effectiveNow, khutbahEnd).seconds.coerceAtLeast(0L)
                    return ScreenState.KhutbahQuiet(
                        remainingSec = rem,
                        schedule = todaySchedule,
                    )
                }
            } else {
                val iqamahSec = durations.iqamah.forSlot(slot).toLong()
                val iqamahEnd = adhanEnd.plusSeconds(iqamahSec)
                val prayerEnd = iqamahEnd.plusSeconds(durations.prayer.toLong())

                if (!effectiveNow.isBefore(adhanEnd) && effectiveNow.isBefore(iqamahEnd)) {
                    val rem = Duration.between(effectiveNow, iqamahEnd).seconds.coerceAtLeast(0L)
                    return ScreenState.PreIqamah(
                        slot = slot,
                        slotLabel = slotLabel,
                        remainingSec = rem,
                        totalSec = iqamahSec,
                        triggerBeepKey = "iqamah_end_${slot.name}_$dateKey",
                        playBeepOnEnd = config.audioSettings.beep.isEnabled(slot),
                    )
                }

                if (!effectiveNow.isBefore(iqamahEnd) && effectiveNow.isBefore(prayerEnd)) {
                    val rem = Duration.between(effectiveNow, prayerEnd).seconds.coerceAtLeast(0L)
                    return ScreenState.Prayer(
                        slot = slot,
                        slotLabel = slotLabel,
                        remainingSec = rem,
                        triggerBeepKey = "iqamah_end_${slot.name}_$dateKey",
                        playBeepOnStart = config.audioSettings.beep.isEnabled(slot),
                    )
                }
            }
        }

        // 2. Cek apakah jendela Pre-Adhan Subuh besok sudah masuk (bila Subuh sangat pagi).
        val tomorrowSubuh = ZonedDateTime.of(tomorrowSchedule.date, tomorrowSchedule.subuh, effectiveNow.zone)
        val tomorrowPreSubuhStart = tomorrowSubuh.minusSeconds(durations.preAdhanSubuh.toLong())
        if (!effectiveNow.isBefore(tomorrowPreSubuhStart) && effectiveNow.isBefore(tomorrowSubuh)) {
            val rem = Duration.between(effectiveNow, tomorrowSubuh).seconds.coerceAtLeast(0L)
            return ScreenState.PreAdhan(
                slot = PrayerSlot.SUBUH,
                slotLabel = PrayerSlot.SUBUH.displayName,
                remainingSec = rem,
                totalSec = durations.preAdhanSubuh.toLong(),
                targetTime = tomorrowSchedule.subuh,
                playTarhim = config.audioSettings.tarhim.isEnabled(PrayerSlot.SUBUH),
            )
        }

        // 3. Cek Mode Siaga Malam (lintas tengah malam + Wake-Early Guard sebelum Subuh).
        val standby = resolveStandbyIfActive(effectiveNow, todaySchedule, tomorrowSchedule, config)
        if (standby != null) return standby

        // 4. Hitung waktu sholat berikutnya untuk mode NORMAL.
        val next = findNextPrayerSlot(effectiveNow, todaySchedule, tomorrowSchedule, isFriday)
        return ScreenState.Normal(
            nextSlot = next.slot,
            nextSlotLabel = next.label,
            remainingToNextSec = next.remainingSec,
            totalWindowToNextSec = next.totalWindowSec,
            isFriday = isFriday,
            schedule = todaySchedule,
        )
    }

    private fun resolveStandbyIfActive(
        nowWib: ZonedDateTime,
        todaySchedule: DailyPrayerSchedule,
        tomorrowSchedule: DailyPrayerSchedule,
        config: PrayerEngineConfig,
    ): ScreenState.Standby? {
        if (!config.standby.enabled) return null
        val start = parseLocalTimeOrNull(config.standby.startTime) ?: return null
        val configuredEnd = parseLocalTimeOrNull(config.standby.endTime) ?: return null

        val nowTime = nowWib.toLocalTime()
        val crossesMidnight = start.isAfter(configuredEnd)

        val inRawWindow = if (crossesMidnight) {
            !nowTime.isBefore(start) || nowTime.isBefore(configuredEnd)
        } else {
            !nowTime.isBefore(start) && nowTime.isBefore(configuredEnd)
        }
        if (!inRawWindow) return null

        // Wake-Early Guard (PRD 6.3): bangun paling lambat min(endTime, Subuh - wakeEarly, mulaiTarhimSubuh).
        val subuhDate = if (crossesMidnight && !nowTime.isBefore(start)) {
            tomorrowSchedule.date
        } else {
            todaySchedule.date
        }
        val subuhSchedule = if (subuhDate == tomorrowSchedule.date) tomorrowSchedule else todaySchedule
        val subuhInstant = ZonedDateTime.of(subuhDate, subuhSchedule.subuh, nowWib.zone)
        val wakeEarlyLimit = subuhInstant.minusMinutes(config.standby.wakeEarlyMinutes.toLong())
        val tarhimStart = subuhInstant.minusSeconds(config.phaseDurationsSec.preAdhanSubuh.toLong())
        val effectiveWakeInstant = minOf(
            ZonedDateTime.of(subuhDate, configuredEnd, nowWib.zone),
            wakeEarlyLimit,
            tarhimStart,
        )

        return if (nowWib.isBefore(effectiveWakeInstant)) {
            ScreenState.Standby(wakeAtTime = effectiveWakeInstant.toLocalTime())
        } else {
            null
        }
    }

    private data class NextSlotResult(
        val slot: PrayerSlot,
        val label: String,
        val remainingSec: Long,
        val totalWindowSec: Long,
    )

    private fun findNextPrayerSlot(
        nowWib: ZonedDateTime,
        todaySchedule: DailyPrayerSchedule,
        tomorrowSchedule: DailyPrayerSchedule,
        todayIsFriday: Boolean,
    ): NextSlotResult {
        val today = nowWib.toLocalDate()
        val slots = PrayerSlot.entries
        for (i in slots.indices) {
            val slot = slots[i]
            val slotTime = ZonedDateTime.of(today, todaySchedule.timeFor(slot), nowWib.zone)
            if (slotTime.isAfter(nowWib)) {
                val prevTime = if (i == 0) {
                    ZonedDateTime.of(today.minusDays(1), todaySchedule.isya, nowWib.zone)
                } else {
                    ZonedDateTime.of(today, todaySchedule.timeFor(slots[i - 1]), nowWib.zone)
                }
                val label = if (todayIsFriday && slot == PrayerSlot.ZUHUR) "Jumat" else slot.displayName
                return NextSlotResult(
                    slot = slot,
                    label = label,
                    remainingSec = Duration.between(nowWib, slotTime).seconds.coerceAtLeast(0L),
                    totalWindowSec = Duration.between(prevTime, slotTime).seconds.coerceAtLeast(1L),
                )
            }
        }
        val todayIsya = ZonedDateTime.of(today, todaySchedule.isya, nowWib.zone)
        val tomorrowSubuh = ZonedDateTime.of(tomorrowSchedule.date, tomorrowSchedule.subuh, nowWib.zone)
        return NextSlotResult(
            slot = PrayerSlot.SUBUH,
            label = PrayerSlot.SUBUH.displayName,
            remainingSec = Duration.between(nowWib, tomorrowSubuh).seconds.coerceAtLeast(0L),
            totalWindowSec = Duration.between(todayIsya, tomorrowSubuh).seconds.coerceAtLeast(1L),
        )
    }

    private fun parseLocalTimeOrNull(hhMm: String): LocalTime? = runCatching {
        LocalTime.parse(hhMm)
    }.getOrNull()
}
