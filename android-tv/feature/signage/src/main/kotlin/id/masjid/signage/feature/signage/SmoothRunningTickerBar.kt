package id.masjid.signage.feature.signage

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import id.masjid.signage.core.database.RunningTextEntity
import id.masjid.signage.core.designsystem.NoorTheme
import kotlin.math.max

/**
 * 60 fps canvas running-text band in Deep Mosque Emerald & Warm Brass Gold.
 * Measures text once per list change and updates translation purely inside Canvas draw pass
 * so Compose recomposition stays at zero per animation frame (Plan 4.5).
 */
@Composable
fun SmoothRunningTickerBar(
    runningTexts: List<RunningTextEntity>,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val textMeasurer = rememberTextMeasurer()
    val tickerStyle = NoorTheme.typography.tvBody.copy(
        fontSize = NoorTheme.typography.tvBody.fontSize * 0.85f,
        lineHeight = NoorTheme.typography.tvBody.lineHeight * 0.82f,
        color = colors.onPrimaryContainer,
        fontWeight = FontWeight.Medium,
    )

    val combinedText = remember(runningTexts) {
        val active = runningTexts.filter { it.active && it.text.isNotBlank() }
        if (active.isEmpty()) {
            "Selamat datang  •  Mohon luruskan dan rapatkan shaf sebelum sholat berjamaah dimulai."
        } else {
            active.joinToString(separator = "    •    ") { it.text.trim() } + "    •    "
        }
    }

    val measuredLayout = remember(combinedText, tickerStyle) {
        textMeasurer.measure(text = combinedText, style = tickerStyle, maxLines = 1)
    }

    val scrollOffsetPx = remember { mutableFloatStateOf(0f) }

    LaunchedEffect(measuredLayout) {
        val cycleWidthPx = max(1f, measuredLayout.size.width.toFloat())
        var lastNanos = 0L
        val speedPxPerSec = 78f
        while (true) {
            withFrameNanos { frameTimeNanos ->
                if (lastNanos != 0L) {
                    val dtSec = ((frameTimeNanos - lastNanos) / 1_000_000_000f).coerceIn(0f, 0.05f)
                    val next = scrollOffsetPx.floatValue + speedPxPerSec * dtSec
                    scrollOffsetPx.floatValue = if (next >= cycleWidthPx) next - cycleWidthPx else next
                }
                lastNanos = frameTimeNanos
            }
        }
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.md,
        color = colors.primaryContainer,
        border = BorderStroke(1.dp, colors.emeraldBorder),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = NoorTheme.spacing.sm, vertical = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .clip(NoorTheme.shapes.sm)
                    .background(colors.tertiary)
                    .padding(horizontal = 10.dp, vertical = 2.dp),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "INFO MASJID",
                    color = colors.onTertiary,
                    style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                    maxLines = 1,
                )
            }

            Spacer(modifier = Modifier.width(10.dp))
            Box(
                modifier = Modifier
                    .width(1.5.dp)
                    .height(16.dp)
                    .background(colors.brassHairline),
            )
            Spacer(modifier = Modifier.width(10.dp))

            Canvas(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight()
                    .clipToBounds(),
            ) {
                val cycleWidth = max(1f, measuredLayout.size.width.toFloat())
                val y = (size.height - measuredLayout.size.height) / 2f
                var drawX = -scrollOffsetPx.floatValue
                while (drawX < size.width) {
                    drawText(
                        textLayoutResult = measuredLayout,
                        topLeft = Offset(drawX, y),
                    )
                    drawX += cycleWidth
                }

                val fadeWidth = 24.dp.toPx().coerceAtMost(size.width * 0.15f)
                if (fadeWidth > 1f) {
                    drawRect(
                        brush = Brush.horizontalGradient(
                            colors = listOf(colors.primaryContainer, Color.Transparent),
                            startX = 0f,
                            endX = fadeWidth,
                        ),
                        topLeft = Offset.Zero,
                        size = Size(fadeWidth, size.height),
                    )
                    drawRect(
                        brush = Brush.horizontalGradient(
                            colors = listOf(Color.Transparent, colors.primaryContainer),
                            startX = size.width - fadeWidth,
                            endX = size.width,
                        ),
                        topLeft = Offset(size.width - fadeWidth, 0f),
                        size = Size(fadeWidth, size.height),
                    )
                }
            }
        }
    }
}
