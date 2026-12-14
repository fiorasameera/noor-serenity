package id.masjid.signage.feature.admin

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.AccountBalanceWallet
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Download
import androidx.compose.material.icons.rounded.FormatQuote
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.MonitorHeart
import androidx.compose.material.icons.rounded.Mosque
import androidx.compose.material.icons.rounded.PermMedia
import androidx.compose.material.icons.rounded.PlayCircle
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Security
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SettingsApplications
import androidx.compose.material.icons.rounded.Storage
import androidx.compose.material.icons.rounded.Subtitles
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material.icons.rounded.SystemUpdate
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Tv
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import id.masjid.signage.core.designsystem.InstalledTvApp
import id.masjid.signage.core.designsystem.NoorButton
import id.masjid.signage.core.designsystem.NoorButtonVariant
import id.masjid.signage.core.designsystem.NoorDpadKeyboardDialog
import id.masjid.signage.core.designsystem.NoorDpadTextFieldButton
import id.masjid.signage.core.designsystem.NoorFinanceSummaryRow
import id.masjid.signage.core.designsystem.NoorFocusableCard
import id.masjid.signage.core.designsystem.NoorKpiTile
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorSectionCard
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorStepperRow
import id.masjid.signage.core.designsystem.NoorSystemSettings
import id.masjid.signage.core.designsystem.NoorTheme
import id.masjid.signage.core.designsystem.NoorToggleRow
import id.masjid.signage.core.designsystem.SignageDisplayResolution
import id.masjid.signage.core.designsystem.TvDisplayCapability
import id.masjid.signage.core.designsystem.TvNetworkSummary
import id.masjid.signage.core.prayer.PrayerSlot
import id.masjid.signage.core.time.TrustedClock
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.time.Instant
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.android.awaitFrame
import kotlinx.coroutines.withContext

private data class AdminKeyboardRequest(
    val title: String,
    val initialValue: String,
    val maxLength: Int,
    val onSave: (String) -> Unit,
)

@Composable
fun AdminPanelScreen(
    snapshot: AdminDashboardSnapshot,
    actions: AdminPanelActions,
    modifier: Modifier = Modifier,
    initialModule: AdminModule = AdminModule.SYNC,
    onModuleChanged: ((AdminModule) -> Unit)? = null,
) {
    val colors = NoorTheme.colors
    var selectedModule by remember(initialModule) { mutableStateOf(initialModule) }
    var keyboardRequest by remember { mutableStateOf<AdminKeyboardRequest?>(null) }
    val navFocus = remember { FocusRequester() }
    val sidebarListState = rememberLazyListState()

    BackHandler(enabled = keyboardRequest != null) {
        actions.onUserInteraction()
        keyboardRequest = null
    }

    LaunchedEffect(initialModule) {
        awaitFrame()
        runCatching { navFocus.requestFocus() }
    }

    Box(modifier = modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .background(colors.neutral)
                .padding(NoorTheme.spacing.tvSafeMargin),
            verticalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
        ) {
            Surface(
                modifier = Modifier.fillMaxWidth(),
                shape = NoorTheme.shapes.xl,
                color = colors.primaryContainer,
                border = BorderStroke(1.5.dp, colors.brassHairline),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = NoorTheme.spacing.lg, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(44.dp)
                                .clip(RoundedCornerShape(12.dp))
                                .background(colors.emeraldDeep),
                            contentAlignment = Alignment.Center,
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Tune,
                                contentDescription = null,
                                tint = colors.tertiary,
                                modifier = Modifier.size(24.dp),
                            )
                        }
                        Column {
                            Text(
                                text = "Pengaturan Lokal TV",
                                style = NoorTheme.typography.tvHeroTitle,
                                color = colors.onPrimaryContainer,
                            )
                            Text(
                                text = "${snapshot.mosqueName}  •  Auto-tutup 2 menit tanpa input",
                                style = NoorTheme.typography.portalBody,
                                color = colors.onPrimaryContainer.copy(alpha = 0.85f),
                            )
                        }
                    }
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        if (snapshot.appUpdate.status == AppUpdateStatus.UPDATE_AVAILABLE ||
                            snapshot.appUpdate.status == AppUpdateStatus.READY_TO_INSTALL
                        ) {
                            val badgeVer = snapshot.appUpdate.availableVersionName
                                ?.takeIf { it.isNotBlank() }
                                ?.let { "v$it" }
                                ?: "BARU"
                            NoorStatusPill(text = "UPDATE $badgeVer", tone = NoorPillTone.Gold)
                        }
                        if (snapshot.demoActiveLabel != null) {
                            NoorStatusPill(text = "DEMO: ${snapshot.demoActiveLabel}", tone = NoorPillTone.Gold)
                        }
                        NoorButton(
                            text = "Tutup Admin",
                            onClick = { actions.onExitAdmin() },
                            variant = NoorButtonVariant.Secondary,
                            leadingIcon = Icons.Rounded.Close,
                        )
                    }
                }
            }

            Row(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
            ) {
                // Left navigation rail (all 12 AdminModule items).
                Surface(
                    modifier = Modifier
                        .width(296.dp)
                        .fillMaxHeight(),
                    shape = NoorTheme.shapes.xl,
                    color = colors.surfaceContainer,
                    border = BorderStroke(1.dp, colors.outlineSubtle),
                ) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        LazyColumn(
                            state = sidebarListState,
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxWidth()
                                .padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            items(AdminModule.entries) { module ->
                                val isSelected = module == selectedModule
                                val cardMod = if (module == selectedModule) {
                                    Modifier
                                        .fillMaxWidth()
                                        .focusRequester(navFocus)
                                } else {
                                    Modifier.fillMaxWidth()
                                }
                                NoorFocusableCard(
                                    modifier = cardMod,
                                    onClick = {
                                        actions.onUserInteraction()
                                        selectedModule = module
                                        onModuleChanged?.invoke(module)
                                    },
                                    containerColor = if (isSelected) colors.primaryContainer else colors.surface,
                                    contentColor = if (isSelected) colors.onPrimaryContainer else colors.onSurface,
                                    shape = RoundedCornerShape(12.dp),
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 9.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    ) {
                                        Box(
                                            modifier = Modifier
                                                .size(34.dp)
                                                .clip(RoundedCornerShape(10.dp))
                                                .background(
                                                    if (isSelected) {
                                                        colors.brassSoft
                                                    } else {
                                                        colors.secondaryContainer
                                                    },
                                                ),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Icon(
                                                imageVector = adminModuleIcon(module),
                                                contentDescription = null,
                                                tint = if (isSelected) colors.tertiary else colors.primary,
                                                modifier = Modifier.size(19.dp),
                                            )
                                        }
                                        Text(
                                            text = module.title,
                                            style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                            modifier = Modifier.weight(1f),
                                        )
                                    }
                                }
                            }
                        }
                        if (sidebarListState.canScrollForward) {
                            HorizontalDivider(color = colors.outlineSubtle)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .background(colors.secondaryContainer.copy(alpha = 0.72f))
                                    .padding(vertical = 6.dp),
                                horizontalArrangement = Arrangement.Center,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.KeyboardArrowDown,
                                    contentDescription = null,
                                    tint = colors.primary,
                                    modifier = Modifier.size(18.dp),
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "Gulir ke bawah untuk menu lainnya",
                                    style = NoorTheme.typography.portalLabel,
                                    color = colors.primary,
                                )
                            }
                        }
                    }
                }

                // Right module detail pane.
                Surface(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxHeight(),
                    shape = NoorTheme.shapes.xl,
                    color = colors.surface,
                    border = BorderStroke(1.dp, colors.outlineSubtle),
                ) {
                    Box(modifier = Modifier.padding(NoorTheme.spacing.lg)) {
                        AdminModuleDetailPane(
                            module = selectedModule,
                            snapshot = snapshot,
                            actions = actions,
                            onOpenKeyboard = { req ->
                                actions.onUserInteraction()
                                keyboardRequest = req
                            },
                        )
                    }
                }
            }
        }

        val activeKeyboard = keyboardRequest
        if (activeKeyboard != null) {
            NoorDpadKeyboardDialog(
                title = activeKeyboard.title,
                initialValue = activeKeyboard.initialValue,
                maxLength = activeKeyboard.maxLength,
                onSave = { result ->
                    actions.onUserInteraction()
                    activeKeyboard.onSave(result)
                    keyboardRequest = null
                },
                onDismiss = {
                    actions.onUserInteraction()
                    keyboardRequest = null
                },
            )
        }
    }
}

