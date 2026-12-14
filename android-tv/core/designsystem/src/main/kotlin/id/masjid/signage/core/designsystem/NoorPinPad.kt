package id.masjid.signage.core.designsystem

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp

/**
 * Shared 3x4 D-Pad numeric PIN pad focusing center digit "5" initially to satisfy PRD 6.5
 * and eliminate code duplication between initial Setup PIN creation and Admin verification.
 */
@Composable
fun NoorDpadPinPad(
    enteredDigits: String,
    maxLength: Int = 6,
    enabled: Boolean = true,
    onDigitClick: (Char) -> Unit,
    onBackspaceClick: () -> Unit,
    onCancelClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val focusFiveRequester = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        runCatching { focusFiveRequester.requestFocus() }
    }

    val rows = remember {
        listOf(
            listOf("1", "2", "3"),
            listOf("4", "5", "6"),
            listOf("7", "8", "9"),
            listOf("HAPUS", "0", "BATAL"),
        )
    }

    Column(
        modifier = modifier,
        horizontalAlignment = Alignment.CenterHorizontally,
    ) {
        // Framed 6-slot PIN indicator cells with active next-slot highlight.
        Row(
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            repeat(maxLength) { index ->
                val filled = index < enteredDigits.length
                val isCurrent = index == enteredDigits.length && enabled
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(NoorTheme.shapes.md)
                        .background(
                            when {
                                filled -> colors.primaryContainer
                                isCurrent -> colors.surface
                                else -> colors.surfaceContainer
                            },
                        )
                        .border(
                            width = if (isCurrent || filled) 2.dp else 1.dp,
                            color = when {
                                filled -> colors.tertiary
                                isCurrent -> colors.primary
                                else -> colors.outlineSubtle
                            },
                            shape = NoorTheme.shapes.md,
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    if (filled) {
                        Box(
                            modifier = Modifier
                                .size(11.dp)
                                .clip(CircleShape)
                                .background(colors.tertiary),
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            rows.forEach { rowKeys ->
                Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    rowKeys.forEach { key ->
                        val keyModifier = if (key == "5") {
                            Modifier
                                .width(108.dp)
                                .focusRequester(focusFiveRequester)
                        } else {
                            Modifier.width(108.dp)
                        }
                        val bgColor = when (key) {
                            "BATAL" -> colors.errorContainer
                            "HAPUS" -> colors.secondaryContainer
                            else -> colors.surface
                        }
                        val fgColor = when (key) {
                            "BATAL" -> colors.onErrorContainer
                            "HAPUS" -> colors.onSecondaryContainer
                            else -> colors.onSurface
                        }

                        NoorFocusableCard(
                            modifier = keyModifier,
                            onClick = if (enabled) {
                                {
                                    when (key) {
                                        "HAPUS" -> onBackspaceClick()
                                        "BATAL" -> onCancelClick()
                                        else -> if (enteredDigits.length < maxLength) onDigitClick(key[0])
                                    }
                                }
                            } else null,
                            containerColor = bgColor,
                            contentColor = fgColor,
                            shape = NoorTheme.shapes.md,
                        ) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(44.dp)
                                    .padding(horizontal = 8.dp),
                                contentAlignment = Alignment.Center,
                            ) {
                                if (key == "HAPUS" || key == "BATAL") {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                                    ) {
                                        Icon(
                                            imageVector = if (key == "HAPUS") {
                                                Icons.AutoMirrored.Rounded.Backspace
                                            } else {
                                                Icons.Rounded.Close
                                            },
                                            contentDescription = null,
                                            modifier = Modifier.size(16.dp),
                                        )
                                        Text(
                                            text = key,
                                            style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                                            maxLines = 1,
                                        )
                                    }
                                } else {
                                    Text(
                                        text = key,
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
    }
}
