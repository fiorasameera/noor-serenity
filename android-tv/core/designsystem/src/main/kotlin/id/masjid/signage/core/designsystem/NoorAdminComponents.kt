package id.masjid.signage.core.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Remove
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/**
 * Clean grouped settings section card for TV Admin & Setup flows.
 */
@Composable
fun NoorSectionCard(
    title: String,
    modifier: Modifier = Modifier,
    subtitle: String? = null,
    content: @Composable ColumnScope.() -> Unit,
) {
    val colors = NoorTheme.colors
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.lg,
        color = colors.surfaceContainer,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(NoorTheme.spacing.md),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text(
                    text = title,
                    style = NoorTheme.typography.portalH2,
                    color = colors.primaryContainer,
                )
                if (!subtitle.isNullOrBlank()) {
                    Text(
                        text = subtitle,
                        style = NoorTheme.typography.portalBody,
                        color = colors.onSurfaceVariant,
                    )
                }
            }
            HorizontalDivider(color = colors.outlineSubtle)
            content()
        }
    }
}

/**
 * Unified D-Pad numeric stepper row with a recessed tabular readout pill between minus and plus.
 */
@Composable
fun NoorStepperRow(
    label: String,
    valueText: String,
    onMinus: () -> Unit,
    onPlus: () -> Unit,
    modifier: Modifier = Modifier,
    helperText: String? = null,
) {
    val colors = NoorTheme.colors
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.md,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.SemiBold),
                    color = colors.onSurface,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                if (!helperText.isNullOrBlank()) {
                    Text(
                        text = helperText,
                        style = NoorTheme.typography.portalLabel,
                        color = colors.onSurfaceVariant,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NoorButton(
                    text = "",
                    onClick = onMinus,
                    variant = NoorButtonVariant.Secondary,
                    leadingIcon = Icons.Rounded.Remove,
                )
                Box(
                    modifier = Modifier
                        .widthIn(min = 96.dp)
                        .clip(NoorTheme.shapes.sm)
                        .background(colors.surfaceWarm)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = valueText,
                        style = NoorTheme.typography.portalMono,
                        color = colors.primaryContainer,
                        textAlign = TextAlign.Center,
                        maxLines = 1,
                    )
                }
                NoorButton(
                    text = "",
                    onClick = onPlus,
                    variant = NoorButtonVariant.Secondary,
                    leadingIcon = Icons.Rounded.Add,
                )
            }
        }
    }
}

/**
 * Unified D-Pad toggle row with explicit active/inactive state badge and clear action button.
 */
@Composable
fun NoorToggleRow(
    label: String,
    checked: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    description: String? = null,
    checkedText: String = "AKTIF",
    uncheckedText: String = "NONAKTIF",
) {
    val colors = NoorTheme.colors
    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.md,
        color = colors.surface,
        border = BorderStroke(1.dp, if (checked) colors.primary.copy(alpha = 0.35f) else colors.outlineSubtle),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(end = 12.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Text(
                    text = label,
                    style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.SemiBold),
                    color = colors.onSurface,
                )
                if (!description.isNullOrBlank()) {
                    Text(
                        text = description,
                        style = NoorTheme.typography.portalLabel,
                        color = colors.onSurfaceVariant,
                    )
                }
            }
            NoorButton(
                text = if (checked) checkedText else uncheckedText,
                onClick = onToggle,
                variant = if (checked) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
            )
        }
    }
}

/**
 * Compact status/telemetry tile for Sync, Local Media, and Diagnostics modules.
 */
@Composable
fun NoorKpiTile(
    label: String,
    value: String,
    modifier: Modifier = Modifier,
    tone: NoorPillTone = NoorPillTone.Sage,
) {
    val colors = NoorTheme.colors
    val (bg, valueFg, border) = when (tone) {
        NoorPillTone.Emerald -> Triple(colors.secondaryContainer, colors.onSecondaryContainer, colors.primary.copy(alpha = 0.25f))
        NoorPillTone.Gold -> Triple(colors.brassSoft, colors.onTertiaryContainer, colors.tertiary.copy(alpha = 0.45f))
        NoorPillTone.Error -> Triple(colors.errorContainer, colors.onErrorContainer, colors.error.copy(alpha = 0.3f))
        NoorPillTone.Obsidian -> Triple(colors.primaryContainer, colors.onPrimaryContainer, colors.emeraldBorder)
        NoorPillTone.Sage -> Triple(colors.surface, colors.onSurface, colors.outlineSubtle)
    }

    Surface(
        modifier = modifier,
        shape = NoorTheme.shapes.md,
        color = bg,
        border = BorderStroke(1.dp, border),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = label.uppercase(),
                style = NoorTheme.typography.portalLabel,
                color = if (tone == NoorPillTone.Obsidian) colors.tertiary else colors.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Text(
                text = value,
                style = NoorTheme.typography.portalMono,
                color = valueFg,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
