package id.masjid.signage.core.prayer

import java.time.LocalDate
import java.time.LocalTime
import kotlin.math.floor

data class HijriDate(
    val day: Int,
    val month: Int,
    val year: Int,
) {
    fun monthNameId(): String = HIJRI_MONTHS.getOrElse(month - 1) { "" }

    fun formatted(): String = "$day ${monthNameId()} $year H"

    companion object {
        private val HIJRI_MONTHS = listOf(
            "Muharam",
            "Safar",
            "Rabiul Awal",
            "Rabiul Akhir",
            "Jumadil Awal",
            "Jumadil Akhir",
            "Rajab",
            "Sya'ban",
            "Ramadhan",
            "Syawal",
            "Dzulqa'dah",
            "Dzulhijjah",
        )
    }
}

/**
 * Konversi Masehi ke Hijriyah memakai algoritma tabular Kuwaiti plus koreksi manual DKM (+-2 hari)
 * dan opsi pergantian tanggal Hijriyah saat waktu Magrib.
 */
object HijriCalendar {

    fun toHijri(
        gregorianDate: LocalDate,
        offsetDays: Int = 0,
        nowTime: LocalTime? = null,
        magribTime: LocalTime? = null,
        advanceAtMagrib: Boolean = false,
    ): HijriDate {
        val magribAdjustment =
            if (advanceAtMagrib && nowTime != null && magribTime != null && !nowTime.isBefore(magribTime)) 1L else 0L
        val effectiveDate = gregorianDate.plusDays(offsetDays.toLong() + magribAdjustment)
        return kuwaitiTabular(effectiveDate)
    }

    private fun kuwaitiTabular(date: LocalDate): HijriDate {
        var day = date.dayOfMonth.toDouble()
        var month = date.monthValue.toDouble()
        var year = date.year.toDouble()

        var m = month
        var y = year
        if (m < 3) {
            y -= 1
            m += 12
        }

        var a = floor(y / 100.0)
        var b = 2 - a + floor(a / 4.0)
        if (y < 1583) b = 0.0
        if (y == 1582.0) {
            if (m > 10) b = -10.0
            if (m == 10.0) {
                b = 0.0
                if (day > 4) b = -10.0
            }
        }

        val jd = floor(365.25 * (y + 4716)) + floor(30.6001 * (m + 1)) + day + b - 1524
        val iyear = 10631.0 / 30.0
        val epochAstro = 1948084.0
        val shift1 = 8.01 / 60.0

        var z = jd - epochAstro
        val cyc = floor(z / 10631.0)
        z -= 10631.0 * cyc
        val j = floor((z - shift1) / iyear)
        val iy = 30.0 * cyc + j
        z -= floor(j * iyear + shift1)
        var im = floor((z + 28.5001) / 29.5)
        if (im == 13.0) im = 12.0
        val id = z - floor(29.5001 * im - 29.0)

        return HijriDate(
            day = id.toInt().coerceIn(1, 30),
            month = im.toInt().coerceIn(1, 12),
            year = iy.toInt(),
        )
    }
}
