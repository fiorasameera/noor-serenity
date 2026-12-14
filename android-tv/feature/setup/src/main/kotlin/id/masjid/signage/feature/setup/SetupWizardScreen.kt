package id.masjid.signage.feature.setup

import android.provider.Settings
import androidx.activity.compose.BackHandler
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.CloudSync
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.LocationOn
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Tv
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import id.masjid.signage.core.designsystem.NoorButton
import id.masjid.signage.core.designsystem.NoorButtonVariant
import id.masjid.signage.core.designsystem.NoorDpadKeyboardDialog
import id.masjid.signage.core.designsystem.NoorDpadPinPad
import id.masjid.signage.core.designsystem.NoorDpadTextFieldButton
import id.masjid.signage.core.designsystem.NoorFocusableCard
import id.masjid.signage.core.designsystem.NoorMosqueDomeMark
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorSystemSettings
import id.masjid.signage.core.designsystem.NoorTheme
import id.masjid.signage.core.security.Pbkdf2Sha256
import kotlinx.coroutines.android.awaitFrame

/**
 * First-run TV onboarding supporting Portal Web Cloud Pairing (6-digit code) or full Local
 * Standalone configuration without internet, plus K-04 overlay/HOME launcher permission helpers.
 */
@Composable
fun SetupWizardScreen(
    cloudState: CloudPairingUiState,
    defaultMosqueName: String,
    defaultAddress: String,
    onRequestNewPairingCode: () -> Unit,
    onCheckPairingNow: () -> Unit,
    onCompleteLocalSetup: (
        mosqueName: String,
        address: String,
        preset: CityPreset,
        hashedPin: String,
    ) -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val context = LocalContext.current

    var step by remember { mutableStateOf<SetupStep>(SetupStep.ModeSelection) }
    var mosqueName by remember { mutableStateOf(defaultMosqueName) }
    var address by remember { mutableStateOf(defaultAddress) }
    var presetIndex by remember { mutableIntStateOf(0) }
    var pinFirst by remember { mutableStateOf("") }
    var pinConfirm by remember { mutableStateOf("") }
    var pinError by remember { mutableStateOf<String?>(null) }

    val canDrawOverlay = remember(step) { Settings.canDrawOverlays(context) }

    BackHandler(enabled = step != SetupStep.ModeSelection) {
        when (step) {
            SetupStep.CloudPairing -> step = SetupStep.ModeSelection
            SetupStep.LocalProfile -> step = SetupStep.ModeSelection
            SetupStep.LocalPinCreate -> {
                pinFirst = ""
                pinError = null
                step = SetupStep.LocalProfile
            }
            SetupStep.LocalPinConfirm -> {
                pinFirst = ""
                pinConfirm = ""
                pinError = null
                step = SetupStep.LocalPinCreate
            }
            SetupStep.ModeSelection -> Unit
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.neutral)
            .padding(NoorTheme.spacing.tvSafeMargin),
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = NoorTheme.shapes.lg,
            color = colors.primaryContainer,
            border = BorderStroke(1.5.dp, colors.brassHairline),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = NoorTheme.spacing.lg, vertical = NoorTheme.spacing.md),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(46.dp)
                            .clip(NoorTheme.shapes.md)
                            .background(colors.emeraldDeep),
                        contentAlignment = Alignment.Center,
                    ) {
                        NoorMosqueDomeMark(size = 34.dp, tint = colors.tertiary)
                    }
                    Spacer(modifier = Modifier.width(14.dp))
                    Column {
                        Text(
                            text = "Pengaturan Awal Digital Signage Masjid",
                            style = NoorTheme.typography.tvHeroTitle,
                            color = colors.onPrimaryContainer,
                        )
                        Text(
                            text = "Noor Serenity  •  Siap Operasi Offline & Online",
                            style = NoorTheme.typography.portalBody,
                            color = colors.onPrimaryContainer.copy(alpha = 0.85f),
                        )
                    }
                }
                NoorStatusPill(text = "D-PAD REMOTE READY", tone = NoorPillTone.Gold)
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(vertical = NoorTheme.spacing.md),
            contentAlignment = Alignment.Center,
        ) {
            when (step) {
                SetupStep.ModeSelection -> ModeSelectionContent(
                    canDrawOverlay = canDrawOverlay,
                    onSelectCloud = {
                        step = SetupStep.CloudPairing
                        onRequestNewPairingCode()
                    },
                    onSelectLocal = { step = SetupStep.LocalProfile },
                    onOpenWifiSettings = { NoorSystemSettings.openWifiSettings(context) },
                    onOpenOverlaySettings = { NoorSystemSettings.openOverlaySettings(context) },
                    onOpenHomeSettings = { NoorSystemSettings.openHomeSettings(context) },
                )

                SetupStep.CloudPairing -> CloudPairingContent(
                    cloudState = cloudState,
                    onGenerateNewCode = onRequestNewPairingCode,
                    onCheckNow = onCheckPairingNow,
                    onOpenWifiSettings = { NoorSystemSettings.openWifiSettings(context) },
                    onBack = { step = SetupStep.ModeSelection },
                )

                SetupStep.LocalProfile -> LocalProfileContent(
                    mosqueName = mosqueName,
                    onMosqueNameChange = { mosqueName = it },
                    address = address,
                    onAddressChange = { address = it },
                    selectedPreset = SetupDefaults.cityPresets[presetIndex],
                    onCyclePreset = {
                        presetIndex = (presetIndex + 1) % SetupDefaults.cityPresets.size
                    },
                    onNext = {
                        pinError = null
                        step = SetupStep.LocalPinCreate
                    },
                    onBack = { step = SetupStep.ModeSelection },
                )

                SetupStep.LocalPinCreate -> {
                    PinStepContent(
                        stepBadge = "LANGKAH 1 DARI 2",
                        title = "Buat PIN Admin TV (6 Digit)",
                        subtitle = "Masukkan 6 digit angka untuk mengunci panel admin lokal TV. Tidak ada PIN bawaan.",
                        digits = pinFirst,
                        errorText = pinError,
                        onDigitsChange = { next ->
                            pinFirst = next
                            if (next.length == 6) {
                                pinError = null
                                step = SetupStep.LocalPinConfirm
                            }
                        },
                        onCancel = {
                            pinFirst = ""
                            step = SetupStep.LocalProfile
                        },
                    )
                }

                SetupStep.LocalPinConfirm -> {
                    PinStepContent(
                        stepBadge = "LANGKAH 2 DARI 2",
                        title = "Konfirmasi Ulang PIN Admin",
                        subtitle = "Masukkan kembali 6 digit PIN yang sama untuk verifikasi.",
                        digits = pinConfirm,
                        errorText = pinError,
                        onDigitsChange = { next ->
                            pinConfirm = next
                            if (next.length == 6) {
                                when (val result = SetupPinValidator.validate(pinFirst, next)) {
                                    PinValidationResult.Valid -> {
                                        val hashed = Pbkdf2Sha256.hashPin(pinFirst.toCharArray())
                                        onCompleteLocalSetup(
                                            mosqueName.ifBlank { defaultMosqueName },
                                            address.ifBlank { defaultAddress },
                                            SetupDefaults.cityPresets[presetIndex],
                                            hashed,
                                        )
                                    }

                                    is PinValidationResult.Invalid -> {
                                        pinError = result.message
                                        pinConfirm = ""
                                    }
                                }
                            }
                        },
                        onCancel = {
                            pinFirst = ""
                            pinConfirm = ""
                            pinError = null
                            step = SetupStep.LocalPinCreate
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun ModeSelectionContent(
    canDrawOverlay: Boolean,
    onSelectCloud: () -> Unit,
    onSelectLocal: () -> Unit,
    onOpenWifiSettings: () -> Unit,
    onOpenOverlaySettings: () -> Unit,
    onOpenHomeSettings: () -> Unit,
) {
    val colors = NoorTheme.colors
    val focusCloud = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        awaitFrame()
        runCatching { focusCloud.requestFocus() }
    }

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.lg),
        ) {
            NoorFocusableCard(
                modifier = Modifier
                    .weight(1f)
                    .focusRequester(focusCloud),
                onClick = onSelectCloud,
                containerColor = colors.surface,
            ) {
                Column(
                    modifier = Modifier.padding(NoorTheme.spacing.xl),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(46.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(colors.primaryContainer),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CloudSync,
                                contentDescription = null,
                                tint = colors.tertiary,
                                modifier = Modifier.size(24.dp),
                            )
                        }
                        NoorStatusPill(text = "DISARANKAN  •  ONLINE", tone = NoorPillTone.Emerald)
                    }
                    Text(
                        text = "Hubungkan ke Portal Web DKM",
                        style = NoorTheme.typography.tvHeroTitle,
                        color = colors.primaryContainer,
                    )
                    Text(
                        text = "Pasangkan TV dengan akun DKM melalui kode 6 digit di royalcampakamosque.web.app/perangkat. " +
                            "Jadwal, kas keuangan, poster, dan pengumuman tersinkron otomatis.",
                        style = NoorTheme.typography.portalBody,
                        color = colors.onSurfaceVariant,
                    )
                }
            }

            NoorFocusableCard(
                modifier = Modifier.weight(1f),
                onClick = onSelectLocal,
                containerColor = colors.surface,
            ) {
                Column(
                    modifier = Modifier.padding(NoorTheme.spacing.xl),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(46.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(colors.secondaryContainer),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Tv,
                                contentDescription = null,
                                tint = colors.primary,
                                modifier = Modifier.size(24.dp),
                            )
                        }
                        NoorStatusPill(text = "OFFLINE PENUH", tone = NoorPillTone.Sage)
                    }
                    Text(
                        text = "Mode Lokal Mandiri",
                        style = NoorTheme.typography.tvHeroTitle,
                        color = colors.primaryContainer,
                    )
                    Text(
                        text = "Jalankan TV masjid tanpa koneksi internet menggunakan hisab Kemenag Purwakarta offline " +
                            "dan pengaturan langsung via remote D-Pad.",
                        style = NoorTheme.typography.portalBody,
                        color = colors.onSurfaceVariant,
                    )
                }
            }
        }

        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = NoorTheme.shapes.lg,
            color = colors.surfaceContainer,
            border = BorderStroke(1.dp, colors.outlineSubtle),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(NoorTheme.spacing.md),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Perlindungan Auto-Start Pasca Mati Listrik (K-04)",
                        style = NoorTheme.typography.portalH2,
                        color = colors.primaryContainer,
                    )
                    Text(
                        text = if (canDrawOverlay) {
                            "Izin Overlay Auto-Start aktif. Disarankan juga menetapkan aplikasi ini sebagai Launcher Utama (HOME)."
                        } else {
                            "Aktifkan izin Overlay agar Android 10-16 dapat membuka layar TV otomatis setelah listrik menyala."
                        },
                        style = NoorTheme.typography.portalBody,
                        color = colors.onSurfaceVariant,
                    )
                }
                Spacer(modifier = Modifier.width(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    NoorButton(
                        text = "Wi-Fi",
                        onClick = onOpenWifiSettings,
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Wifi,
                    )
                    NoorButton(
                        text = if (canDrawOverlay) "Overlay Aktif" else "Izinkan Overlay",
                        onClick = onOpenOverlaySettings,
                        variant = if (canDrawOverlay) NoorButtonVariant.Secondary else NoorButtonVariant.Primary,
                        leadingIcon = Icons.Rounded.Layers,
                    )
                    NoorButton(
                        text = "Launcher HOME",
                        onClick = onOpenHomeSettings,
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Home,
                    )
                }
            }
        }
    }
}

