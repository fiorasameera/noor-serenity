package id.masjid.signage.feature.setup

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import id.masjid.signage.core.designsystem.NoorButton
import id.masjid.signage.core.designsystem.NoorButtonVariant
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorTheme
import java.time.ZonedDateTime

/**
 * Full D-Pad modal allowing a technician or marbot to set local WIB date and time when
 * the Android TV RTC reset to 1970 and no internet/NTP is available (K-07).
 */
@Composable
fun EmergencyClockModal(
    initialWib: ZonedDateTime,
    mandatory: Boolean,
    onSaveWibDateTime: (ZonedDateTime) -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    var draft by remember(initialWib) { mutableStateOf(EmergencyClockDraft.fromWib(initialWib)) }
    val valid = draft.isValidMinEpoch()
    val firstFocus = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        runCatching { firstFocus.requestFocus() }
    }

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.nightCanvas.copy(alpha = 0.88f))
            .padding(NoorTheme.spacing.tvSafeMargin),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier.width(820.dp),
            shape = NoorTheme.shapes.xl,
            color = colors.neutral,
            border = BorderStroke(1.5.dp, colors.brassHairline),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                // Deep Emerald architectural header band.
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(colors.primaryContainer)
                        .padding(horizontal = NoorTheme.spacing.lg, vertical = 14.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Schedule,
                            contentDescription = null,
                            tint = colors.tertiary,
                            modifier = Modifier.size(22.dp),
                        )
                        Text(
                            text = "Atur Jam & Tanggal Darurat (WIB)",
                            style = NoorTheme.typography.tvHeroTitle,
                            color = colors.onPrimaryContainer,
                        )
                    }
                    NoorStatusPill(
                        text = if (mandatory) "JAM SISTEM RESET / OFFLINE" else "PENYESUAIAN MANUAL",
                        tone = if (mandatory) NoorPillTone.Error else NoorPillTone.Gold,
                    )
                }

                Column(
                    modifier = Modifier.padding(NoorTheme.spacing.xl),
                    verticalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
                ) {
                    Text(
                        text = "Gunakan tombol panah remote TV (+ dan -) untuk menyesuaikan tanggal dan jam WIB. " +
                            "Perubahan otomatis mengkalibrasi ulang jadwal sholat.",
                        style = NoorTheme.typography.portalBody,
                        color = colors.onSurfaceVariant,
                    )

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                    ) {
                        ClockStepperColumn(
                            label = "TANGGAL",
                            valueText = "%02d".format(draft.day),
                            onIncrement = { draft = draft.adjustDay(1) },
                            onDecrement = { draft = draft.adjustDay(-1) },
                            modifier = Modifier
                                .weight(1f)
                                .focusRequester(firstFocus),
                        )
                        ClockStepperColumn(
                            label = "BULAN",
                            valueText = "%02d".format(draft.month),
                            onIncrement = { draft = draft.adjustMonth(1) },
                            onDecrement = { draft = draft.adjustMonth(-1) },
                            modifier = Modifier.weight(1f),
                        )
                        ClockStepperColumn(
                            label = "TAHUN",
                            valueText = draft.year.toString(),
                            onIncrement = { draft = draft.adjustYear(1) },
                            onDecrement = { draft = draft.adjustYear(-1) },
                            modifier = Modifier.weight(1.2f),
                        )
                        ClockStepperColumn(
                            label = "JAM",
                            valueText = "%02d".format(draft.hour),
                            onIncrement = { draft = draft.adjustHour(1) },
                            onDecrement = { draft = draft.adjustHour(-1) },
                            modifier = Modifier.weight(1f),
                        )
                        ClockStepperColumn(
                            label = "MENIT",
                            valueText = "%02d".format(draft.minute),
                            onIncrement = { draft = draft.adjustMinute(1) },
                            onDecrement = { draft = draft.adjustMinute(-1) },
                            modifier = Modifier.weight(1f),
                        )
                    }

                    if (!valid) {
                        NoorStatusPill(
                            text = "Tanggal minimum valid adalah 16 November 2026 agar jadwal sholat akurat.",
                            tone = NoorPillTone.Error,
                        )
                    }

                    Spacer(modifier = Modifier.height(NoorTheme.spacing.xs))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.End,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (!mandatory) {
                            NoorButton(
                                text = "Batal",
                                onClick = onDismiss,
                                variant = NoorButtonVariant.Secondary,
                            )
                            Spacer(modifier = Modifier.width(NoorTheme.spacing.md))
                        }
                        NoorButton(
                            text = "Simpan Jam Darurat",
                            onClick = { onSaveWibDateTime(draft.toZonedDateTimeWib()) },
                            variant = NoorButtonVariant.Primary,
                            enabled = valid,
                            leadingIcon = Icons.Rounded.Check,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun ClockStepperColumn(
    label: String,
    valueText: String,
    onIncrement: () -> Unit,
    onDecrement: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    Surface(
        modifier = modifier,
        shape = NoorTheme.shapes.lg,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Column(
            modifier = Modifier.padding(NoorTheme.spacing.sm),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = label,
                style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                color = colors.primary,
            )
            NoorButton(
                text = "",
                onClick = onIncrement,
                variant = NoorButtonVariant.Secondary,
                leadingIcon = Icons.Rounded.Add,
                modifier = Modifier.fillMaxWidth(),
            )
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = NoorTheme.shapes.md,
                color = colors.surfaceWarm,
            ) {
                Box(
                    modifier = Modifier.padding(vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = valueText,
                        style = NoorTheme.typography.tvDisplay.copy(
                            fontWeight = FontWeight.Bold,
                            fontFeatureSettings = "tnum",
                        ),
                        color = colors.primaryContainer,
                    )
                }
            }
            NoorButton(
                text = "",
                onClick = onDecrement,
                variant = NoorButtonVariant.Secondary,
                leadingIcon = Icons.Rounded.Remove,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
