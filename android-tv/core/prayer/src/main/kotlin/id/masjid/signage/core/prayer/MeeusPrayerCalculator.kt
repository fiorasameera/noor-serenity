package id.masjid.signage.core.prayer

import java.time.LocalDate
import java.time.LocalTime
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan
import kotlin.math.ceil
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin
import kotlin.math.sqrt
import kotlin.math.tan

/**
 * Mesin hisab astronomi offline (Jean Meeus, Astronomical Algorithms Bab 25)
 * terkalibrasi dengan standar Kemenag RI Kabupaten Purwakarta (PURWAKARTA_KEMENAG_COMPAT_V1).
 */
object MeeusPrayerCalculator {
    private const val WIB_OFFSET_HOURS = 7.0
    private const val SUBUH_ALTITUDE_DEG = -20.0
    private const val ISYA_ALTITUDE_DEG = -18.0
    private const val DHUHA_ALTITUDE_DEG = 4.5
    // Kemenag Bimas Islam fixes sunrise/sunset altitude at -1.0 deg (zenith 91 deg).
    private const val KEMENAG_HORIZON_ALT_DEG = -1.0
    private const val IHTIYATH_MINUTES = 2
    private const val ZUHUR_IHTIYATH_MINUTES = 3

    fun calculate(
        date: LocalDate,
        latitudeDeg: Double = -6.5569,
        longitudeDeg: Double = 107.4421,
        elevationM: Double = 80.0,
    ): DailyPrayerSchedule {
        val jd0 = julianDayAtMidnightUtc(date)
        val extraDipDeg = if (elevationM > 100.0) 0.0347 * sqrt(elevationM - 100.0) else 0.0
        val sunriseSunsetAltDeg = KEMENAG_HORIZON_ALT_DEG - extraDipDeg

        val approxNoonHour = 12.0 + WIB_OFFSET_HOURS - (longitudeDeg / 15.0)

        val zuhurHour = solvePrayerHour(jd0, approxNoonHour, longitudeDeg) { _ ->
            // Transit solar noon has hour angle 0.
            0.0
        }

        val subuhHour = solveMorningHour(jd0, 4.5, latitudeDeg, longitudeDeg, SUBUH_ALTITUDE_DEG)
        val terbitHour = solveMorningHour(jd0, 5.5, latitudeDeg, longitudeDeg, sunriseSunsetAltDeg)
        val dhuhaHour = solveMorningHour(jd0, 6.0, latitudeDeg, longitudeDeg, DHUHA_ALTITUDE_DEG)
        val asarHour = solveAsarHour(jd0, 15.0, latitudeDeg, longitudeDeg)
        val magribHour = solveEveningHour(jd0, 18.0, latitudeDeg, longitudeDeg, sunriseSunsetAltDeg)
        val isyaHour = solveEveningHour(jd0, 19.2, latitudeDeg, longitudeDeg, ISYA_ALTITUDE_DEG)

        return DailyPrayerSchedule(
            date = date,
            subuh = toRoundedTime(subuhHour, ihtiyathMin = IHTIYATH_MINUTES, roundUp = true),
            terbit = toRoundedTime(terbitHour, ihtiyathMin = -IHTIYATH_MINUTES, roundUp = false),
            dhuha = toRoundedTime(dhuhaHour, ihtiyathMin = IHTIYATH_MINUTES, roundUp = true),
            zuhur = toRoundedTime(zuhurHour, ihtiyathMin = ZUHUR_IHTIYATH_MINUTES, roundUp = true),
            asar = toRoundedTime(asarHour, ihtiyathMin = IHTIYATH_MINUTES, roundUp = true),
            magrib = toRoundedTime(magribHour, ihtiyathMin = IHTIYATH_MINUTES, roundUp = true),
            isya = toRoundedTime(isyaHour, ihtiyathMin = IHTIYATH_MINUTES, roundUp = true),
            source = "INTERNAL_MEEUS",
        )
    }

    private inline fun solvePrayerHour(
        jd0: Double,
        initialLocalHour: Double,
        longitudeDeg: Double,
        hourAngleHoursProvider: (SolarPosition) -> Double,
    ): Double {
        var localHour = initialLocalHour
        // Dua iterasi per waktu sholat memberi presisi sub-menit terhadap deklinasi & equation of time.
        repeat(2) {
            val utHours = localHour - WIB_OFFSET_HOURS
            val solar = solarPosition(jd0 + utHours / 24.0)
            val transit = 12.0 + WIB_OFFSET_HOURS - (longitudeDeg / 15.0) - (solar.equationOfTimeMin / 60.0)
            localHour = transit + hourAngleHoursProvider(solar)
        }
        return localHour
    }

