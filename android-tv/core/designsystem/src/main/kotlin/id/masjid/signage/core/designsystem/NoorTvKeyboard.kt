package id.masjid.signage.core.designsystem

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.SpaceBar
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
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/**
 * Focusable D-Pad text display button opening the built-in TV on-screen keyboard so admins
 * can edit strings cleanly using only a standard 5-button TV remote without soft IME quirks.
 */
@Composable
fun NoorDpadTextFieldButton(
    label: String,
    value: String,
    placeholder: String = "Tekan OK untuk mengetik...",
    onEditClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    NoorFocusableCard(
        modifier = modifier.fillMaxWidth(),
        onClick = onEditClick,
        containerColor = colors.surface,
        shape = NoorTheme.shapes.md,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 14.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = label,
                    style = NoorTheme.typography.portalLabel,
                    color = colors.primary,
                )
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = value.ifBlank { placeholder },
                    style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.Medium),
                    color = if (value.isBlank()) colors.outline else colors.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(modifier = Modifier.width(12.dp))
            Row(
                modifier = Modifier
                    .background(colors.secondaryContainer, shape = NoorTheme.shapes.sm)
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Icon(
                    imageVector = Icons.Rounded.Edit,
                    contentDescription = null,
                    tint = colors.onSecondaryContainer,
                    modifier = Modifier.size(14.dp),
                )
                Text(
                    text = "UBAH (OK)",
                    style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                    color = colors.onSecondaryContainer,
                )
            }
        }
    }
}

/**
 * Pure D-Pad on-screen virtual keyboard with uppercase/lowercase toggle, numbers, punctuation,
 * space, backspace, clear, and save controls.
 */
@Composable
fun NoorDpadKeyboardDialog(
    title: String,
    initialValue: String,
    maxLength: Int = 200,
    onSave: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    val colors = NoorTheme.colors
    var text by remember(initialValue) { mutableStateOf(initialValue.take(maxLength)) }
    var uppercase by remember { mutableStateOf(true) }
    val firstKeyFocus = remember { FocusRequester() }

    LaunchedEffect(Unit) {
        runCatching { firstKeyFocus.requestFocus() }
    }

    val digitRow = listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0")
    val row1 = listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")
    val row2 = listOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "-")
    val row3 = listOf("z", "x", "c", "v", "b", "n", "m", ".", ",", "/")
    val row4 = listOf(":", "&", "'", "(", ")", "+", "!", "@")

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(colors.nightCanvas.copy(alpha = 0.88f))
            .padding(NoorTheme.spacing.tvSafeMargin),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier.width(860.dp),
            shape = NoorTheme.shapes.xl,
            color = colors.neutral,
            border = BorderStroke(1.5.dp, colors.brassHairline),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                // Deep Emerald architectural dialog header.
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(colors.primaryContainer)
                        .padding(horizontal = NoorTheme.spacing.lg, vertical = 10.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Keyboard,
                            contentDescription = null,
                            tint = colors.tertiary,
                            modifier = Modifier.size(20.dp),
                        )
                        Text(
                            text = title,
                            style = NoorTheme.typography.portalH2,
                            color = colors.onPrimaryContainer,
                        )
                    }
                    NoorStatusPill(text = "${text.length} / $maxLength", tone = NoorPillTone.Gold)
                }

                Column(
                    modifier = Modifier.padding(horizontal = NoorTheme.spacing.md, vertical = 10.dp),
                    verticalArrangement = Arrangement.spacedBy(5.dp),
                ) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = NoorTheme.shapes.md,
                        color = colors.surface,
                        border = BorderStroke(1.5.dp, colors.primary),
                    ) {
                        Text(
                            text = if (text.isEmpty()) "|" else "$text|",
                            style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.Medium),
                            color = colors.primaryContainer,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                        )
                    }

                    KeyboardCharRow(
                        keys = digitRow,
                        firstKeyFocus = firstKeyFocus,
                        onKey = { ch -> if (text.length < maxLength) text += ch },
                    )
                    KeyboardCharRow(
                        keys = row1.map { if (uppercase) it.uppercase() else it },
                        onKey = { ch -> if (text.length < maxLength) text += ch },
                    )
                    KeyboardCharRow(
                        keys = row2.map { if (uppercase) it.uppercase() else it },
                        onKey = { ch -> if (text.length < maxLength) text += ch },
                    )
                    KeyboardCharRow(
                        keys = row3.map { if (uppercase) it.uppercase() else it },
                        onKey = { ch -> if (text.length < maxLength) text += ch },
                    )
                    KeyboardCharRow(
                        keys = row4,
                        onKey = { ch -> if (text.length < maxLength) text += ch },
                    )

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 2.dp),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        NoorButton(
                            text = if (uppercase) "abc" else "ABC",
                            onClick = { uppercase = !uppercase },
                            variant = NoorButtonVariant.Secondary,
                        )
                        NoorButton(
                            text = "SPASI",
                            onClick = { if (text.length < maxLength) text += " " },
                            variant = NoorButtonVariant.Secondary,
                            leadingIcon = Icons.Rounded.SpaceBar,
                            modifier = Modifier.weight(1f),
                        )
                        NoorButton(
                            text = "HAPUS",
                            onClick = { if (text.isNotEmpty()) text = text.dropLast(1) },
                            variant = NoorButtonVariant.Secondary,
                            leadingIcon = Icons.AutoMirrored.Rounded.Backspace,
                        )
                        NoorButton(
                            text = "BERSIHKAN",
                            onClick = { text = "" },
                            variant = NoorButtonVariant.Danger,
                            leadingIcon = Icons.Rounded.DeleteSweep,
                        )
                    }

                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(top = 4.dp),
                        horizontalArrangement = Arrangement.End,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        NoorButton(
                            text = "Batal",
                            onClick = onDismiss,
                            variant = NoorButtonVariant.Secondary,
                        )
                        Spacer(modifier = Modifier.width(10.dp))
                        NoorButton(
                            text = "Simpan Teks",
                            onClick = { onSave(text.trim()) },
                            variant = NoorButtonVariant.Primary,
                            leadingIcon = Icons.Rounded.Check,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun KeyboardCharRow(
    keys: List<String>,
    onKey: (String) -> Unit,
    firstKeyFocus: FocusRequester? = null,
) {
    val colors = NoorTheme.colors
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        keys.forEachIndexed { idx, ch ->
            val keyMod = if (idx == 0 && firstKeyFocus != null) {
                Modifier
                    .weight(1f)
                    .focusRequester(firstKeyFocus)
            } else {
                Modifier.weight(1f)
            }
            NoorFocusableCard(
                modifier = keyMod,
                onClick = { onKey(ch) },
                containerColor = colors.surface,
                shape = NoorTheme.shapes.sm,
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(32.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = ch,
                        style = NoorTheme.typography.portalMono,
                        color = colors.onSurface,
                    )
                }
            }
        }
    }
}