@Composable
private fun CloudPairingContent(
    cloudState: CloudPairingUiState,
    onGenerateNewCode: () -> Unit,
    onCheckNow: () -> Unit,
    onOpenWifiSettings: () -> Unit,
    onBack: () -> Unit,
) {
    val colors = NoorTheme.colors
    val formattedCode = cloudState.pairingCode?.let { code ->
        if (code.length == 6) "${code.substring(0, 3)} ${code.substring(3)}" else code
    } ?: "--- ---"
    val primaryFocus = remember { FocusRequester() }
    LaunchedEffect(Unit) {
        awaitFrame()
        runCatching { primaryFocus.requestFocus() }
    }

    Surface(
        modifier = Modifier.width(780.dp),
        shape = NoorTheme.shapes.xl,
        color = colors.surface,
        border = BorderStroke(1.5.dp, colors.brassHairline),
    ) {
        Column(
            modifier = Modifier.padding(NoorTheme.spacing.xl),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
        ) {
            NoorStatusPill(text = "KODE PAIRING TV MASJID", tone = NoorPillTone.Emerald)

            Surface(
                shape = NoorTheme.shapes.lg,
                color = colors.surfaceWarm,
                border = BorderStroke(1.5.dp, colors.primary.copy(alpha = 0.25f)),
            ) {
                Text(
                    text = formattedCode,
                    style = NoorTheme.typography.tvCountdown,
                    color = colors.primaryContainer,
                    modifier = Modifier.padding(horizontal = 32.dp, vertical = 12.dp),
                )
            }

            Text(
                text = "1. Buka Web Portal DKM (royalcampakamosque.web.app/perangkat) dari HP atau laptop Ketua DKM.\n" +
                    "2. Masukkan 6 digit kode di atas (berlaku 10 menit).",
                style = NoorTheme.typography.portalBody,
                color = colors.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            NoorStatusPill(
                text = cloudState.errorMessage ?: cloudState.statusMessage,
                tone = if (cloudState.errorMessage != null) NoorPillTone.Error else NoorPillTone.Sage,
            )
            Row(horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md)) {
                NoorButton(
                    text = "Kembali",
                    onClick = onBack,
                    variant = NoorButtonVariant.Secondary,
                    leadingIcon = Icons.AutoMirrored.Rounded.ArrowBack,
                )
                NoorButton(
                    text = "Atur Wi-Fi",
                    onClick = onOpenWifiSettings,
                    variant = NoorButtonVariant.Secondary,
                    leadingIcon = Icons.Rounded.Wifi,
                )
                NoorButton(
                    text = "Buat Kode Baru",
                    onClick = onGenerateNewCode,
                    variant = NoorButtonVariant.Secondary,
                    enabled = !cloudState.isBusy,
                    leadingIcon = Icons.Rounded.Refresh,
                )
                NoorButton(
                    text = if (cloudState.isBusy) "Memeriksa..." else "Periksa Status",
                    onClick = onCheckNow,
                    variant = NoorButtonVariant.Primary,
                    enabled = !cloudState.isBusy,
                    modifier = Modifier.focusRequester(primaryFocus),
                )
            }
        }
    }
}