@Composable
private fun AdminModuleDetailPane(
    module: AdminModule,
    snapshot: AdminDashboardSnapshot,
    actions: AdminPanelActions,
    onOpenKeyboard: (AdminKeyboardRequest) -> Unit,
) {
    val context = LocalContext.current
    val colors = NoorTheme.colors
    Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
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
                    imageVector = adminModuleIcon(module),
                    contentDescription = null,
                    tint = colors.primary,
                    modifier = Modifier.size(24.dp),
                )
            }
            Column {
                Text(
                    text = module.title,
                    style = NoorTheme.typography.tvHeroTitle,
                    color = colors.primaryContainer,
                )
                Text(
                    text = module.shortDesc,
                    style = NoorTheme.typography.portalBody,
                    color = colors.onSurfaceVariant,
                )
            }
        }
        HorizontalDivider(color = colors.outlineSubtle)

        when (module) {
            AdminModule.SYNC -> SyncModulePane(snapshot, actions)
            AdminModule.IDENTITY -> IdentityModulePane(snapshot, actions, onOpenKeyboard)
            AdminModule.PRAYER -> PrayerCorrectionModulePane(snapshot, actions)
            AdminModule.PHASE_AUDIO -> PhaseAudioModulePane(snapshot, actions)
            AdminModule.STANDBY -> StandbyModulePane(snapshot, actions)
            AdminModule.FINANCE -> FinanceToggleModulePane(snapshot, actions)
            AdminModule.FRIDAY_OFFICERS -> FridayOfficersModulePane(snapshot, actions, onOpenKeyboard)
            AdminModule.QUOTES -> QuotesModulePane(snapshot, actions, onOpenKeyboard)
            AdminModule.RUNNING_TEXTS -> RunningTextModulePane(snapshot, actions, onOpenKeyboard)
            AdminModule.MEDIA -> LocalMediaModulePane(snapshot, actions)
            AdminModule.DIAGNOSTICS -> DiagnosticsModulePane(snapshot, actions, context)
            AdminModule.TV_SYSTEM -> TvSystemModulePane(
                appUpdate = snapshot.appUpdate,
                displayResolution = snapshot.displayResolution,
                displayCapability = snapshot.displayCapability,
                actions = actions,
                context = context,
            )
            AdminModule.DEMO -> DemoModeModulePane(snapshot, actions)
        }
    }
}

private fun adminModuleIcon(module: AdminModule): ImageVector = when (module) {
    AdminModule.SYNC -> Icons.Rounded.Sync
    AdminModule.IDENTITY -> Icons.Rounded.Mosque
    AdminModule.PRAYER -> Icons.Rounded.Schedule
    AdminModule.PHASE_AUDIO -> Icons.Rounded.GraphicEq
    AdminModule.STANDBY -> Icons.Rounded.Bedtime
    AdminModule.FINANCE -> Icons.Rounded.AccountBalanceWallet
    AdminModule.FRIDAY_OFFICERS -> Icons.Rounded.Groups
    AdminModule.QUOTES -> Icons.Rounded.FormatQuote
    AdminModule.RUNNING_TEXTS -> Icons.Rounded.Subtitles
    AdminModule.MEDIA -> Icons.Rounded.PermMedia
    AdminModule.DIAGNOSTICS -> Icons.Rounded.MonitorHeart
    AdminModule.TV_SYSTEM -> Icons.Rounded.Tv
    AdminModule.DEMO -> Icons.Rounded.PlayCircle
}

@Composable
private fun SyncModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    val lastSyncText = remember(snapshot.lastSyncAtEpochMs) {
        if (snapshot.lastSyncAtEpochMs <= 0L) "Belum pernah sinkron"
        else Instant.ofEpochMilli(snapshot.lastSyncAtEpochMs)
            .atZone(TrustedClock.WIB_ZONE)
            .format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss")) + " WIB"
    }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                NoorKpiTile(
                    label = "Status Jaringan",
                    value = if (snapshot.isOnline) "TERHUBUNG" else "OFFLINE",
                    tone = if (snapshot.isOnline) NoorPillTone.Emerald else NoorPillTone.Error,
                    modifier = Modifier.weight(1f),
                )
                NoorKpiTile(
                    label = "Versi Sinkron",
                    value = "syncVersion: ${snapshot.syncVersion}",
                    tone = NoorPillTone.Sage,
                    modifier = Modifier.weight(1f),
                )
            }
        }
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                NoorKpiTile(
                    label = "ID Masjid",
                    value = snapshot.mosqueId,
                    tone = NoorPillTone.Sage,
                    modifier = Modifier.weight(1f),
                )
                NoorKpiTile(
                    label = "Sinkronisasi Terakhir",
                    value = lastSyncText,
                    tone = NoorPillTone.Sage,
                    modifier = Modifier.weight(1f),
                )
            }
        }
        if (!snapshot.lastSyncError.isNullOrBlank()) {
            item {
                NoorStatusPill(text = "Catatan Terakhir: ${snapshot.lastSyncError}", tone = NoorPillTone.Error)
            }
        }
        item {
            NoorSectionCard(
                title = "Aksi Sinkronisasi & Pairing",
                subtitle = "Tarik pembaruan RTDB, jadwal MyQuran, atau hubungkan ulang perangkat TV ke Portal DKM.",
            ) {
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    NoorButton(
                        text = "Sinkronisasi Sekarang",
                        onClick = { actions.onTriggerManualSync() },
                        leadingIcon = Icons.Rounded.Sync,
                    )
                    NoorButton(
                        text = "Buka Setup / Ganti Pairing",
                        onClick = { actions.onReopenSetupWizard() },
                        variant = NoorButtonVariant.Secondary,
                    )
                }
            }
        }
    }
}

@Composable
private fun IdentityModulePane(
    snapshot: AdminDashboardSnapshot,
    actions: AdminPanelActions,
    onOpenKeyboard: (AdminKeyboardRequest) -> Unit,
) {
    var name by remember(snapshot.mosqueName) { mutableStateOf(snapshot.mosqueName) }
    var address by remember(snapshot.address) { mutableStateOf(snapshot.address) }
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            NoorSectionCard(
                title = "Profil Resmi Masjid",
                subtitle = "Perubahan ini disimpan secara lokal pada perangkat TV.",
            ) {
                NoorDpadTextFieldButton(
                    label = "Nama Masjid",
                    value = name,
                    onEditClick = {
                        onOpenKeyboard(
                            AdminKeyboardRequest("Edit Nama Masjid", name, 80) { name = it },
                        )
                    },
                )
                NoorDpadTextFieldButton(
                    label = "Alamat Singkat",
                    value = address,
                    onEditClick = {
                        onOpenKeyboard(
                            AdminKeyboardRequest("Edit Alamat Singkat", address, 120) { address = it },
                        )
                    },
                )
            }
        }
        item {
            NoorKpiTile(
                label = "Logo URL Aktif",
                value = snapshot.logoUrl.ifBlank { "Menggunakan ikon kubah masjid bawaan" },
                tone = NoorPillTone.Sage,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        item {
            NoorButton(
                text = "Simpan Identitas (Lokal)",
                onClick = { actions.onSaveIdentity(name.trim(), address.trim()) },
                leadingIcon = Icons.Rounded.Check,
            )
        }
    }
}

