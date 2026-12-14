package id.masjid.signage.feature.standby

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import id.masjid.signage.core.designsystem.NoorIslamicOrnamentRule
import id.masjid.signage.core.designsystem.NoorMosqueDomeMark
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorTheme
import id.masjid.signage.core.prayer.HijriCalendar
import java.time.LocalTime
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * Computes bounded +-16 dp pixel-shift offsets along an 8-point circle changing every minute
 * to prevent static burn-in on LED/OLED TV panels during night standby.
 */
object StandbyPixelShift {
    const val MAX_SHIFT_DP = 16
    private const val STEPS = 8
    private const val INTERVAL_SECONDS = 60L

    fun offsetDpForEpochSeconds(epochSeconds: Long): Pair<Int, Int> {
        val step = ((epochSeconds / INTERVAL_SECONDS) % STEPS + STEPS) % STEPS
        val angle = (2.0 * PI * step) / STEPS
        val x = (cos(angle) * MAX_SHIFT_DP).roundToInt().coerceIn(-MAX_SHIFT_DP, MAX_SHIFT_DP)
        val y = (sin(angle) * MAX_SHIFT_DP).roundToInt().coerceIn(-MAX_SHIFT_DP, MAX_SHIFT_DP)
        return x to y
    }
}

@Composable
fun StandbyScreen(
    mosqueName: String,
    wakeAtTime: LocalTime,
    nowWib: ZonedDateTime,
    hijriOffsetDays: Int,
    advanceHijriAtMagrib: Boolean,
    magribTime: LocalTime?,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val shift = StandbyPixelShift.offsetDpForEpochSeconds(nowWib.toEpochSecond())
    val timeText = remember(nowWib.hour, nowWib.minute) {
        nowWib.format(TIME_HH_MM_FORMAT)
    }
    val wakeText = remember(wakeAtTime) {
        wakeAtTime.format(TIME_HH_MM_FORMAT)
    }
    val dateLabel = remember(nowWib.toLocalDate()) {
        nowWib.format(DATE_ID_FORMAT)
    }
    val hijriLabel = remember(nowWib.toLocalDate(), nowWib.hour, hijriOffsetDays, advanceHijriAtMagrib) {
        HijriCalendar.toHijri(
            gregorianDate = nowWib.toLocalDate(),
            offsetDays = hijriOffsetDays,
            nowTime = nowWib.toLocalTime(),
            magribTime = magribTime,
            advanceAtMagrib = advanceHijriAtMagrib,
        ).formatted()
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.nightCanvas)
            .padding(NoorTheme.spacing.tvSafeMargin),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier.offset {
                val pxX = (shift.first.dp).roundToPx()
                val pxY = (shift.second.dp).roundToPx()
                IntOffset(pxX, pxY)
            },
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            NoorMosqueDomeMark(
                size = 44.dp,
                tint = colors.nightDim.copy(alpha = 0.28f),
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = mosqueName.ifBlank { "Masjid" },
                color = colors.nightDim,
                style = NoorTheme.typography.tvDisplay.copy(fontWeight = FontWeight.Medium),
            )
            Spacer(modifier = Modifier.height(NoorTheme.spacing.sm))
            Text(
                text = timeText,
                color = colors.onNightCanvas.copy(alpha = 0.78f),
                style = NoorTheme.typography.tvCountdown,
            )
            Spacer(modifier = Modifier.height(8.dp))
            NoorIslamicOrnamentRule(
                modifier = Modifier.fillMaxWidth(0.32f),
                lineColor = colors.nightDim.copy(alpha = 0.25f),
                diamondColor = colors.nightDim.copy(alpha = 0.45f),
            )
            Spacer(modifier = Modifier.height(8.dp))
            Text(
                text = "$dateLabel  •  $hijriLabel",
                color = colors.nightDim,
                style = NoorTheme.typography.tvBody,
            )
            Spacer(modifier = Modifier.height(NoorTheme.spacing.lg))
            NoorStatusPill(
                text = "MODE SIAGA MALAM  •  AKTIF KEMBALI PUKUL $wakeText WIB",
                tone = NoorPillTone.Obsidian,
            )
        }
    }
}

private val TIME_HH_MM_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("HH:mm", Locale.US)
private val DATE_ID_FORMAT: DateTimeFormatter = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.forLanguageTag("id-ID"))