@Composable
private fun LocalProfileContent(
    mosqueName: String,
    onMosqueNameChange: (String) -> Unit,
    address: String,
    onAddressChange: (String) -> Unit,
    selectedPreset: CityPreset,
    onCyclePreset: () -> Unit,
    onNext: () -> Unit,
    onBack: () -> Unit,
) {
    val colors = NoorTheme.colors
    var editingField by remember { mutableStateOf<String?>(null) }
    val nextFocus = remember { FocusRequester() }

    BackHandler(enabled = editingField != null) {
        editingField = null
    }

    LaunchedEffect(Unit) {
        awaitFrame()
        runCatching { nextFocus.requestFocus() }
    }

    Surface(
        modifier = Modifier.width(800.dp),
        shape = NoorTheme.shapes.xl,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Column(
            modifier = Modifier.padding(NoorTheme.spacing.xl),
            verticalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "Identitas Masjid Lokal",
                    style = NoorTheme.typography.tvHeroTitle,
                    color = colors.primaryContainer,
                )
                NoorStatusPill(text = "KETIK VIA REMOTE D-PAD", tone = NoorPillTone.Sage)
            }

            NoorDpadTextFieldButton(
                label = "Nama Masjid",
                value = mosqueName,
                onEditClick = { editingField = "name" },
                modifier = Modifier.focusRequester(nextFocus),
            )
            NoorDpadTextFieldButton(
                label = "Alamat Singkat",
                value = address,
                onEditClick = { editingField = "address" },
            )

            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = NoorTheme.shapes.md,
                color = colors.surfaceContainer,
                border = BorderStroke(1.dp, colors.outlineSubtle),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "Koordinat Hisab: ${selectedPreset.label}",
                            style = NoorTheme.typography.portalH2,
                            color = colors.primaryContainer,
                        )
                        Text(
                            text = "Lat ${selectedPreset.latitude}, Lon ${selectedPreset.longitude} (${selectedPreset.elevationM} mdpl)",
                            style = NoorTheme.typography.portalMono,
                            color = colors.onSurfaceVariant,
                        )
                    }
                    NoorButton(
                        text = "Ganti Wilayah",
                        onClick = onCyclePreset,
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.LocationOn,
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End,
            ) {
                NoorButton(
                    text = "Kembali",
                    onClick = onBack,
                    variant = NoorButtonVariant.Secondary,
                    leadingIcon = Icons.AutoMirrored.Rounded.ArrowBack,
                )
                Spacer(modifier = Modifier.width(NoorTheme.spacing.md))
                NoorButton(
                    text = "Lanjut Buat PIN Admin",
                    onClick = onNext,
                    variant = NoorButtonVariant.Primary,
                    leadingIcon = Icons.AutoMirrored.Rounded.ArrowForward,
                )
            }
        }
    }

    when (editingField) {
        "name" -> NoorDpadKeyboardDialog(
            title = "Masukkan Nama Masjid",
            initialValue = mosqueName,
            maxLength = 80,
            onSave = {
                onMosqueNameChange(it)
                editingField = null
            },
            onDismiss = { editingField = null },
        )

        "address" -> NoorDpadKeyboardDialog(
            title = "Masukkan Alamat Singkat",
            initialValue = address,
            maxLength = 120,
            onSave = {
                onAddressChange(it)
                editingField = null
            },
            onDismiss = { editingField = null },
        )
    }
}