@Composable
private fun PrayerCorrectionModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    var config by remember(snapshot.prayerConfig) { mutableStateOf(snapshot.prayerConfig) }
    var source by remember(snapshot.prayerSource) { mutableStateOf(snapshot.prayerSource) }
    var advanceMagrib by remember(snapshot.advanceHijriAtMagrib) { mutableStateOf(snapshot.advanceHijriAtMagrib) }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            NoorSectionCard(
                title = "Koreksi Waktu Sholat (±30 Menit)",
                subtitle = "Sesuaikan menit waktu sholat lokal agar selaras dengan jadwal Kemenag setempat.",
            ) {
                PrayerSlot.entries.forEach { slot ->
                    val currentOffset = when (slot) {
                        PrayerSlot.SUBUH -> config.prayerOffsets.subuh
                        PrayerSlot.TERBIT -> config.prayerOffsets.terbit
                        PrayerSlot.DHUHA -> config.prayerOffsets.dhuha
                        PrayerSlot.ZUHUR -> config.prayerOffsets.zuhur
                        PrayerSlot.ASAR -> config.prayerOffsets.asar
                        PrayerSlot.MAGRIB -> config.prayerOffsets.magrib
                        PrayerSlot.ISYA -> config.prayerOffsets.isya
                    }
                    NoorStepperRow(
                        label = "Koreksi ${slot.displayName}",
                        valueText = "${if (currentOffset >= 0) "+" else ""}$currentOffset mnt",
                        onMinus = {
                            actions.onUserInteraction()
                            config = updateOffset(config, slot, (currentOffset - 1).coerceIn(-30, 30))
                        },
                        onPlus = {
                            actions.onUserInteraction()
                            config = updateOffset(config, slot, (currentOffset + 1).coerceIn(-30, 30))
                        },
                    )
                }
            }
        }
        item {
            NoorSectionCard(
                title = "Kalender Hijriyah & Sumber Hisab",
            ) {
                NoorStepperRow(
                    label = "Koreksi Tanggal Hijriyah",
                    valueText = "${if (config.hijriOffsetDays >= 0) "+" else ""}${config.hijriOffsetDays} hari",
                    onMinus = {
                        actions.onUserInteraction()
                        config = config.copy(hijriOffsetDays = (config.hijriOffsetDays - 1).coerceIn(-2, 2))
                    },
                    onPlus = {
                        actions.onUserInteraction()
                        config = config.copy(hijriOffsetDays = (config.hijriOffsetDays + 1).coerceIn(-2, 2))
                    },
                )
                NoorToggleRow(
                    label = "Hijri Ganti di Magrib",
                    description = "Gunakan pergantian hari kalender Hijriyah tepat saat masuk waktu Magrib.",
                    checked = advanceMagrib,
                    checkedText = "YA (MAGRIB)",
                    uncheckedText = "TIDAK (00:00)",
                    onToggle = {
                        actions.onUserInteraction()
                        advanceMagrib = !advanceMagrib
                    },
                )
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    NoorButton(
                        text = "Sumber Hisab: $source",
                        onClick = {
                            actions.onUserInteraction()
                            source = when (source.uppercase()) {
                                "AUTO" -> "INTERNAL"
                                "INTERNAL", "INTERNAL_MEEUS" -> "API"
                                else -> "AUTO"
                            }
                        },
                        variant = NoorButtonVariant.Secondary,
                    )
                    NoorButton(
                        text = "Simpan Jadwal",
                        onClick = { actions.onSavePrayerConfig(config, source, advanceMagrib) },
                        leadingIcon = Icons.Rounded.Check,
                    )
                }
            }
        }
    }
}

@Composable
private fun PhaseAudioModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    var cfg by remember(snapshot.prayerConfig) { mutableStateOf(snapshot.prayerConfig) }
    val dur = cfg.phaseDurationsSec
    val fardhuSlots = listOf(PrayerSlot.SUBUH, PrayerSlot.ZUHUR, PrayerSlot.ASAR, PrayerSlot.MAGRIB, PrayerSlot.ISYA)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            NoorSectionCard(
                title = "Durasi Fase Sholat",
                subtitle = "Atur jendela hitung mundur Menjelang Adzan, Adzan, Iqamah, dan redup Sholat Berjamaah.",
            ) {
                NoorStepperRow(
                    label = "Menjelang Adzan Subuh",
                    valueText = "${dur.preAdhanSubuh / 60} mnt",
                    onMinus = {
                        actions.onUserInteraction()
                        val next = (dur.preAdhanSubuh - 60).coerceIn(60, 1800)
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(preAdhanSubuh = next))
                    },
                    onPlus = {
                        actions.onUserInteraction()
                        val next = (dur.preAdhanSubuh + 60).coerceIn(60, 1800)
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(preAdhanSubuh = next))
                    },
                )
                NoorStepperRow(
                    label = "Menjelang Adzan Lainnya",
                    valueText = "${dur.preAdhanDefault / 60} mnt",
                    onMinus = {
                        actions.onUserInteraction()
                        val next = (dur.preAdhanDefault - 60).coerceIn(60, 1800)
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(preAdhanDefault = next))
                    },
                    onPlus = {
                        actions.onUserInteraction()
                        val next = (dur.preAdhanDefault + 60).coerceIn(60, 1800)
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(preAdhanDefault = next))
                    },
                )
                NoorStepperRow(
                    label = "Durasi Adzan",
                    valueText = "${dur.adhan} dtk",
                    onMinus = {
                        actions.onUserInteraction()
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(adhan = (dur.adhan - 30).coerceIn(60, 420)))
                    },
                    onPlus = {
                        actions.onUserInteraction()
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(adhan = (dur.adhan + 30).coerceIn(60, 420)))
                    },
                )
                fardhuSlots.forEach { slot ->
                    val currentIqamah = dur.iqamah.forSlot(slot)
                    NoorStepperRow(
                        label = "Durasi Iqamah ${slot.displayName}",
                        valueText = "${currentIqamah / 60} mnt",
                        onMinus = {
                            actions.onUserInteraction()
                            cfg = updateSingleIqamah(cfg, slot, (currentIqamah - 60).coerceIn(60, 1800))
                        },
                        onPlus = {
                            actions.onUserInteraction()
                            cfg = updateSingleIqamah(cfg, slot, (currentIqamah + 60).coerceIn(60, 1800))
                        },
                    )
                }
                NoorStepperRow(
                    label = "Durasi Sholat Berjamaah",
                    valueText = "${dur.prayer / 60} mnt",
                    onMinus = {
                        actions.onUserInteraction()
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(prayer = (dur.prayer - 60).coerceIn(180, 1800)))
                    },
                    onPlus = {
                        actions.onUserInteraction()
                        cfg = cfg.copy(phaseDurationsSec = dur.copy(prayer = (dur.prayer + 60).coerceIn(180, 1800)))
                    },
                )
            }
        }
        item {
            NoorSectionCard(
                title = "Audio Tarhim & Beep Per Waktu",
                subtitle = "Aktifkan atau matikan bunyi pengingat audio per waktu sholat.",
            ) {
                fardhuSlots.forEach { slot ->
                    val tarhimOn = cfg.audioSettings.tarhim.isEnabled(slot)
                    val beepOn = cfg.audioSettings.beep.isEnabled(slot)
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = NoorTheme.shapes.md,
                        color = NoorTheme.colors.surface,
                        border = BorderStroke(1.dp, NoorTheme.colors.outlineSubtle),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 8.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(
                                text = "Audio ${slot.displayName}",
                                style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.SemiBold),
                                color = NoorTheme.colors.onSurface,
                                modifier = Modifier.weight(1f),
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                NoorButton(
                                    text = "Tarhim: ${if (tarhimOn) "AKTIF" else "MATI"}",
                                    onClick = {
                                        actions.onUserInteraction()
                                        cfg = toggleSlotAudio(cfg, slot, toggleTarhim = true)
                                    },
                                    variant = if (tarhimOn) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                                )
                                NoorButton(
                                    text = "Beep: ${if (beepOn) "AKTIF" else "MATI"}",
                                    onClick = {
                                        actions.onUserInteraction()
                                        cfg = toggleSlotAudio(cfg, slot, toggleTarhim = false)
                                    },
                                    variant = if (beepOn) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                                )
                            }
                        }
                    }
                }
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    NoorButton(
                        text = "Uji Audio Beep",
                        onClick = { actions.onTestBeepAudio() },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.AutoMirrored.Rounded.VolumeUp,
                    )
                    NoorButton(
                        text = "Uji Audio Tarhim",
                        onClick = { actions.onTestTarhimAudio() },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.AutoMirrored.Rounded.VolumeUp,
                    )
                    NoorButton(
                        text = "Simpan Fase & Audio",
                        onClick = { actions.onSavePrayerConfig(cfg, snapshot.prayerSource, snapshot.advanceHijriAtMagrib) },
                        leadingIcon = Icons.Rounded.Check,
                    )
                }
            }
        }
    }
}

