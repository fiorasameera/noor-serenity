package id.masjid.signage.core.prayer

import com.google.common.truth.Truth.assertThat
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import org.junit.Test

class PhaseResolverTest {
    private val wib = ZoneId.of("Asia/Jakarta")
    private val thursday = LocalDate.of(2026, 11, 19)
    private val friday = LocalDate.of(2026, 11, 20)
    private val saturday = LocalDate.of(2026, 11, 21)

    private val thursdaySchedule = MeeusPrayerCalculator.calculate(thursday)
    private val fridaySchedule = MeeusPrayerCalculator.calculate(friday)
    private val saturdaySchedule = MeeusPrayerCalculator.calculate(saturday)
    private val defaultConfig = PrayerEngineConfig()

    @Test
    fun `transitions deterministically through normal, preAdhan, adhan, preIqamah, prayer on weekday`() {
        val zuhur = thursdaySchedule.zuhur

        val normalAt10 = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, LocalTime.of(10, 0), wib),
            thursdaySchedule,
            fridaySchedule,
            defaultConfig,
        )
        assertThat(normalAt10).isInstanceOf(ScreenState.Normal::class.java)
        assertThat((normalAt10 as ScreenState.Normal).nextSlot).isEqualTo(PrayerSlot.ZUHUR)

        val preAdhan = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, zuhur.minusMinutes(2), wib),
            thursdaySchedule,
            fridaySchedule,
            defaultConfig,
        )
        assertThat(preAdhan).isInstanceOf(ScreenState.PreAdhan::class.java)
        assertThat((preAdhan as ScreenState.PreAdhan).remainingSec).isEqualTo(120L)

        val adhan = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, zuhur, wib),
            thursdaySchedule,
            fridaySchedule,
            defaultConfig,
        )
        assertThat(adhan).isInstanceOf(ScreenState.Adhan::class.java)
        assertThat((adhan as ScreenState.Adhan).playBeep).isTrue()

        val preIqamah = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, zuhur.plusSeconds(defaultConfig.phaseDurationsSec.adhan.toLong()), wib),
            thursdaySchedule,
            fridaySchedule,
            defaultConfig,
        )
        assertThat(preIqamah).isInstanceOf(ScreenState.PreIqamah::class.java)

        val prayerStart = zuhur
            .plusSeconds(defaultConfig.phaseDurationsSec.adhan.toLong())
            .plusSeconds(defaultConfig.phaseDurationsSec.iqamah.zuhur.toLong())
        val prayer = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, prayerStart, wib),
            thursdaySchedule,
            fridaySchedule,
            defaultConfig,
        )
        assertThat(prayer).isInstanceOf(ScreenState.Prayer::class.java)
    }

    @Test
    fun `friday zuhur renames label to Jumat and enters KhutbahQuiet after adhan`() {
        val jumatTime = fridaySchedule.zuhur
        val preAdhan = PhaseResolver.resolve(
            ZonedDateTime.of(friday, jumatTime.minusMinutes(1), wib),
            fridaySchedule,
            saturdaySchedule,
            defaultConfig,
        ) as ScreenState.PreAdhan
        assertThat(preAdhan.slotLabel).isEqualTo("Jumat")

        val postAdhan = PhaseResolver.resolve(
            ZonedDateTime.of(friday, jumatTime.plusSeconds(defaultConfig.phaseDurationsSec.adhan.toLong() + 5L), wib),
            fridaySchedule,
            saturdaySchedule,
            defaultConfig,
        )
        assertThat(postAdhan).isInstanceOf(ScreenState.KhutbahQuiet::class.java)
    }

    @Test
    fun `standby wake-early guard wakes TV before subuh even when endTime is past subuh`() {
        val lateStandbyCfg = defaultConfig.copy(
            standby = StandbyConfig(enabled = true, startTime = "22:30", endTime = "05:00", wakeEarlyMinutes = 15),
        )
        // Jam 02:00 masih Standby
        val at2Am = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, LocalTime.of(2, 0), wib),
            thursdaySchedule,
            fridaySchedule,
            lateStandbyCfg,
        )
        assertThat(at2Am).isInstanceOf(ScreenState.Standby::class.java)

        // Jam Subuh - 12 menit sudah wajib bangun karena wakeEarly=15 menit, masuk Normal sebelum Pre-Adhan (10 menit).
        val atSubuhMinus12 = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, thursdaySchedule.subuh.minusMinutes(12), wib),
            thursdaySchedule,
            fridaySchedule,
            lateStandbyCfg,
        )
        assertThat(atSubuhMinus12).isInstanceOf(ScreenState.Normal::class.java)

        val atSubuhMinus9 = PhaseResolver.resolve(
            ZonedDateTime.of(thursday, thursdaySchedule.subuh.minusMinutes(9), wib),
            thursdaySchedule,
            fridaySchedule,
            lateStandbyCfg,
        )
        assertThat(atSubuhMinus9).isInstanceOf(ScreenState.PreAdhan::class.java)
    }

    @Test
    fun `hijri calendar supports manual +-2 day offset and maghrib rollover`() {
        val date = LocalDate.of(2026, 11, 17)
        val base = HijriCalendar.toHijri(date, offsetDays = 0)
        val plus1 = HijriCalendar.toHijri(date, offsetDays = 1)
        val atMagrib = HijriCalendar.toHijri(
            date,
            offsetDays = 0,
            nowTime = LocalTime.of(18, 0),
            magribTime = LocalTime.of(17, 51),
            advanceAtMagrib = true,
        )

        assertThat(base.year).isEqualTo(1448)
        assertThat(plus1).isEqualTo(atMagrib)
        assertThat(base.formatted()).contains("1448 H")
    }
}
