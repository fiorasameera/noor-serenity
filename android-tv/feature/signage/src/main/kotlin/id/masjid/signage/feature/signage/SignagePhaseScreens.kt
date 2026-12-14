package id.masjid.signage.feature.signage

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.FormatQuote
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import coil3.ImageLoader
import id.masjid.signage.core.designsystem.NoorCountdownRing
import id.masjid.signage.core.designsystem.NoorIslamicOrnamentRule
import id.masjid.signage.core.designsystem.NoorMosqueDomeMark
import id.masjid.signage.core.designsystem.NoorOfficerMedallion
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorTheme
import id.masjid.signage.core.designsystem.R as DesignR
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.PrayerSlot
import id.masjid.signage.core.prayer.ScreenState
import java.time.DayOfWeek
import java.time.ZonedDateTime

/**
 * Architectural prayer-phase transitions for Noor Serenity v2:
 * - PRE_ADHAN & PRE_IQAMAH: Horology countdown dial + ceremonial quote/shaf card
 * - ADHAN: Ceremonial muadzin medallion stage + 5-slot active strip
 * - PRAYER & KHUTBAH: Zero-glare Obsidian Night (#070A08) khusyuk mode
 */
@Composable
fun PreCountdownPhaseScreen(
    header: SignageHeaderInfo,
    nowWib: ZonedDateTime,
    schedule: DailyPrayerSchedule,
    hijriOffsetDays: Int,
    advanceHijriAtMagrib: Boolean,
    imageLoader: ImageLoader,
    headlineTop: String,
    slotLabel: String,
    remainingSec: Long,
    totalSec: Long,
    calloutText: String,
    calloutSource: String,
    bottomReminderText: String,
    activeSlot: PrayerSlot,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val effectiveTotalSec = if (header.demoActiveLabel != null) {
        remember(headlineTop, activeSlot, header.demoActiveLabel) {
            remainingSec.coerceAtLeast(1L)
        }
    } else {
        totalSec.coerceAtLeast(1L)
    }
    val progress = remainingSec.toFloat() / effectiveTotalSec.toFloat()

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.neutral)
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        SignageTopHeaderBar(
            header = header,
            nowWib = nowWib,
            hijriOffsetDays = hijriOffsetDays,
            advanceHijriAtMagrib = advanceHijriAtMagrib,
            magribTime = schedule.magrib,
            imageLoader = imageLoader,
            showInlineClock = true,
        )

        Row(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.xl),
        ) {
            Column(
                modifier = Modifier.weight(1.08f),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                NoorStatusPill(
                    text = headlineTop,
                    tone = NoorPillTone.Emerald,
                )
                Text(
                    text = slotLabel.uppercase(),
                    color = colors.primaryContainer,
                    style = NoorTheme.typography.tvCountdown,
                    maxLines = 1,
                )
                NoorIslamicOrnamentRule(modifier = Modifier.fillMaxWidth(0.68f))

                Surface(
                    shape = NoorTheme.shapes.lg,
                    color = colors.surface,
                    border = BorderStroke(1.2.dp, colors.outlineSubtle),
                ) {
                    Row(
                        modifier = Modifier.padding(NoorTheme.spacing.lg),
                        horizontalArrangement = Arrangement.spacedBy(14.dp),
                        verticalAlignment = Alignment.Top,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(38.dp)
                                .clip(NoorTheme.shapes.md)
                                .background(colors.secondaryContainer),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.FormatQuote,
                                contentDescription = null,
                                tint = colors.primary,
                                modifier = Modifier.size(22.dp),
                            )
                        }
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = "\"$calloutText\"",
                                style = NoorTheme.typography.tvBody.copy(fontStyle = FontStyle.Italic),
                                color = colors.onSurface,
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (calloutSource.isNotBlank()) {
                                Spacer(modifier = Modifier.height(8.dp))
                                Text(
                                    text = calloutSource,
                                    style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                                    color = colors.primary,
                                )
                            }
                        }
                    }
                }
            }

            BoxWithConstraints(
                modifier = Modifier
                    .weight(0.92f)
                    .fillMaxHeight(),
                contentAlignment = Alignment.Center,
            ) {
                val adaptiveDiameter = (maxHeight - 40.dp).coerceIn(180.dp, 260.dp)
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    NoorCountdownRing(
                        progress = progress,
                        timeText = SignageFormatters.formatCountdownMs(remainingSec),
                        subtitle = "WAKTU MUNDUR",
                        ringDiameter = adaptiveDiameter,
                    )
                    NoorStatusPill(
                        text = bottomReminderText,
                        tone = NoorPillTone.Sage,
                    )
                }
            }
        }

        CompactBottomPrayerStrip(
            schedule = schedule,
            activeSlot = activeSlot,
            isFriday = nowWib.dayOfWeek == DayOfWeek.FRIDAY,
        )
    }
}