@Composable
private fun StandbyModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    var cfg by remember(snapshot.prayerConfig) { mutableStateOf(snapshot.prayerConfig) }
    val sb = cfg.standby

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            NoorSectionCard(
                title = "Pengaturan Siaga Malam",
                subtitle = "Layar meredup hitam dengan pergeseran piksel anti-burn-in demi keawetan panel TV.",
            ) {
                NoorToggleRow(
                    label = "Status Siaga Malam",
                    description = "Aktifkan mode malam otomatis di luar jam ibadah utama.",
                    checked = sb.enabled,
                    onToggle = {
                        actions.onUserInteraction()
                        cfg = cfg.copy(standby = sb.copy(enabled = !sb.enabled))
                    },
                )
                NoorStepperRow(
                    label = "Jam Mulai Siaga",
                    valueText = sb.startTime,
                    onMinus = { cfg = cfg.copy(standby = sb.copy(startTime = shiftHourMinute(sb.startTime, -30))) },
                    onPlus = { cfg = cfg.copy(standby = sb.copy(startTime = shiftHourMinute(sb.startTime, 30))) },
                )
                NoorStepperRow(
                    label = "Jam Bangun",
                    valueText = sb.endTime,
                    onMinus = { cfg = cfg.copy(standby = sb.copy(endTime = shiftHourMinute(sb.endTime, -30))) },
                    onPlus = { cfg = cfg.copy(standby = sb.copy(endTime = shiftHourMinute(sb.endTime, 30))) },
                )
                NoorStepperRow(
                    label = "Bangun Lebih Awal Sebelum Subuh",
                    helperText = "Layar otomatis menyala lebih cepat menjelang waktu Subuh.",
                    valueText = "${sb.wakeEarlyMinutes} mnt",
                    onMinus = { cfg = cfg.copy(standby = sb.copy(wakeEarlyMinutes = (sb.wakeEarlyMinutes - 5).coerceIn(5, 60))) },
                    onPlus = { cfg = cfg.copy(standby = sb.copy(wakeEarlyMinutes = (sb.wakeEarlyMinutes + 5).coerceIn(5, 60))) },
                )
            }
        }
        item {
            NoorButton(
                text = "Simpan Mode Siaga",
                onClick = { actions.onSavePrayerConfig(cfg, snapshot.prayerSource, snapshot.advanceHijriAtMagrib) },
                leadingIcon = Icons.Rounded.Check,
            )
        }
    }
}

@Composable
private fun FinanceToggleModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    val summary = snapshot.financeSummary
    val colors = NoorTheme.colors
    val cycleLabel = when {
        snapshot.financeCycleMode.equals("MONDAY_TO_SUNDAY", ignoreCase = true) -> "Senin s.d. Minggu"
        snapshot.financeCycleMode.equals("CUSTOM_RANGE", ignoreCase = true) ->
            "Tanggal Pilihan (${summary?.periodLabel ?: "Kustom"})"
        else -> "Jumat s.d. Kamis"
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            NoorSectionCard(
                title = "Tampil Kas TV",
                subtitle = "Siklus aktif: $cycleLabel",
            ) {
                NoorToggleRow(
                    label = "Tampilkan Ringkasan & Rincian Kas di Layar Utama",
                    description = "Nonaktifkan jika laporan kas pekan ini belum siap dipublikasikan.",
                    checked = snapshot.showFinanceOnTv,
                    checkedText = "TAMPIL",
                    uncheckedText = "DISEMBUNYIKAN",
                    onToggle = { actions.onSaveFinanceVisibility(!snapshot.showFinanceOnTv) },
                )
            }
        }
        item {
            if (summary != null) {
                NoorSectionCard(
                    title = "Pratinjau Laporan Kas Tersimpan",
                    subtitle = "Periode: ${summary.periodLabel}",
                ) {
                    NoorFinanceSummaryRow("Saldo awal", formatAdminRupiah(summary.openingBalance))
                    NoorFinanceSummaryRow(
                        label = "Pemasukan pekan ini",
                        formattedAmount = "+ ${formatAdminRupiah(summary.totalIncome)}",
                        amountColor = colors.primary,
                    )
                    NoorFinanceSummaryRow(
                        label = "Pengeluaran pekan ini",
                        formattedAmount = "- ${formatAdminRupiah(summary.totalExpense)}",
                        amountColor = colors.error,
                    )
                    NoorFinanceSummaryRow(
                        label = "Saldo akhir terkini",
                        formattedAmount = formatAdminRupiah(summary.closingBalance),
                        highlighted = true,
                    )
                }
            } else {
                NoorStatusPill(text = "Belum ada data ringkasan kas tersimpan.", tone = NoorPillTone.Sage)
            }
        }
    }
}

