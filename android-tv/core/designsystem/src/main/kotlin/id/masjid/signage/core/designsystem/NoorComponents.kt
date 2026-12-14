package id.masjid.signage.core.designsystem

import androidx.annotation.DrawableRes
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

enum class NoorPillTone {
    Emerald,
    Gold,
    Sage,
    Error,
    Obsidian,
}

@Composable
fun NoorStatusPill(
    text: String,
    modifier: Modifier = Modifier,
    tone: NoorPillTone = NoorPillTone.Emerald,
) {
    val colors = NoorTheme.colors
    val (bg, fg, border) = when (tone) {
        NoorPillTone.Emerald -> Triple(colors.primaryContainer, colors.onPrimaryContainer, colors.emeraldBorder)
        NoorPillTone.Gold -> Triple(colors.tertiary, colors.onTertiary, colors.tertiary)
        NoorPillTone.Sage -> Triple(colors.secondaryContainer, colors.onSecondaryContainer, colors.primary.copy(alpha = 0.22f))
        NoorPillTone.Error -> Triple(colors.errorContainer, colors.onErrorContainer, colors.error.copy(alpha = 0.28f))
        NoorPillTone.Obsidian -> Triple(colors.nightCanvas, colors.onNightCanvas, colors.nightDim.copy(alpha = 0.28f))
    }

    Box(
        modifier = modifier
            .clip(NoorTheme.shapes.sm)
            .background(bg)
            .border(width = 1.dp, color = border, shape = NoorTheme.shapes.sm)
            .padding(horizontal = 10.dp, vertical = 4.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = text,
            color = fg,
            style = NoorTheme.typography.tvLabel,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

enum class NoorButtonVariant {
    Primary,
    Secondary,
    Danger,
}

/**
 * TV D-Pad and touch friendly button enforcing a minimum 48.dp height, subtle focus lift,
 * and unmistakable Warm Brass Gold focus outline when navigated via remote control.
 */
@Composable
fun NoorButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    variant: NoorButtonVariant = NoorButtonVariant.Primary,
    enabled: Boolean = true,
    leadingIcon: ImageVector? = null,
) {
    val colors = NoorTheme.colors
    var isFocused by remember { mutableStateOf(false) }
    val interactionSource = remember { MutableInteractionSource() }

    val baseBg = when (variant) {
        NoorButtonVariant.Primary -> colors.primary
        NoorButtonVariant.Secondary -> colors.secondaryContainer
        NoorButtonVariant.Danger -> colors.error
    }
    val focusedBg = when (variant) {
        NoorButtonVariant.Primary -> colors.primaryHover
        NoorButtonVariant.Secondary -> colors.surfaceWarm
        NoorButtonVariant.Danger -> colors.error
    }
    val fg = when (variant) {
        NoorButtonVariant.Primary -> colors.onPrimary
        NoorButtonVariant.Secondary -> colors.onSecondaryContainer
        NoorButtonVariant.Danger -> colors.onError
    }
    val restingBorder = when (variant) {
        NoorButtonVariant.Primary -> colors.emeraldBorder
        NoorButtonVariant.Secondary -> colors.primary.copy(alpha = 0.22f)
        NoorButtonVariant.Danger -> colors.error
    }
    val borderColor by animateColorAsState(
        targetValue = if (isFocused) colors.tertiary else restingBorder,
        animationSpec = tween(durationMillis = 150),
        label = "buttonFocusBorder",
    )

    Surface(
        modifier = modifier
            .heightIn(min = 48.dp)
            .clip(NoorTheme.shapes.md)
            .onFocusChanged { isFocused = it.isFocused || it.hasFocus }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                enabled = enabled,
                role = Role.Button,
                onClick = onClick,
            ),
        shape = NoorTheme.shapes.md,
        color = if (enabled) {
            if (isFocused) focusedBg else baseBg
        } else {
            colors.surfaceContainerHigh
        },
        contentColor = if (enabled) fg else colors.outline,
        border = BorderStroke(if (isFocused) 3.dp else 1.dp, borderColor),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = NoorTheme.spacing.lg, vertical = NoorTheme.spacing.sm),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
        ) {
            if (leadingIcon != null) {
                Icon(
                    imageVector = leadingIcon,
                    contentDescription = if (text.isEmpty()) "Tombol" else null,
                    modifier = Modifier.size(18.dp),
                )
                if (text.isNotEmpty()) {
                    Spacer(modifier = Modifier.width(8.dp))
                }
            }
            if (text.isNotEmpty()) {
                Text(
                    text = text,
                    style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

/**
 * Interactive card surface with tonal outline at rest and unmistakable Warm Brass Gold border
 * under Android TV D-Pad focus without unclipped rectangular focus indications.
 */
@Composable
fun NoorFocusableCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    shape: Shape = NoorTheme.shapes.lg,
    containerColor: Color = NoorTheme.colors.surface,
    contentColor: Color = NoorTheme.colors.onSurface,
    focusedBorderColor: Color = NoorTheme.colors.tertiary,
    content: @Composable () -> Unit,
) {
    val colors = NoorTheme.colors
    var isFocused by remember { mutableStateOf(false) }
    val interactionSource = remember { MutableInteractionSource() }
    val borderColor by animateColorAsState(
        targetValue = if (isFocused) focusedBorderColor else colors.outlineSubtle,
        animationSpec = tween(durationMillis = 150),
        label = "noorCardBorderColor",
    )
    val borderWidth = if (isFocused) 3.dp else 1.dp

    val interactionModifier = if (onClick != null) {
        modifier
            .clip(shape)
            .onFocusChanged { isFocused = it.isFocused || it.hasFocus }
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                role = Role.Button,
                onClick = onClick,
            )
    } else {
        modifier
    }

    Surface(
        modifier = interactionModifier,
        shape = shape,
        color = containerColor,
        contentColor = contentColor,
        border = BorderStroke(borderWidth, borderColor),
    ) {
        content()
    }
}

/**
 * Architectural horology Pre-Iqamah / Pre-Adhan countdown dial rendered in a single Canvas draw
 * pass (60 perimeter ticks, outer progress arc, inner brass hairline) for sub-1 GB RAM TVs.
 */
@Composable
fun NoorCountdownRing(
    progress: Float,
    timeText: String,
    subtitle: String,
    modifier: Modifier = Modifier,
    ringDiameter: Dp = 284.dp,
) {
    val colors = NoorTheme.colors
    val clampedProgress = progress.coerceIn(0f, 1f)
    val animatedProgress by animateFloatAsState(
        targetValue = clampedProgress,
        animationSpec = tween(durationMillis = 950, easing = LinearEasing),
        label = "countdownRingSweep",
    )
    val activeArcColor by animateColorAsState(
        targetValue = if (clampedProgress <= 0.20f) colors.tertiary else colors.primary,
        animationSpec = tween(durationMillis = 400),
        label = "countdownRingColor",
    )

    Box(
        modifier = modifier.size(ringDiameter),
        contentAlignment = Alignment.Center,
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val minDim = size.minDimension
            val center = Offset(size.width / 2f, size.height / 2f)
            val tickOuterR = minDim * 0.495f
            val tickMinorInnerR = minDim * 0.472f
            val tickMajorInnerR = minDim * 0.456f

            // 60 radial horology tick marks around the dial perimeter.
            for (i in 0 until 60) {
                val angleRad = ((i * 6f - 90f) * PI / 180.0).toFloat()
                val isMajor = i % 5 == 0
                val innerR = if (isMajor) tickMajorInnerR else tickMinorInnerR
                val tickColor = if (isMajor) colors.tertiary.copy(alpha = 0.72f) else colors.outline.copy(alpha = 0.25f)
                val cosA = cos(angleRad)
                val sinA = sin(angleRad)
                drawLine(
                    color = tickColor,
                    start = Offset(center.x + cosA * innerR, center.y + sinA * innerR),
                    end = Offset(center.x + cosA * tickOuterR, center.y + sinA * tickOuterR),
                    strokeWidth = if (isMajor) 2.2.dp.toPx() else 1.2.dp.toPx(),
                    cap = StrokeCap.Round,
                )
            }

            val ringRadius = minDim * 0.415f
            val strokePx = minDim * 0.056f
            val arcTopLeft = Offset(center.x - ringRadius, center.y - ringRadius)
            val arcSize = Size(ringRadius * 2f, ringRadius * 2f)

            // Recessed dial face & track.
            drawCircle(
                color = colors.surface,
                radius = ringRadius - strokePx * 0.65f,
                center = center,
            )
            drawCircle(
                color = colors.brassHairline,
                radius = ringRadius - strokePx * 0.78f,
                center = center,
                style = Stroke(width = 1.2.dp.toPx()),
            )

            drawArc(
                color = colors.primary.copy(alpha = 0.14f),
                startAngle = -90f,
                sweepAngle = 360f,
                useCenter = false,
                topLeft = arcTopLeft,
                size = arcSize,
                style = Stroke(width = strokePx, cap = StrokeCap.Round),
            )
            if (animatedProgress > 0.005f) {
                drawArc(
                    color = activeArcColor,
                    startAngle = -90f,
                    sweepAngle = 360f * animatedProgress,
                    useCenter = false,
                    topLeft = arcTopLeft,
                    size = arcSize,
                    style = Stroke(width = strokePx, cap = StrokeCap.Round),
                )
            }
        }

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center,
            modifier = Modifier.padding(NoorTheme.spacing.lg),
        ) {
            Text(
                text = timeText,
                color = colors.primaryContainer,
                style = NoorTheme.typography.tvClock.copy(
                    fontSize = NoorTheme.typography.tvClock.fontSize * 1.18f,
                    lineHeight = NoorTheme.typography.tvClock.lineHeight * 1.15f,
                ),
                maxLines = 1,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = subtitle,
                color = colors.primary,
                style = NoorTheme.typography.tvLabel,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/**
 * Lightweight geometric horizontal divider with a centered Warm Brass Gold diamond ornament.
 */
@Composable
fun NoorIslamicOrnamentRule(
    modifier: Modifier = Modifier,
    lineColor: Color = NoorTheme.colors.brassHairline,
    diamondColor: Color = NoorTheme.colors.tertiary,
) {
    Canvas(
        modifier = modifier
            .fillMaxWidth()
            .height(14.dp),
    ) {
        val cy = size.height / 2f
        val cx = size.width / 2f
        val r = 5.dp.toPx()
        val gap = r + 10.dp.toPx()

        if (cx - gap > 0f) {
            drawLine(
                color = lineColor,
                start = Offset(0f, cy),
                end = Offset(cx - gap, cy),
                strokeWidth = 1.2.dp.toPx(),
                cap = StrokeCap.Round,
            )
            drawLine(
                color = lineColor,
                start = Offset(cx + gap, cy),
                end = Offset(size.width, cy),
                strokeWidth = 1.2.dp.toPx(),
                cap = StrokeCap.Round,
            )
        }

        val diamond = Path().apply {
            moveTo(cx, cy - r)
            lineTo(cx + r, cy)
            lineTo(cx, cy + r)
            lineTo(cx - r, cy)
            close()
        }
        drawPath(diamond, color = diamondColor)

        val sideOffset = r + 5.dp.toPx()
        val smallR = 2.dp.toPx()
        drawCircle(color = diamondColor.copy(alpha = 0.7f), radius = smallR, center = Offset(cx - sideOffset, cy))
        drawCircle(color = diamondColor.copy(alpha = 0.7f), radius = smallR, center = Offset(cx + sideOffset, cy))
    }
}

/**
 * Displays the officer circular medallion inside an architectural double ring (outer brass hairline
 * + inner sage circle).
 */
@Composable
fun NoorOfficerMedallion(
    @DrawableRes drawableRes: Int,
    contentDescription: String,
    modifier: Modifier = Modifier,
    size: Dp = 76.dp,
    borderColor: Color = NoorTheme.colors.tertiary,
    borderWidth: Dp = 2.dp,
) {
    val colors = NoorTheme.colors

    Box(
        modifier = modifier
            .size(size)
            .clip(NoorTheme.shapes.full)
            .background(colors.secondaryContainer)
            .border(width = borderWidth, color = borderColor, shape = NoorTheme.shapes.full)
            .padding(3.dp)
            .border(width = 1.dp, color = colors.primary.copy(alpha = 0.25f), shape = NoorTheme.shapes.full),
        contentAlignment = Alignment.Center,
    ) {
        Image(
            painter = painterResource(id = drawableRes),
            contentDescription = contentDescription,
            modifier = Modifier
                .fillMaxSize()
                .clip(NoorTheme.shapes.full),
            contentScale = ContentScale.Crop,
        )
    }
}

/**
 * Clean geometric mosque dome silhouette with finial spire and arched base for header branding.
 */
@Composable
fun NoorMosqueDomeMark(
    modifier: Modifier = Modifier,
    size: Dp = 44.dp,
    tint: Color = NoorTheme.colors.tertiary,
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height

        // Crescent/finial dot and spire.
        drawCircle(
            color = tint,
            radius = w * 0.045f,
            center = Offset(w * 0.5f, h * 0.08f),
        )
        drawLine(
            color = tint,
            start = Offset(w * 0.5f, h * 0.11f),
            end = Offset(w * 0.5f, h * 0.21f),
            strokeWidth = w * 0.055f,
            cap = StrokeCap.Round,
        )

        // Ogee-inspired dome profile.
        val dome = Path().apply {
            moveTo(w * 0.18f, h * 0.62f)
            cubicTo(w * 0.17f, h * 0.36f, w * 0.36f, h * 0.24f, w * 0.50f, h * 0.20f)
            cubicTo(w * 0.64f, h * 0.24f, w * 0.83f, h * 0.36f, w * 0.82f, h * 0.62f)
            close()
        }
        drawPath(dome, color = tint)

        // Architectural base plinth.
        drawRect(
            color = tint.copy(alpha = 0.88f),
            topLeft = Offset(w * 0.13f, h * 0.66f),
            size = Size(w * 0.74f, h * 0.22f),
        )
    }
}

@Composable
fun NoorFinanceSummaryRow(
    label: String,
    formattedAmount: String,
    modifier: Modifier = Modifier,
    highlighted: Boolean = false,
    amountColor: Color? = null,
    verticalPadding: Dp = 10.dp,
) {
    val colors = NoorTheme.colors
    val rowBg = if (highlighted) colors.primaryContainer else colors.surfaceContainer
    val borderColor = if (highlighted) colors.tertiary else colors.outlineSubtle
    val labelFg = if (highlighted) colors.onPrimaryContainer else colors.onSurfaceVariant
    val amountFg = amountColor ?: if (highlighted) colors.tertiary else colors.onSurface

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.md,
        color = rowBg,
        border = BorderStroke(if (highlighted) 1.5.dp else 1.dp, borderColor),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = NoorTheme.spacing.md, vertical = verticalPadding),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = label,
                color = labelFg,
                style = if (highlighted) {
                    NoorTheme.typography.tvBody.copy(fontWeight = FontWeight.Bold)
                } else {
                    NoorTheme.typography.tvBody
                },
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f),
            )
            Spacer(modifier = Modifier.width(NoorTheme.spacing.md))
            Text(
                text = formattedAmount,
                color = amountFg,
                style = NoorTheme.typography.tvPrayerTime,
                maxLines = 1,
            )
        }
    }
}