    private fun solveMorningHour(
        jd0: Double,
        initialLocalHour: Double,
        latitudeDeg: Double,
        longitudeDeg: Double,
        altitudeDeg: Double,
    ): Double = solvePrayerHour(jd0, initialLocalHour, longitudeDeg) { solar ->
        -hourAngleHours(latitudeDeg, solar.declinationDeg, altitudeDeg)
    }

    private fun solveEveningHour(
        jd0: Double,
        initialLocalHour: Double,
        latitudeDeg: Double,
        longitudeDeg: Double,
        altitudeDeg: Double,
    ): Double = solvePrayerHour(jd0, initialLocalHour, longitudeDeg) { solar ->
        hourAngleHours(latitudeDeg, solar.declinationDeg, altitudeDeg)
    }

    private fun solveAsarHour(
        jd0: Double,
        initialLocalHour: Double,
        latitudeDeg: Double,
        longitudeDeg: Double,
    ): Double = solvePrayerHour(jd0, initialLocalHour, longitudeDeg) { solar ->
        val diffRad = toRad(abs(latitudeDeg - solar.declinationDeg))
        val asarAltitudeRad = atan(1.0 / (1.0 + tan(diffRad)))
        hourAngleHours(latitudeDeg, solar.declinationDeg, toDeg(asarAltitudeRad))
    }

    private fun hourAngleHours(latitudeDeg: Double, declinationDeg: Double, altitudeDeg: Double): Double {
        val latRad = toRad(latitudeDeg)
        val decRad = toRad(declinationDeg)
        val altRad = toRad(altitudeDeg)
        val cosH = ((sin(altRad) - sin(latRad) * sin(decRad)) / (cos(latRad) * cos(decRad)))
            .coerceIn(-1.0, 1.0)
        return toDeg(acos(cosH)) / 15.0
    }

    private data class SolarPosition(
        val declinationDeg: Double,
        val equationOfTimeMin: Double,
    )

    private fun solarPosition(jd: Double): SolarPosition {
        val t = (jd - 2451545.0) / 36525.0
        val l0 = normalizeDeg(280.46646 + 36000.76983 * t + 0.0003032 * t * t)
        val m = normalizeDeg(357.52911 + 35999.05029 * t - 0.0001537 * t * t)
        val mRad = toRad(m)
        val e = 0.016708634 - 0.000042037 * t - 0.0000001267 * t * t

        val c = (1.914602 - 0.004817 * t - 0.000014 * t * t) * sin(mRad) +
            (0.019993 - 0.000101 * t) * sin(2.0 * mRad) +
            0.000289 * sin(3.0 * mRad)

        val sunTrueLon = l0 + c
        val omega = 125.04 - 1934.136 * t
        val lambda = sunTrueLon - 0.00569 - 0.00478 * sin(toRad(omega))

        val eps0 = 23.0 + (26.0 + (21.448 - t * (46.8150 + t * (0.00059 - t * 0.001813))) / 60.0) / 60.0
        val eps = eps0 + 0.00256 * cos(toRad(omega))

        val epsRad = toRad(eps)
        val lambdaRad = toRad(lambda)
        val declinationDeg = toDeg(asin(sin(epsRad) * sin(lambdaRad)))

        val yTan = tan(epsRad / 2.0)
        val y = yTan * yTan
        val l0Rad = toRad(l0)
        val eqTimeRad = y * sin(2.0 * l0Rad) -
            2.0 * e * sin(mRad) +
            4.0 * e * y * sin(mRad) * cos(2.0 * l0Rad) -
            0.5 * y * y * sin(4.0 * l0Rad) -
            1.25 * e * e * sin(2.0 * mRad)

        return SolarPosition(
            declinationDeg = declinationDeg,
            equationOfTimeMin = 4.0 * toDeg(eqTimeRad),
        )
    }

    private fun julianDayAtMidnightUtc(date: LocalDate): Double {
        var y = date.year
        var m = date.monthValue
        if (m <= 2) {
            y -= 1
            m += 12
        }
        val a = floor(y / 100.0)
        val b = 2.0 - a + floor(a / 4.0)
        return floor(365.25 * (y + 4716)) + floor(30.6001 * (m + 1)) + date.dayOfMonth + b - 1524.5
    }

    private fun toRoundedTime(hours: Double, ihtiyathMin: Int, roundUp: Boolean): LocalTime {
        val rawMinutes = hours * 60.0 + ihtiyathMin
        val roundedTotalMinutes = if (roundUp) ceil(rawMinutes).toInt() else floor(rawMinutes).toInt()
        val wrapped = ((roundedTotalMinutes % 1440) + 1440) % 1440
        return LocalTime.of(wrapped / 60, wrapped % 60)
    }

    private fun normalizeDeg(deg: Double): Double {
        val rem = deg % 360.0
        return if (rem < 0.0) rem + 360.0 else rem
    }

    private fun toRad(deg: Double): Double = deg * PI / 180.0
    private fun toDeg(rad: Double): Double = rad * 180.0 / PI
}