@Composable
private fun FridayOfficersModulePane(
    snapshot: AdminDashboardSnapshot,
    actions: AdminPanelActions,
    onOpenKeyboard: (AdminKeyboardRequest) -> Unit,
) {
    var date by remember(snapshot.fridayOfficers) { mutableStateOf(snapshot.fridayOfficers?.date ?: "") }
    var imamKhatib by remember(snapshot.fridayOfficers) { mutableStateOf(snapshot.fridayOfficers?.imamKhatib ?: "") }
    var muadzin by remember(snapshot.fridayOfficers) { mutableStateOf(snapshot.fridayOfficers?.muadzin ?: "") }
    var rule by remember(snapshot.fridayOfficers) { mutableStateOf(snapshot.fridayOfficers?.displayRule ?: "EVERYDAY") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            NoorSectionCard(
                title = "Jadwal Petugas Sholat Jumat",
                subtitle = "Isi nama Khatib & Imam serta Muadzin untuk ditampilkan di panel utama TV.",
            ) {
                NoorDpadTextFieldButton(
                    label = "Tanggal Jumat (YYYY-MM-DD)",
                    value = date,
                    onEditClick = {
                        onOpenKeyboard(AdminKeyboardRequest("Tanggal Jumat (YYYY-MM-DD)", date, 10) { date = it })
                    },
                )
                NoorDpadTextFieldButton(
                    label = "Khatib & Imam (disatukan)",
                    value = imamKhatib,
                    onEditClick = {
                        onOpenKeyboard(AdminKeyboardRequest("Edit Khatib & Imam", imamKhatib, 80) { imamKhatib = it })
                    },
                )
                NoorDpadTextFieldButton(
                    label = "Muadzin",
                    value = muadzin,
                    onEditClick = {
                        onOpenKeyboard(AdminKeyboardRequest("Edit Nama Muadzin", muadzin, 80) { muadzin = it })
                    },
                )
                NoorToggleRow(
                    label = "Aturan Tayang Slide Jumat",
                    description = "Pilih tayang setiap hari atau khusus Kamis & Jumat saja.",
                    checked = rule == "THU_FRI",
                    checkedText = "KAMIS & JUMAT",
                    uncheckedText = "SETIAP HARI",
                    onToggle = { rule = if (rule == "EVERYDAY") "THU_FRI" else "EVERYDAY" },
                )
            }
        }
        item {
            NoorButton(
                text = "Simpan Petugas Jumat",
                onClick = { actions.onSaveFridayOfficers(date.trim(), imamKhatib.trim(), muadzin.trim(), rule) },
                leadingIcon = Icons.Rounded.Check,
            )
        }
    }
}

