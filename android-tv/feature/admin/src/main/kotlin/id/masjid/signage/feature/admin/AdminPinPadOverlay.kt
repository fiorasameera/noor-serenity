package id.masjid.signage.feature.admin

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import id.masjid.signage.core.designsystem.NoorButton
import id.masjid.signage.core.designsystem.NoorButtonVariant
import id.masjid.signage.core.designsystem.NoorDpadPinPad
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorTheme
import kotlinx.coroutines.delay

@Composable
fun AdminPinPadOverlay(
    isVerifying: Boolean,
    errorMessage: String?,
    lockoutRemainingSec: Long,
    onSubmitPin: (String) -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    var digits by remember { mutableStateOf("") }
    var countdownSec by remember(lockoutRemainingSec) { mutableLongStateOf(lockoutRemainingSec) }

    LaunchedEffect(lockoutRemainingSec) {
        countdownSec = lockoutRemainingSec
        while (countdownSec > 0L) {
            delay(1_000L)
            countdownSec = (countdownSec - 1L).coerceAtLeast(0L)
        }
    }

    val isLocked = countdownSec > 0L

    Box(
        modifier = modifier
            .fillMaxSize()
            .background(colors.nightCanvas.copy(alpha = 0.88f))
            .padding(NoorTheme.spacing.tvSafeMargin),
        contentAlignment = Alignment.Center,
    ) {
        Surface(
            modifier = Modifier.width(560.dp),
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
                            imageVector = Icons.Rounded.Lock,
                            contentDescription = null,
                            tint = colors.tertiary,
                            modifier = Modifier.size(22.dp),
                        )
                        Text(
                            text = "Masukkan PIN Admin 6 Digit",
                            style = NoorTheme.typography.portalH1,
                            color = colors.onPrimaryContainer,
                        )
                    }
                    NoorStatusPill(text = "ADMIN TV", tone = NoorPillTone.Gold)
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = NoorTheme.spacing.xl, vertical = 16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    if (isLocked) {
                        NoorStatusPill(
                            text = "Terkunci sementara (${countdownSec} dtk lagi) karena 5x PIN salah",
                            tone = NoorPillTone.Error,
                        )
                    } else if (isVerifying) {
                        NoorStatusPill(
                            text = "Memverifikasi PIN (PBKDF2-SHA256)...",
                            tone = NoorPillTone.Sage,
                        )
                    } else if (errorMessage != null) {
                        NoorStatusPill(text = errorMessage, tone = NoorPillTone.Error)
                    }

                    NoorDpadPinPad(
                        enteredDigits = digits,
                        enabled = !isLocked && !isVerifying,
                        onDigitClick = { ch ->
                            val next = digits + ch
                            digits = next
                            if (next.length == 6) {
                                onSubmitPin(next)
                                digits = ""
                            }
                        },
                        onBackspaceClick = {
                            if (digits.isNotEmpty()) digits = digits.dropLast(1)
                        },
                        onCancelClick = onDismiss,
                    )

                    if (isLocked) {
                        NoorButton(
                            text = "Kembali ke Layar Masjid",
                            onClick = onDismiss,
                            variant = NoorButtonVariant.Secondary,
                        )
                    }
                }
            }
        }
    }
}
