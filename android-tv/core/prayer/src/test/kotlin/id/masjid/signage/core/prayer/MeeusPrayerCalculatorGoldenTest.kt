package id.masjid.signage.core.prayer

import com.google.common.truth.Truth.assertThat
import com.google.common.truth.Truth.assertWithMessage
import java.io.File
import java.time.Duration
import java.time.LocalDate
import java.time.LocalTime
import org.junit.Test
import kotlin.math.abs

class MeeusPrayerCalculatorGoldenTest {

    @Test
    fun `matches official 730-day Kemenag Purwakarta 2026-2027 schedule within 1 minute`() {
        val csvFile = listOf(
            "../../../tools/kemenag-dataset/purwakarta_2026_2027.csv",
            "../../tools/kemenag-dataset/purwakarta_2026_2027.csv",
            "tools/kemenag-dataset/purwakarta_2026_2027.csv",
        ).map(::File).firstOrNull { it.exists() }
            ?: error("Golden dataset purwakarta_2026_2027.csv tidak ditemukan.")

        val lines = csvFile.readLines().drop(1).filter { it.isNotBlank() }
        assertThat(lines.size).isEqualTo(730)

        var maxDiffMin = 0L
        var worstSample = ""

        for (line in lines) {
            val cols = line.split(",")
            val date = LocalDate.parse(cols[0])
            val expected = mapOf(
                "subuh" to LocalTime.parse(cols[2]),
                "terbit" to LocalTime.parse(cols[3]),
                "dhuha" to LocalTime.parse(cols[4]),
                "zuhur" to LocalTime.parse(cols[5]),
                "asar" to LocalTime.parse(cols[6]),
                "magrib" to LocalTime.parse(cols[7]),
                "isya" to LocalTime.parse(cols[8]),
            )

            val actual = MeeusPrayerCalculator.calculate(
                date = date,
                latitudeDeg = -6.5569,
                longitudeDeg = 107.4421,
                elevationM = 80.0,
            )

            val pairs = listOf(
                "subuh" to actual.subuh,
                "terbit" to actual.terbit,
                "dhuha" to actual.dhuha,
                "zuhur" to actual.zuhur,
                "asar" to actual.asar,
                "magrib" to actual.magrib,
                "isya" to actual.isya,
            )

            for ((slot, actTime) in pairs) {
                val expTime = expected.getValue(slot)
                val diffMin = abs(Duration.between(expTime, actTime).toMinutes())
                if (diffMin > maxDiffMin) {
                    maxDiffMin = diffMin
                    worstSample = "$date $slot expected=$expTime actual=$actTime diff=${diffMin}m"
                }
                assertWithMessage("Selisih $slot pada $date (expected=$expTime, actual=$actTime)")
                    .that(diffMin)
                    .isAtMost(1L)
            }
        }

        println("Golden test 730 hari Purwakarta selesai. Selisih maks = $maxDiffMin menit ($worstSample)")
    }
}