@Composable
private fun QuotesModulePane(
    snapshot: AdminDashboardSnapshot,
    actions: AdminPanelActions,
    onOpenKeyboard: (AdminKeyboardRequest) -> Unit,
) {
    var newQuote by remember { mutableStateOf("") }
    var newSource by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        NoorSectionCard(title = "Tambah Mutiara & Hadits") {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(modifier = Modifier.weight(2f)) {
                    NoorDpadTextFieldButton(
                        label = "Teks Mutiara / Hadits",
                        value = newQuote,
                        onEditClick = {
                            onOpenKeyboard(AdminKeyboardRequest("Tambah Mutiara & Hadits", newQuote, 180) { newQuote = it })
                        },
                    )
                }
                Box(modifier = Modifier.weight(1f)) {
                    NoorDpadTextFieldButton(
                        label = "Sumber Riwayat",
                        value = newSource,
                        placeholder = "Misal HR. Bukhari",
                        onEditClick = {
                            onOpenKeyboard(AdminKeyboardRequest("Sumber Kutipan", newSource, 60) { newSource = it })
                        },
                    )
                }
                NoorButton(
                    text = "Tambah",
                    onClick = {
                        if (newQuote.isNotBlank()) {
                            actions.onAddLocalQuote(newQuote.trim(), newSource.trim().ifBlank { "DKM Masjid" })
                            newQuote = ""
                            newSource = ""
                        }
                    },
                    leadingIcon = Icons.Rounded.Add,
                )
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(snapshot.quotes, key = { it.id }) { q ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = NoorTheme.shapes.md,
                    color = NoorTheme.colors.surfaceContainer,
                    border = BorderStroke(1.dp, NoorTheme.colors.outlineSubtle),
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
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                text = q.text,
                                style = NoorTheme.typography.portalBody,
                                color = NoorTheme.colors.onSurface,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            NoorStatusPill(
                                text = "${q.source}  •  ${q.origin}",
                                tone = NoorPillTone.Sage,
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            NoorButton(
                                text = if (q.active) "Aktif" else "Nonaktif",
                                onClick = { actions.onToggleQuoteActive(q.id, !q.active) },
                                variant = if (q.active) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                            )
                            NoorButton(
                                text = "Hapus",
                                onClick = { actions.onDeleteQuote(q.id) },
                                variant = NoorButtonVariant.Danger,
                                leadingIcon = Icons.Rounded.Delete,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun RunningTextModulePane(
    snapshot: AdminDashboardSnapshot,
    actions: AdminPanelActions,
    onOpenKeyboard: (AdminKeyboardRequest) -> Unit,
) {
    var newLine by remember { mutableStateOf("") }

    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        NoorSectionCard(title = "Tambah Teks Berjalan") {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(modifier = Modifier.weight(1f)) {
                    NoorDpadTextFieldButton(
                        label = "Isi Pengumuman Teks Berjalan",
                        value = newLine,
                        onEditClick = {
                            onOpenKeyboard(AdminKeyboardRequest("Tambah Teks Berjalan", newLine, 180) { newLine = it })
                        },
                    )
                }
                NoorButton(
                    text = "Tambah",
                    onClick = {
                        if (newLine.isNotBlank()) {
                            actions.onAddLocalRunningText(newLine.trim())
                            newLine = ""
                        }
                    },
                    leadingIcon = Icons.Rounded.Add,
                )
            }
        }

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(snapshot.runningTexts, key = { it.id }) { item ->
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = NoorTheme.shapes.md,
                    color = NoorTheme.colors.surfaceContainer,
                    border = BorderStroke(1.dp, NoorTheme.colors.outlineSubtle),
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
                            verticalArrangement = Arrangement.spacedBy(4.dp),
                        ) {
                            Text(
                                text = item.text,
                                style = NoorTheme.typography.portalBody,
                                color = NoorTheme.colors.onSurface,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                            )
                            NoorStatusPill(text = item.origin, tone = NoorPillTone.Sage)
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            NoorButton(
                                text = if (item.active) "Aktif" else "Mati",
                                onClick = { actions.onToggleRunningTextActive(item.id, !item.active) },
                                variant = if (item.active) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                            )
                            NoorButton(
                                text = "Hapus",
                                onClick = { actions.onDeleteRunningText(item.id) },
                                variant = NoorButtonVariant.Danger,
                                leadingIcon = Icons.Rounded.Delete,
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LocalMediaModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NoorKpiTile(
                label = "Sisa Storage",
                value = "${snapshot.freeStorageMb} MB",
                tone = NoorPillTone.Sage,
                modifier = Modifier.weight(1f),
            )
            NoorKpiTile(
                label = "Total Item Cache",
                value = "${snapshot.mediaItems.size} file",
                tone = NoorPillTone.Emerald,
                modifier = Modifier.weight(1f),
            )
            NoorButton(
                text = "Bersihkan Cache Usang",
                onClick = { actions.onPurgeMediaCache() },
                variant = NoorButtonVariant.Secondary,
                leadingIcon = Icons.Rounded.CleaningServices,
            )
        }
        if (snapshot.mediaItems.isEmpty()) {
            NoorStatusPill(text = "Belum ada poster atau video tercache secara lokal.", tone = NoorPillTone.Sage)
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(snapshot.mediaItems, key = { it.id }) { m ->
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = NoorTheme.shapes.md,
                        color = NoorTheme.colors.surfaceContainer,
                        border = BorderStroke(1.dp, NoorTheme.colors.outlineSubtle),
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                val expirySuffix = m.expiresAt?.takeIf { it.isNotBlank() }?.let { "  •  s.d. $it" }.orEmpty()
                                Text(
                                    text = "${m.type}  •  ${m.durationSec} dtk  •  ${m.sizeBytes / 1024} KB$expirySuffix",
                                    style = NoorTheme.typography.portalH2,
                                    color = NoorTheme.colors.onSurface,
                                )
                                Text(
                                    text = "SHA-256: ${m.sha256.take(12)}...",
                                    style = NoorTheme.typography.portalMono,
                                    color = NoorTheme.colors.onSurfaceVariant,
                                )
                            }
                            NoorStatusPill(
                                text = m.status,
                                tone = when (m.status) {
                                    "VERIFIED" -> NoorPillTone.Emerald
                                    "FAILED" -> NoorPillTone.Error
                                    else -> NoorPillTone.Gold
                                },
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DiagnosticsModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions, context: Context) {
    val colors = NoorTheme.colors
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            NoorKpiTile(
                label = "PSS RAM",
                value = "${snapshot.pssMb} MB",
                tone = NoorPillTone.Sage,
                modifier = Modifier.weight(1f),
            )
            NoorKpiTile(
                label = "Storage Bebas",
                value = "${snapshot.freeStorageMb} MB",
                tone = NoorPillTone.Sage,
                modifier = Modifier.weight(1f),
            )
            NoorKpiTile(
                label = "Sumber Jam",
                value = snapshot.clockStatusLabel,
                tone = NoorPillTone.Emerald,
                modifier = Modifier.weight(1f),
            )
            NoorKpiTile(
                label = "Overlay K-04",
                value = if (snapshot.overlayGranted) "AKTIF" else "PERLU IZIN",
                tone = if (snapshot.overlayGranted) NoorPillTone.Emerald else NoorPillTone.Error,
                modifier = Modifier.weight(1f),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            NoorButton(
                text = "Atur Jam Darurat (WIB)",
                onClick = { actions.onOpenEmergencyClock() },
                variant = NoorButtonVariant.Primary,
                leadingIcon = Icons.Rounded.Schedule,
            )
            NoorButton(
                text = "Pengaturan Overlay OS",
                onClick = { NoorSystemSettings.openOverlaySettings(context) },
                variant = NoorButtonVariant.Secondary,
                leadingIcon = Icons.Rounded.SettingsApplications,
            )
        }
        Surface(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            shape = NoorTheme.shapes.md,
            color = colors.surfaceWarm,
            border = BorderStroke(1.dp, colors.outlineSubtle),
        ) {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                items(snapshot.recentLogs.take(40)) { log ->
                    val timeStr = Instant.ofEpochMilli(log.createdAtEpochMs)
                        .atZone(TrustedClock.WIB_ZONE)
                        .format(DateTimeFormatter.ofPattern("dd/MM HH:mm:ss"))
                    Text(
                        text = "[$timeStr][${log.category}] ${log.message}",
                        style = NoorTheme.typography.portalMono,
                        color = colors.onSurfaceVariant,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
private fun TvSystemModulePane(
    appUpdate: AppUpdateUiSnapshot,
    displayResolution: SignageDisplayResolution,
    displayCapability: TvDisplayCapability,
    actions: AdminPanelActions,
    context: Context,
) {
    val colors = NoorTheme.colors
    var refreshNonce by remember { mutableIntStateOf(0) }
    var networkSummary by remember { mutableStateOf(TvNetworkSummary(false, "Memeriksa...", "")) }
    var installedApps by remember { mutableStateOf<List<InstalledTvApp>>(emptyList()) }
    var appIcons by remember { mutableStateOf<Map<String, ImageBitmap>>(emptyMap()) }
    var tvOnlyFilter by remember { mutableStateOf(false) }
    var isLoadingApps by remember { mutableStateOf(true) }
    var statusMessage by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(refreshNonce) {
        isLoadingApps = true
        val (net, apps) = withContext(Dispatchers.IO) {
            NoorSystemSettings.readNetworkSummary(context) to NoorSystemSettings.queryInstalledApps(context)
        }
        networkSummary = net
        installedApps = apps
        isLoadingApps = false

        val loadedIcons = withContext(Dispatchers.IO) {
            apps.mapNotNull { app ->
                NoorSystemSettings.loadAppIconBitmap(context, app, sizePx = 72)?.let { app.packageName to it }
            }.toMap()
        }
        appIcons = loadedIcons
    }

    val filteredApps = remember(installedApps, tvOnlyFilter) {
        if (tvOnlyFilter) installedApps.filter { it.isLeanbackTv } else installedApps
    }
    val appRows = remember(filteredApps) { filteredApps.chunked(3) }
    val tvCount = remember(installedApps) { installedApps.count { it.isLeanbackTv } }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                NoorKpiTile(
                    label = "Jaringan Saat Ini",
                    value = "${networkSummary.transportLabel} • ${networkSummary.detailLabel}",
                    tone = if (networkSummary.isConnected) NoorPillTone.Emerald else NoorPillTone.Error,
                    modifier = Modifier.weight(1f),
                )
                NoorKpiTile(
                    label = "Aplikasi Terpasang",
                    value = "${installedApps.size} aplikasi",
                    tone = NoorPillTone.Sage,
                    modifier = Modifier.weight(1f),
                )
            }
        }

        item {
            OtaUpdateSectionCard(
                appUpdate = appUpdate,
                actions = actions,
                context = context,
            )
        }

        item {
            DisplayResolutionSectionCard(
                selectedResolution = displayResolution,
                capability = displayCapability,
                onSelect = { option ->
                    actions.onSelectDisplayResolution(option)
                    statusMessage = "Resolusi aplikasi signage diatur ke ${option.label}."
                },
            )
        }

        item {
            NoorSectionCard(
                title = "Pintasan Sistem Android TV",
                subtitle = "Kelola Wi-Fi, pengaturan OS, launcher bawaan, dan penyimpanan tanpa mencabut mode kiosk.",
            ) {
                @OptIn(ExperimentalLayoutApi::class)
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    NoorButton(
                        text = "Pengaturan Wi-Fi",
                        onClick = {
                            actions.onUserInteraction()
                            if (!NoorSystemSettings.openWifiSettings(context)) {
                                statusMessage = "Pengaturan Wi-Fi tidak tersedia di firmware TV ini."
                            }
                        },
                        variant = NoorButtonVariant.Primary,
                        leadingIcon = Icons.Rounded.Wifi,
                    )
                    NoorButton(
                        text = "Pengaturan Android TV",
                        onClick = {
                            actions.onUserInteraction()
                            if (!NoorSystemSettings.openAndroidSettings(context)) {
                                statusMessage = "Pengaturan OS tidak dapat dibuka."
                            }
                        },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Settings,
                    )
                    NoorButton(
                        text = "Launcher Bawaan TV",
                        onClick = {
                            actions.onUserInteraction()
                            if (!NoorSystemSettings.openVendorHomeLauncher(context)) {
                                statusMessage = "Launcher bawaan TV tidak ditemukan."
                            }
                        },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Home,
                    )
                    NoorButton(
                        text = "Ganti Default Home",
                        onClick = {
                            actions.onUserInteraction()
                            if (!NoorSystemSettings.openHomeSettings(context)) {
                                statusMessage = "Pengaturan Default Home tidak tersedia."
                            }
                        },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.SettingsApplications,
                    )
                    NoorButton(
                        text = "Aplikasi & Storage",
                        onClick = {
                            actions.onUserInteraction()
                            if (!NoorSystemSettings.openAppAndStorageSettings(context)) {
                                statusMessage = "Pengaturan Aplikasi & Storage tidak tersedia."
                            }
                        },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Storage,
                    )
                }
            }
        }

        if (!statusMessage.isNullOrBlank()) {
            item {
                NoorStatusPill(text = statusMessage!!, tone = NoorPillTone.Gold)
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "App Drawer (Aplikasi Terpasang)",
                    style = NoorTheme.typography.portalH2,
                    color = colors.primaryContainer,
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NoorButton(
                        text = "Semua (${installedApps.size})",
                        onClick = {
                            actions.onUserInteraction()
                            tvOnlyFilter = false
                        },
                        variant = if (!tvOnlyFilter) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Apps,
                    )
                    NoorButton(
                        text = "Aplikasi TV ($tvCount)",
                        onClick = {
                            actions.onUserInteraction()
                            tvOnlyFilter = true
                        },
                        variant = if (tvOnlyFilter) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Tv,
                    )
                    NoorButton(
                        text = "Segarkan",
                        onClick = {
                            actions.onUserInteraction()
                            statusMessage = null
                            refreshNonce++
                        },
                        variant = NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.Refresh,
                    )
                }
            }
        }

        if (isLoadingApps) {
            item {
                NoorStatusPill(text = "Memuat daftar aplikasi TV...", tone = NoorPillTone.Sage)
            }
        } else if (appRows.isEmpty()) {
            item {
                NoorStatusPill(
                    text = "Tidak ada aplikasi lain ditemukan untuk filter ini.",
                    tone = NoorPillTone.Sage,
                )
            }
        } else {
            items(appRows) { rowApps ->
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    for (app in rowApps) {
                        val iconBitmap = appIcons[app.packageName]
                        NoorFocusableCard(
                            modifier = Modifier.weight(1f),
                            containerColor = colors.surfaceContainer,
                            onClick = {
                                actions.onUserInteraction()
                                statusMessage = null
                                if (!NoorSystemSettings.launchInstalledApp(context, app)) {
                                    statusMessage = "Gagal membuka ${app.label}"
                                }
                            },
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 8.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                Box(
                                    modifier = Modifier
                                        .size(38.dp)
                                        .clip(RoundedCornerShape(10.dp))
                                        .background(colors.surfaceWarm),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    if (iconBitmap != null) {
                                        Image(
                                            bitmap = iconBitmap,
                                            contentDescription = app.label,
                                            modifier = Modifier.size(30.dp),
                                        )
                                    } else {
                                        Icon(
                                            imageVector = Icons.Rounded.Apps,
                                            contentDescription = app.label,
                                            tint = colors.primary,
                                            modifier = Modifier.size(22.dp),
                                        )
                                    }
                                }
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = app.label,
                                        style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                                        color = colors.onSurface,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = if (app.isLeanbackTv) "Aplikasi TV" else "Aplikasi Android",
                                        style = NoorTheme.typography.portalLabel,
                                        color = colors.onSurfaceVariant,
                                        maxLines = 1,
                                    )
                                }
                            }
                        }
                    }
                    repeat(3 - rowApps.size) {
                        Spacer(modifier = Modifier.weight(1f))
                    }
                }
            }
        }
    }
}

@Composable
private fun DisplayResolutionSectionCard(
    selectedResolution: SignageDisplayResolution,
    capability: TvDisplayCapability,
    onSelect: (SignageDisplayResolution) -> Unit,
) {
    val colors = NoorTheme.colors
    val effective = if (selectedResolution == SignageDisplayResolution.AUTO) {
        capability.recommended
    } else {
        selectedResolution
    }

    NoorSectionCard(
        title = "Resolusi Tampilan Aplikasi Signage",
        subtitle = "Mengubah resolusi tampilan khusus aplikasi signage ini saja (bukan resolusi TV keseluruhan).",
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NoorStatusPill(
                text = "DIREKOMENDASIKAN TV: ${capability.recommended.label}",
                tone = NoorPillTone.Gold,
            )
            NoorStatusPill(
                text = "Aktif: ${effective.shortLabel}",
                tone = NoorPillTone.Emerald,
            )
        }

        Text(
            text = "Panel TV: ${capability.activeWidthPx}×${capability.activeHeightPx} @ ${capability.activeRefreshHz.toInt()}Hz" +
                " • RAM ${capability.totalRamMb} MB • ${capability.recommendationReason}",
            style = NoorTheme.typography.portalMono,
            color = colors.onSurfaceVariant,
        )

        @OptIn(ExperimentalLayoutApi::class)
        FlowRow(
            horizontalArrangement = Arrangement.spacedBy(10.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            SignageDisplayResolution.entries.forEach { option ->
                val isSelected = selectedResolution == option
                val buttonText = when {
                    option == SignageDisplayResolution.AUTO ->
                        "Otomatis (${capability.recommended.shortLabel})"
                    option == capability.recommended ->
                        "${option.label} ★"
                    else ->
                        option.label
                }
                NoorButton(
                    text = buttonText,
                    onClick = { onSelect(option) },
                    variant = if (isSelected) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                    leadingIcon = if (isSelected) Icons.Rounded.Check else Icons.Rounded.Tv,
                )
            }
        }

        Text(
            text = effective.description,
            style = NoorTheme.typography.portalBody,
            color = colors.onSurfaceVariant,
        )
    }
}

@Composable
private fun OtaUpdateSectionCard(
    appUpdate: AppUpdateUiSnapshot,
    actions: AdminPanelActions,
    context: Context,
) {
    val colors = NoorTheme.colors
    val statusBadge = when (appUpdate.status) {
        AppUpdateStatus.IDLE -> "BELUM DICEK" to NoorPillTone.Sage
        AppUpdateStatus.CHECKING -> "MEMERIKSA..." to NoorPillTone.Sage
        AppUpdateStatus.UP_TO_DATE -> "VERSI TERBARU" to NoorPillTone.Emerald
        AppUpdateStatus.UPDATE_AVAILABLE -> "TERSEDIA v${appUpdate.availableVersionName.orEmpty()}" to NoorPillTone.Gold
        AppUpdateStatus.DOWNLOADING -> "MENGUNDUH ${appUpdate.downloadProgressPct}%" to NoorPillTone.Gold
        AppUpdateStatus.READY_TO_INSTALL -> "SIAP DIPASANG" to NoorPillTone.Emerald
        AppUpdateStatus.ERROR -> "GAGAL" to NoorPillTone.Error
    }
    val sizeLabel = remember(appUpdate.sizeBytes) {
        if (appUpdate.sizeBytes <= 0L) "" else "  •  ${"%.1f".format(Locale.US, appUpdate.sizeBytes / (1024f * 1024f))} MB"
    }

    NoorSectionCard(
        title = "Pembaruan Aplikasi (OTA)",
        subtitle = "Versi terpasang: v${appUpdate.currentVersionName} (build ${appUpdate.currentVersionCode})$sizeLabel",
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NoorStatusPill(text = statusBadge.first, tone = statusBadge.second)
                if (appUpdate.availableVersionCode != null && appUpdate.availableVersionName != null) {
                    Text(
                        text = "Rilis target: v${appUpdate.availableVersionName} (build ${appUpdate.availableVersionCode})",
                        style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                        color = colors.primaryContainer,
                    )
                }
            }

            if (!appUpdate.changelog.isNullOrBlank()) {
                Text(
                    text = "Catatan rilis: ${appUpdate.changelog}",
                    style = NoorTheme.typography.portalBody,
                    color = colors.onSurfaceVariant,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            if (appUpdate.status == AppUpdateStatus.DOWNLOADING) {
                val fraction = (appUpdate.downloadProgressPct / 100f).coerceIn(0.02f, 1f)
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(8.dp)
                        .clip(NoorTheme.shapes.full)
                        .background(colors.surfaceContainerHigh),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth(fraction)
                            .clip(NoorTheme.shapes.full)
                            .background(colors.tertiary),
                    )
                }
            }

            if (!appUpdate.errorMessage.isNullOrBlank()) {
                NoorStatusPill(text = appUpdate.errorMessage, tone = NoorPillTone.Error)
            }

            @OptIn(ExperimentalLayoutApi::class)
            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NoorButton(
                    text = if (appUpdate.status == AppUpdateStatus.CHECKING) "Memeriksa..." else "Periksa Pembaruan",
                    onClick = { actions.onCheckAppUpdate() },
                    enabled = appUpdate.status != AppUpdateStatus.CHECKING && appUpdate.status != AppUpdateStatus.DOWNLOADING,
                    variant = NoorButtonVariant.Secondary,
                    leadingIcon = Icons.Rounded.Refresh,
                )
                if (appUpdate.status == AppUpdateStatus.UPDATE_AVAILABLE ||
                    (appUpdate.status == AppUpdateStatus.ERROR && appUpdate.availableVersionCode != null)
                ) {
                    NoorButton(
                        text = "Unduh Pembaruan",
                        onClick = { actions.onDownloadAppUpdate() },
                        variant = NoorButtonVariant.Primary,
                        leadingIcon = Icons.Rounded.Download,
                    )
                }
                if (appUpdate.status == AppUpdateStatus.READY_TO_INSTALL) {
                    if (!appUpdate.canInstallPackages) {
                        NoorButton(
                            text = "Izinkan Pasang APK",
                            onClick = {
                                actions.onUserInteraction()
                                NoorSystemSettings.openUnknownAppSourcesSettings(context)
                            },
                            variant = NoorButtonVariant.Primary,
                            leadingIcon = Icons.Rounded.Security,
                        )
                    }
                    NoorButton(
                        text = "Pasang Sekarang",
                        onClick = { actions.onInstallDownloadedUpdate() },
                        variant = if (appUpdate.canInstallPackages) NoorButtonVariant.Primary else NoorButtonVariant.Secondary,
                        leadingIcon = Icons.Rounded.SystemUpdate,
                    )
                }
            }
        }
    }
}