@Composable
private fun PinStepContent(
    stepBadge: String,
    title: String,
    subtitle: String,
    digits: String,
    errorText: String?,
    onDigitsChange: (String) -> Unit,
    onCancel: () -> Unit,
) {
    val colors = NoorTheme.colors
    Surface(
        modifier = Modifier.width(640.dp),
        shape = NoorTheme.shapes.xl,
        color = colors.surface,
        border = BorderStroke(1.5.dp, colors.brassHairline),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = NoorTheme.spacing.xl, vertical = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            NoorStatusPill(text = stepBadge, tone = NoorPillTone.Emerald)
            Text(text = title, style = NoorTheme.typography.tvHeroTitle, color = colors.primaryContainer)
            Text(
                text = subtitle,
                style = NoorTheme.typography.portalBody,
                color = colors.onSurfaceVariant,
                textAlign = TextAlign.Center,
            )
            if (errorText != null) {
                NoorStatusPill(text = errorText, tone = NoorPillTone.Error)
            }
            NoorDpadPinPad(
                enteredDigits = digits,
                onDigitClick = { ch -> onDigitsChange(digits + ch) },
                onBackspaceClick = { if (digits.isNotEmpty()) onDigitsChange(digits.dropLast(1)) },
                onCancelClick = onCancel,
            )
        }
    }
}