@Composable
fun AdhanPhaseScreen(
    header: SignageHeaderInfo,
    adhanState: ScreenState.Adhan,
    nowWib: ZonedDateTime,
    schedule: DailyPrayerSchedule,
    hijriOffsetDays: Int,
    advanceHijriAtMagrib: Boolean,
    imageLoader: ImageLoader,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val slots = listOf(
        PrayerSlot.SUBUH to schedule.subuh,
        PrayerSlot.ZUHUR to schedule.zuhur,
        PrayerSlot.ASAR to schedule.asar,
        PrayerSlot.MAGRIB to schedule.magrib,
        PrayerSlot.ISYA to schedule.isya,
    )
    val isFriday = nowWib.dayOfWeek == DayOfWeek.FRIDAY

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.neutral)
            .padding(horizontal = 18.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        SignageTopHeaderBar(
            header = header,
            nowWib = nowWib,
            hijriOffsetDays = hijriOffsetDays,
            advanceHijriAtMagrib = advanceHijriAtMagrib,
            magribTime = schedule.magrib,
            imageLoader = imageLoader,
            showInlineClock = true,
        )

        Column(
            modifier = Modifier.weight(1f),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(0.56f),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(18.dp),
            ) {
                NoorIslamicOrnamentRule(modifier = Modifier.weight(1f))
                NoorOfficerMedallion(
                    drawableRes = DesignR.drawable.icon_muadzin_jumat_m3,
                    contentDescription = "Ikon Adzan",
                    size = 82.dp,
                    borderColor = colors.tertiary,
                    borderWidth = 3.dp,
                )
                NoorIslamicOrnamentRule(modifier = Modifier.weight(1f))
            }

            Spacer(modifier = Modifier.height(8.dp))
            NoorStatusPill(
                text = "WAKTU ADZAN TELAH MASUK",
                tone = NoorPillTone.Emerald,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = adhanState.slotLabel.uppercase(),
                style = NoorTheme.typography.tvCountdown,
                color = colors.primaryContainer,
                maxLines = 1,
            )
            Spacer(modifier = Modifier.height(8.dp))

            Surface(
                modifier = Modifier.fillMaxWidth(0.80f),
                shape = NoorTheme.shapes.lg,
                color = colors.surface,
                border = BorderStroke(1.2.dp, colors.outlineSubtle),
            ) {
                Column(
                    modifier = Modifier.padding(horizontal = NoorTheme.spacing.lg, vertical = NoorTheme.spacing.md),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = "PANGGILAN MENUJU KEMENANGAN",
                        style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                        color = colors.primary,
                    )
                    Text(
                        text = "Dengarkanlah adzan dengan khusyuk, jawablah seruan muadzin, dan bersiap untuk sholat berjamaah.",
                        style = NoorTheme.typography.tvBody,
                        color = colors.onSurface,
                        textAlign = TextAlign.Center,
                    )
                }
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.sm),
        ) {
            slots.forEach { (slot, time) ->
                val isActive = slot == adhanState.slot
                val label = if (isFriday && slot == PrayerSlot.ZUHUR) "JUMAT" else slot.displayName.uppercase()
                val cardShape = if (isActive) NoorTheme.shapes.xl else NoorTheme.shapes.lg
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 74.dp),
                    shape = cardShape,
                    color = if (isActive) colors.primaryContainer else colors.surface,
                    border = if (isActive) BorderStroke(2.5.dp, colors.tertiary) else BorderStroke(1.dp, colors.outlineSubtle),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .heightIn(min = 74.dp)
                            .clip(cardShape),
                    ) {
                        Column(
                            modifier = Modifier
                                .align(Alignment.Center)
                                .fillMaxWidth()
                                .padding(vertical = 5.dp, horizontal = 8.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                        ) {
                            if (isActive) {
                                NoorStatusPill(text = "ADZAN SEKARANG", tone = NoorPillTone.Gold)
                            }
                            Text(
                                text = label,
                                color = if (isActive) colors.tertiary else colors.onSurfaceVariant,
                                style = NoorTheme.typography.tvPrayerName,
                                maxLines = 1,
                            )
                            Text(
                                text = SignageFormatters.formatTimeHm(time),
                                color = if (isActive) colors.onPrimaryContainer else colors.onSurface,
                                style = NoorTheme.typography.tvPrayerTime,
                                maxLines = 1,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun PrayerKhusyukPhaseScreen(
    mosqueName: String,
    slotLabel: String,
    nowWib: ZonedDateTime,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.nightCanvas)
            .padding(NoorTheme.spacing.tvSafeMargin),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            NoorMosqueDomeMark(
                size = 56.dp,
                tint = colors.nightDim.copy(alpha = 0.32f),
            )
            NoorStatusPill(
                text = mosqueName.ifBlank { "Masjid" }.uppercase(),
                tone = NoorPillTone.Obsidian,
            )
            Text(
                text = "%02d:%02d WIB".format(nowWib.hour, nowWib.minute),
                style = NoorTheme.typography.tvDisplay.copy(fontFeatureSettings = "tnum"),
                color = colors.nightDim,
            )
            NoorIslamicOrnamentRule(
                modifier = Modifier.fillMaxWidth(0.32f),
                lineColor = colors.nightDim.copy(alpha = 0.28f),
                diamondColor = colors.nightDim.copy(alpha = 0.50f),
            )
            Text(
                text = "Sholat Berjamaah $slotLabel Sedang Berlangsung",
                style = NoorTheme.typography.tvHeroTitle,
                color = colors.onNightCanvas.copy(alpha = 0.84f),
                textAlign = TextAlign.Center,
            )
            Text(
                text = "Luruskan dan rapatkan shaf. Mohon tenang serta nonaktifkan dering ponsel.",
                style = NoorTheme.typography.tvBody,
                color = colors.nightDim,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
fun KhutbahQuietPhaseScreen(
    mosqueName: String,
    nowWib: ZonedDateTime,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.nightCanvas)
            .padding(NoorTheme.spacing.tvSafeMargin),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            NoorMosqueDomeMark(
                size = 56.dp,
                tint = colors.nightDim.copy(alpha = 0.32f),
            )
            NoorStatusPill(
                text = mosqueName.ifBlank { "Masjid" }.uppercase(),
                tone = NoorPillTone.Obsidian,
            )
            Text(
                text = "%02d:%02d WIB".format(nowWib.hour, nowWib.minute),
                style = NoorTheme.typography.tvDisplay.copy(fontFeatureSettings = "tnum"),
                color = colors.nightDim,
            )
            NoorIslamicOrnamentRule(
                modifier = Modifier.fillMaxWidth(0.32f),
                lineColor = colors.nightDim.copy(alpha = 0.28f),
                diamondColor = colors.nightDim.copy(alpha = 0.50f),
            )
            Text(
                text = "Khutbah Jumat Sedang Berlangsung",
                style = NoorTheme.typography.tvHeroTitle,
                color = colors.onNightCanvas.copy(alpha = 0.85f),
                textAlign = TextAlign.Center,
            )
            Text(
                text = "Dengarkan khutbah dengan khusyuk. Harap tenang dan tidak berbicara.",
                style = NoorTheme.typography.tvBody,
                color = colors.nightDim,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun CompactBottomPrayerStrip(
    schedule: DailyPrayerSchedule,
    activeSlot: PrayerSlot,
    isFriday: Boolean,
) {
    val colors = NoorTheme.colors
    val slots = listOf(
        PrayerSlot.SUBUH to schedule.subuh,
        PrayerSlot.ZUHUR to schedule.zuhur,
        PrayerSlot.ASAR to schedule.asar,
        PrayerSlot.MAGRIB to schedule.magrib,
        PrayerSlot.ISYA to schedule.isya,
    )

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.sm),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        slots.forEach { (slot, time) ->
            val isActive = slot == activeSlot
            val label = if (isFriday && slot == PrayerSlot.ZUHUR) "JUMAT" else slot.displayName.uppercase()
            val cardShape = if (isActive) NoorTheme.shapes.xl else NoorTheme.shapes.lg
            Surface(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 66.dp),
                shape = cardShape,
                color = if (isActive) colors.primaryContainer else colors.surface,
                border = if (isActive) BorderStroke(2.5.dp, colors.tertiary) else BorderStroke(1.dp, colors.outlineSubtle),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 66.dp)
                        .clip(cardShape),
                ) {
                    Column(
                        modifier = Modifier
                            .align(Alignment.Center)
                            .fillMaxWidth()
                            .padding(horizontal = 8.dp, vertical = 5.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        Text(
                            text = label,
                            style = NoorTheme.typography.tvPrayerName,
                            color = if (isActive) colors.tertiary else colors.onSurfaceVariant,
                            maxLines = 1,
                        )
                        Text(
                            text = SignageFormatters.formatTimeHm(time),
                            style = NoorTheme.typography.tvPrayerTime,
                            color = if (isActive) colors.onPrimaryContainer else colors.onSurface,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}