@Composable
private fun DemoModeModulePane(snapshot: AdminDashboardSnapshot, actions: AdminPanelActions) {
    val colors = NoorTheme.colors
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        if (snapshot.demoActiveLabel != null) {
            item {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NoorStatusPill(text = "Mode Demo Aktif: ${snapshot.demoActiveLabel}", tone = NoorPillTone.Gold)
                    NoorButton(
                        text = "Hentikan Mode Demo & Kembali Real-Time",
                        onClick = { actions.onStopDemo() },
                        variant = NoorButtonVariant.Danger,
                        leadingIcon = Icons.Rounded.Close,
                    )
                }
            }
        }
        items(DemoScenario.entries) { scenario ->
            NoorFocusableCard(
                onClick = { actions.onStartDemo(scenario) },
                containerColor = colors.surfaceContainer,
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(10.dp))
                            .background(colors.primaryContainer),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.PlayCircle,
                            contentDescription = null,
                            tint = colors.tertiary,
                            modifier = Modifier.size(22.dp),
                        )
                    }
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = scenario.label,
                            style = NoorTheme.typography.portalH2,
                            color = colors.primaryContainer,
                        )
                        Text(
                            text = scenario.description,
                            style = NoorTheme.typography.portalBody,
                            color = colors.onSurfaceVariant,
                        )
                    }
                }
            }
        }
    }
}

private fun formatAdminRupiah(amount: Long): String {
    val symbols = DecimalFormatSymbols(Locale.forLanguageTag("id-ID")).apply {
        groupingSeparator = '.'
        decimalSeparator = ','
    }
    val formatter = DecimalFormat("#,###", symbols)
    val absVal = if (amount < 0) -amount else amount
    val prefix = if (amount < 0) "- Rp " else "Rp "
    return prefix + formatter.format(absVal)
}

private fun updateOffset(
    config: id.masjid.signage.core.prayer.PrayerEngineConfig,
    slot: PrayerSlot,
    value: Int,
): id.masjid.signage.core.prayer.PrayerEngineConfig {
    val o = config.prayerOffsets
    val updated = when (slot) {
        PrayerSlot.SUBUH -> o.copy(subuh = value)
        PrayerSlot.TERBIT -> o.copy(terbit = value)
        PrayerSlot.DHUHA -> o.copy(dhuha = value)
        PrayerSlot.ZUHUR -> o.copy(zuhur = value)
        PrayerSlot.ASAR -> o.copy(asar = value)
        PrayerSlot.MAGRIB -> o.copy(magrib = value)
        PrayerSlot.ISYA -> o.copy(isya = value)
    }
    return config.copy(prayerOffsets = updated)
}

private fun updateSingleIqamah(
    config: id.masjid.signage.core.prayer.PrayerEngineConfig,
    slot: PrayerSlot,
    valueSec: Int,
): id.masjid.signage.core.prayer.PrayerEngineConfig {
    val i = config.phaseDurationsSec.iqamah
    val next = when (slot) {
        PrayerSlot.SUBUH -> i.copy(subuh = valueSec)
        PrayerSlot.ZUHUR -> i.copy(zuhur = valueSec)
        PrayerSlot.ASAR -> i.copy(asar = valueSec)
        PrayerSlot.MAGRIB -> i.copy(magrib = valueSec)
        PrayerSlot.ISYA -> i.copy(isya = valueSec)
        PrayerSlot.TERBIT, PrayerSlot.DHUHA -> i
    }
    return config.copy(phaseDurationsSec = config.phaseDurationsSec.copy(iqamah = next))
}

private fun toggleSlotAudio(
    config: id.masjid.signage.core.prayer.PrayerEngineConfig,
    slot: PrayerSlot,
    toggleTarhim: Boolean,
): id.masjid.signage.core.prayer.PrayerEngineConfig {
    val audio = config.audioSettings
    val flags = if (toggleTarhim) audio.tarhim else audio.beep
    val flipped = when (slot) {
        PrayerSlot.SUBUH -> flags.copy(subuh = !flags.subuh)
        PrayerSlot.ZUHUR -> flags.copy(zuhur = !flags.zuhur)
        PrayerSlot.ASAR -> flags.copy(asar = !flags.asar)
        PrayerSlot.MAGRIB -> flags.copy(magrib = !flags.magrib)
        PrayerSlot.ISYA -> flags.copy(isya = !flags.isya)
        PrayerSlot.TERBIT, PrayerSlot.DHUHA -> flags
    }
    return config.copy(
        audioSettings = if (toggleTarhim) audio.copy(tarhim = flipped) else audio.copy(beep = flipped),
    )
}

private fun shiftHourMinute(hhMm: String, deltaMin: Int): String {
    val parts = hhMm.split(":")
    val total = ((parts.getOrNull(0)?.toIntOrNull() ?: 22) * 60 +
        (parts.getOrNull(1)?.toIntOrNull() ?: 0) + deltaMin)
    val wrapped = ((total % 1440) + 1440) % 1440
    return "%02d:%02d".format(wrapped / 60, wrapped % 60)
}
