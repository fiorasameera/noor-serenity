package id.masjid.signage.tv

import android.os.Build
import android.os.Bundle
import android.os.Debug
import android.os.SystemClock
import android.provider.Settings
import android.view.KeyEvent
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import id.masjid.signage.core.designsystem.NoorButton
import id.masjid.signage.core.designsystem.NoorButtonVariant
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorTheme
import id.masjid.signage.core.designsystem.R as DesignR
import id.masjid.signage.core.designsystem.SignageDisplayResolution
import id.masjid.signage.core.designsystem.TvDisplayModeCandidate
import id.masjid.signage.core.designsystem.computeEffectiveSignageDensity
import id.masjid.signage.core.designsystem.inspectTvDisplayCapability
import id.masjid.signage.core.designsystem.selectPreferredDisplayModeId
import id.masjid.signage.core.media.MediaStorageManager
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.DemoTimeOverride
import id.masjid.signage.core.prayer.MeeusPrayerCalculator
import id.masjid.signage.core.prayer.PhaseResolver
import id.masjid.signage.core.prayer.PrayerEngineConfig
import id.masjid.signage.core.prayer.ScreenState
import id.masjid.signage.core.security.LockoutState
import id.masjid.signage.core.time.ClockConfidence
import id.masjid.signage.feature.admin.AdminDashboardSnapshot
import id.masjid.signage.feature.admin.AdminModule
import id.masjid.signage.feature.admin.AdminPanelActions
import id.masjid.signage.feature.admin.AdminPanelScreen
import id.masjid.signage.feature.admin.AdminPinAuthenticator
import id.masjid.signage.feature.admin.AdminPinPadOverlay
import id.masjid.signage.feature.admin.DemoScenario
import id.masjid.signage.feature.admin.PinCheckOutcome
import id.masjid.signage.feature.admin.SecretTriggerDetector
import id.masjid.signage.feature.setup.CityPreset
import id.masjid.signage.feature.setup.CloudPairingUiState
import id.masjid.signage.feature.setup.EmergencyClockModal
import id.masjid.signage.feature.setup.SetupWizardScreen
import id.masjid.signage.feature.signage.ConnectionIndicator
import id.masjid.signage.feature.signage.HeroDeckBuilder
import id.masjid.signage.feature.signage.SignageHeaderInfo
import id.masjid.signage.feature.signage.SignageStageScreen
import id.masjid.signage.feature.signage.createLowRamSignageImageLoader
import id.masjid.signage.feature.standby.StandbyScreen
import id.masjid.signage.tv.sync.DeviceSessionState
import id.masjid.signage.tv.sync.MosqueConfigMapper
import java.io.File
import java.time.DayOfWeek
import java.time.ZonedDateTime
import kotlin.random.Random
import kotlinx.coroutines.android.awaitFrame
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Dedicated Android TV Signage Activity implementing K-04 Kiosk discipline (immersive screen-on,
 * secret 5x OK trigger, local PIN gate, Setup Wizard, Emergency Clock, and Standby refresh).
 */
class MainActivity : ComponentActivity() {
    private val secretTrigger = SecretTriggerDetector()
    private var lastInteractionElapsedMs by mutableLongStateOf(0L)
    private var showPinOverlay by mutableStateOf(false)
    private var showAdminPanel by mutableStateOf(false)
    private var slideStepDelta by mutableIntStateOf(0)
    private var slideStepNonce by mutableIntStateOf(0)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        applyImmersiveKioskMode()

        val container = (application as SignageApplication).container
        lastInteractionElapsedMs = SystemClock.elapsedRealtime()

        setContent {
            NoorTheme {
                SignageRootHost(
                    container = container,
                    showPinOverlay = showPinOverlay,
                    showAdminPanel = showAdminPanel,
                    lastAdminInteractionElapsedMs = lastInteractionElapsedMs,
                    slideStepDelta = slideStepDelta,
                    slideStepNonce = slideStepNonce,
                    onRequestClosePinOverlay = { showPinOverlay = false },
                    onPinVerified = {
                        showPinOverlay = false
                        showAdminPanel = true
                        lastInteractionElapsedMs = SystemClock.elapsedRealtime()
                    },
                    onReopenAdminPanel = {
                        showPinOverlay = false
                        showAdminPanel = true
                        lastInteractionElapsedMs = SystemClock.elapsedRealtime()
                    },
                    onCloseAdminPanel = { showAdminPanel = false },
                    onAdminInteraction = { lastInteractionElapsedMs = SystemClock.elapsedRealtime() },
                    onApplyWindowDisplayResolution = { effective ->
                        applyWindowDisplayResolution(effective)
                    },
                    onTriggerDailyRecreate = {
                        if (!isFinishing && !isDestroyed) {
                            recreate()
                        }
                    },
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        SignageApplication.isMainActivityVisible = true
        (application as SignageApplication).container.appUpdateManager.refreshInstallPermissionState()
        applyImmersiveKioskMode()
    }

    override fun onPause() {
        SignageApplication.isMainActivityVisible = false
        super.onPause()
    }

    override fun onDestroy() {
        if (isFinishing) {
            val container = (application as SignageApplication).container
            container.exoPlayerHolder.release()
            container.audioController.stopAll()
        }
        super.onDestroy()
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK || event.keyCode == KeyEvent.KEYCODE_ESCAPE) {
            if (event.action == KeyEvent.ACTION_UP && !event.isCanceled) {
                if (showAdminPanel || showPinOverlay) {
                    lastInteractionElapsedMs = SystemClock.elapsedRealtime()
                }
                onBackPressedDispatcher.onBackPressed()
            }
            return true
        }
        if (event.action == KeyEvent.ACTION_UP) {
            if (showAdminPanel || showPinOverlay) {
                lastInteractionElapsedMs = SystemClock.elapsedRealtime()
            } else {
                if (event.keyCode == KeyEvent.KEYCODE_DPAD_RIGHT) {
                    slideStepDelta = 1
                    slideStepNonce++
                } else if (event.keyCode == KeyEvent.KEYCODE_DPAD_LEFT) {
                    slideStepDelta = -1
                    slideStepNonce++
                }
                if (secretTrigger.onKeyUp(event.keyCode, SystemClock.elapsedRealtime())) {
                    showPinOverlay = true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun applyImmersiveKioskMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.systemBarsBehavior =
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        controller.hide(WindowInsetsCompat.Type.systemBars())
    }

    private fun applyWindowDisplayResolution(effectiveResolution: SignageDisplayResolution) {
        runCatching {
            val activeDisplay = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                display
            } else {
                @Suppress("DEPRECATION")
                windowManager.defaultDisplay
            } ?: return
            val currentModeId = activeDisplay.mode.modeId
            val candidates = activeDisplay.supportedModes.map { mode ->
                TvDisplayModeCandidate(
                    modeId = mode.modeId,
                    width = mode.physicalWidth,
                    height = mode.physicalHeight,
                    refreshRateHz = mode.refreshRate,
                )
            }
            val targetId = selectPreferredDisplayModeId(candidates, currentModeId, effectiveResolution) ?: return
            if (window.attributes.preferredDisplayModeId != targetId) {
                window.attributes = window.attributes.apply {
                    preferredDisplayModeId = targetId
                }
            }
        }
    }
}

internal data class DisplayModeCandidate(
    val modeId: Int,
    val width: Int,
    val height: Int,
    val refreshRateHz: Float,
)

internal fun selectPreferred1080pModeId(
    modes: List<DisplayModeCandidate>,
    currentModeId: Int,
): Int? = selectPreferredDisplayModeId(
    modes = modes.map { TvDisplayModeCandidate(it.modeId, it.width, it.height, it.refreshRateHz) },
    currentModeId = currentModeId,
    effectiveResolution = SignageDisplayResolution.RES_1080P,
)

@Composable
private fun SignageRootHost(
    container: SignageAppContainer,
    showPinOverlay: Boolean,
    showAdminPanel: Boolean,
    lastAdminInteractionElapsedMs: Long,
    slideStepDelta: Int,
    slideStepNonce: Int,
    onRequestClosePinOverlay: () -> Unit,
    onPinVerified: () -> Unit,
    onReopenAdminPanel: () -> Unit,
    onCloseAdminPanel: () -> Unit,
    onAdminInteraction: () -> Unit,
    onApplyWindowDisplayResolution: (SignageDisplayResolution) -> Unit,
    onTriggerDailyRecreate: () -> Unit,
) {
    val scope = rememberCoroutineScope()
    val context = androidx.compose.ui.platform.LocalContext.current
    val imageLoader = remember(context) { createLowRamSignageImageLoader(context) }

    val sessionState by container.sessionStore.stateFlow.collectAsState(initial = DeviceSessionState())
    val syncState by container.database.syncStateDao().observe().collectAsState(initial = null)
    val configRows by container.database.mosqueConfigDao().observeAll().collectAsState(initial = emptyList())
    val fridayOfficers by container.database.fridayOfficersDao().observe().collectAsState(initial = null)
    val quotes by container.database.quoteDao().observeAll().collectAsState(initial = emptyList())
    val aiQuoteSchedule by container.database.aiQuoteScheduleDao().observeAll().collectAsState(initial = emptyList())
    val runningTexts by container.database.runningTextDao().observeAll().collectAsState(initial = emptyList())
    val mediaItems by container.database.mediaItemDao().observeAll().collectAsState(initial = emptyList())
    val financeSummary by container.database.financeSummaryDao().observe().collectAsState(initial = null)
    val recentLogs by container.database.eventLogDao().observeRecent(200).collectAsState(initial = emptyList())
    val adminSecurity by container.database.adminSecurityDao().observe().collectAsState(initial = null)
    val isOnline by container.syncEngine.isOnline.collectAsState()
    val clockConfidence by container.trustedClock.confidence.collectAsState()
    val appUpdateState by container.appUpdateManager.state.collectAsState()

    val resolvedSettings = remember(configRows) { MosqueConfigMapper.decodeSections(configRows) }
    val displayCapability = remember(context) { inspectTvDisplayCapability(context) }
    val selectedResolution = SignageDisplayResolution.fromStorageKey(sessionState.displayResolution)
    val effectiveResolution = if (selectedResolution == SignageDisplayResolution.AUTO) {
        displayCapability.recommended
    } else {
        selectedResolution
    }

    LaunchedEffect(effectiveResolution) {
        onApplyWindowDisplayResolution(effectiveResolution)
    }

    var secondTick by remember { mutableIntStateOf(0) }
    var todaySchedule by remember { mutableStateOf<DailyPrayerSchedule?>(null) }
    var tomorrowSchedule by remember { mutableStateOf<DailyPrayerSchedule?>(null) }

    var demoAnchorElapsedMs by remember { mutableLongStateOf(0L) }
    var demoAnchorWib by remember { mutableStateOf<ZonedDateTime?>(null) }
    var demoLabel by remember { mutableStateOf<String?>(null) }
    var lastSelectedAdminModule by remember { mutableStateOf(AdminModule.SYNC) }

    var showEmergencyClockDialog by remember { mutableStateOf(false) }
    var forceOpenSetup by remember { mutableStateOf(false) }
    var cloudPairingState by remember { mutableStateOf(CloudPairingUiState()) }

    var pinVerifying by remember { mutableStateOf(false) }
    var pinError by remember { mutableStateOf<String?>(null) }

    // Single isolated 1-second heartbeat driving live digital clock & phase resolution.
    LaunchedEffect(Unit) {
        while (true) {
            delay(1_000L)
            secondTick++
        }
    }

    // 15s + jitter lightweight ETag Delta Polling loop while paired & onboarded.
    LaunchedEffect(sessionState.pairedMosqueId, sessionState.isOnboardingComplete) {
        if (!sessionState.isOnboardingComplete) return@LaunchedEffect
        container.syncEngine.syncNow(forceFull = false)
        while (true) {
            delay(15_000L + Random.nextLong(0L, 2_000L))
            container.syncEngine.syncNow(forceFull = false)
        }
    }

    // Auto-close Admin panel cleanly after 120 seconds without D-Pad input.
    LaunchedEffect(showAdminPanel, secondTick, lastAdminInteractionElapsedMs) {
        if (showAdminPanel &&
            SystemClock.elapsedRealtime() - lastAdminInteractionElapsedMs > SecretTriggerDetector.ADMIN_IDLE_TIMEOUT_MS
        ) {
            onCloseAdminPanel()
        }
    }

    val isClockSuspect = clockConfidence is ClockConfidence.Suspect

    // Handle Back key across dialogs, Admin panel, Demo Gladi Resik, and Kiosk dashboard.
    BackHandler(enabled = true) {
        when {
            showEmergencyClockDialog && !isClockSuspect -> {
                showEmergencyClockDialog = false
            }

            showPinOverlay -> {
                pinError = null
                onRequestClosePinOverlay()
            }

            showAdminPanel -> {
                onCloseAdminPanel()
            }

            demoAnchorWib != null -> {
                container.audioController.stopAll()
                demoAnchorWib = null
                demoLabel = null
                lastSelectedAdminModule = AdminModule.DEMO
                onReopenAdminPanel()
            }

            forceOpenSetup && sessionState.isOnboardingComplete -> {
                forceOpenSetup = false
                onReopenAdminPanel()
            }

            else -> {
                // Consumed deliberately on live dashboard for Kiosk compliance.
            }
        }
    }

    val realNowWib = remember(secondTick) { container.trustedClock.nowWib() }
    val activeDemoWib = remember(secondTick, demoAnchorWib, demoAnchorElapsedMs) {
        val anchor = demoAnchorWib ?: return@remember null
        val elapsedSec = ((SystemClock.elapsedRealtime() - demoAnchorElapsedMs) / 1_000L).coerceAtLeast(0L)
        anchor.plusSeconds(elapsedSec)
    }
    val effectiveWib = activeDemoWib ?: realNowWib
    val effectiveDate = effectiveWib.toLocalDate()
    val apiTodayRow by container.database.prayerScheduleApiDao()
        .observeByDate(effectiveDate.toString())
        .collectAsState(initial = null)
    val apiTomorrowRow by container.database.prayerScheduleApiDao()
        .observeByDate(effectiveDate.plusDays(1).toString())
        .collectAsState(initial = null)

    LaunchedEffect(effectiveDate, resolvedSettings.prayerConfig, sessionState.prayerSource, apiTodayRow, apiTomorrowRow) {
        todaySchedule = container.syncEngine.resolveDailySchedule(
            date = effectiveDate,
            config = resolvedSettings.prayerConfig,
            prayerSource = sessionState.prayerSource,
        )
        tomorrowSchedule = container.syncEngine.resolveDailySchedule(
            date = effectiveDate.plusDays(1),
            config = resolvedSettings.prayerConfig,
            prayerSource = sessionState.prayerSource,
        )
    }

    val safeTodaySchedule = todaySchedule ?: remember(effectiveDate) {
        MeeusPrayerCalculator.calculate(effectiveDate)
    }
    val safeTomorrowSchedule = tomorrowSchedule ?: remember(effectiveDate) {
        MeeusPrayerCalculator.calculate(effectiveDate.plusDays(1))
    }

    val screenState = remember(effectiveWib, safeTodaySchedule, safeTomorrowSchedule, resolvedSettings.prayerConfig, activeDemoWib) {
        PhaseResolver.resolve(
            nowWib = effectiveWib,
            todaySchedule = safeTodaySchedule,
            tomorrowSchedule = safeTomorrowSchedule,
            config = resolvedSettings.prayerConfig,
            demoOverride = activeDemoWib?.let { DemoTimeOverride(it) },
        )
    }

    // Daily scheduled Activity recreate around 01:00 WIB during Standby to prevent heap fragmentation.
    LaunchedEffect(screenState, realNowWib.toLocalDate(), realNowWib.hour, realNowWib.minute) {
        val todayIso = realNowWib.toLocalDate().toString()
        if (screenState is ScreenState.Standby &&
            realNowWib.hour == 1 &&
            realNowWib.minute in 0..10 &&
            sessionState.lastDailyRecreateIso != todayIso &&
            !showAdminPanel &&
            !showPinOverlay
        ) {
            container.sessionStore.markDailyRecreate(todayIso)
            onTriggerDailyRecreate()
        }
    }

    val needsOnboarding = !sessionState.isOnboardingComplete || forceOpenSetup

    // Poll /deviceBindings every 3s while Setup Wizard Cloud Pairing screen is displaying a code.
    LaunchedEffect(needsOnboarding, cloudPairingState.pairingCode) {
        if (!needsOnboarding || cloudPairingState.pairingCode == null) return@LaunchedEffect
        while (!cloudPairingState.isPaired) {
            delay(3_000L)
            val bound = container.syncEngine.checkDeviceBindingAndSync()
            if (bound != null) {
                cloudPairingState = cloudPairingState.copy(
                    isPaired = true,
                    pairedMosqueId = bound,
                    statusMessage = "Berhasil terhubung ke $bound",
                )
                forceOpenSetup = false
                break
            }
        }
    }

    val activePrayerSlot = remember(effectiveWib.hour, effectiveWib.minute, safeTodaySchedule) {
        HeroDeckBuilder.resolveActivePrayerWindowSlot(effectiveWib.toLocalTime(), safeTodaySchedule)
    }

    val heroDeck = remember(
        effectiveDate,
        activePrayerSlot,
        resolvedSettings.prayerConfig.hijriOffsetDays,
        resolvedSettings.aiQuotesEnabled,
        resolvedSettings.maxActiveAiQuotes,
        quotes,
        aiQuoteSchedule,
        financeSummary,
        resolvedSettings.showFinanceOnTv,
        fridayOfficers,
        mediaItems,
    ) {
        HeroDeckBuilder.buildDeck(
            today = effectiveDate,
            hijriOffsetDays = resolvedSettings.prayerConfig.hijriOffsetDays,
            quotes = quotes,
            financeSummary = financeSummary,
            showFinanceOnTv = resolvedSettings.showFinanceOnTv,
            fridayOfficers = fridayOfficers,
            verifiedMedia = mediaItems,
            aiQuotesEnabled = resolvedSettings.aiQuotesEnabled,
            maxActiveAiQuotes = resolvedSettings.maxActiveAiQuotes,
            activePrayerSlot = activePrayerSlot,
            aiQuoteSchedule = aiQuoteSchedule,
        )
    }

    val headerInfo = remember(resolvedSettings.identity, sessionState.logoLocalPath, isOnline, clockConfidence, demoLabel) {
        val logoFile = sessionState.logoLocalPath.takeIf { it.isNotBlank() }?.let(::File)
        val indicator = when {
            clockConfidence is ClockConfidence.Suspect -> ConnectionIndicator.CLOCK_SUSPECT
            isOnline -> ConnectionIndicator.SYNCED_ONLINE
            else -> ConnectionIndicator.OFFLINE
        }
        SignageHeaderInfo(
            mosqueName = resolvedSettings.identity.name,
            address = resolvedSettings.identity.address,
            logoFile = logoFile,
            connectionIndicator = indicator,
            demoActiveLabel = demoLabel,
        )
    }

    val activeCallout = remember(
        quotes,
        aiQuoteSchedule,
        effectiveDate,
        activePrayerSlot,
        resolvedSettings.aiQuotesEnabled,
        resolvedSettings.maxActiveAiQuotes,
    ) {
        val manual = quotes.firstOrNull { it.active && it.text.isNotBlank() }
        if (manual != null) {
            manual.text to manual.source
        } else {
            val aiFirst = HeroDeckBuilder.selectActiveAiQuotes(
                today = effectiveDate,
                activePrayerSlot = activePrayerSlot,
                aiQuotesEnabled = resolvedSettings.aiQuotesEnabled,
                maxActiveAiQuotes = resolvedSettings.maxActiveAiQuotes,
                aiQuoteSchedule = aiQuoteSchedule,
            ).firstOrNull()
            if (aiFirst != null) aiFirst.text to aiFirst.source
            else "Sebaik-baik amal shalat adalah pada awal waktunya." to "HR. Tirmidzi & Hakim"
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        if (needsOnboarding) {
            SetupWizardScreen(
                cloudState = cloudPairingState,
                defaultMosqueName = "Masjid Royal Campaka",
                defaultAddress = "Perumnas Royal Campaka Purwakarta",
                onRequestNewPairingCode = {
                    scope.launch {
                        cloudPairingState = cloudPairingState.copy(isBusy = true, errorMessage = null)
                        container.syncEngine.generateAndRegisterPairingCode()
                            .onSuccess { code ->
                                cloudPairingState = CloudPairingUiState(
                                    pairingCode = code,
                                    statusMessage = "Menunggu konfirmasi di Web Portal...",
                                    isBusy = false,
                                )
                            }
                            .onFailure { err ->
                                cloudPairingState = cloudPairingState.copy(
                                    isBusy = false,
                                    errorMessage = "Gagal terhubung ke server: ${err.message}",
                                )
                            }
                    }
                },
                onCheckPairingNow = {
                    scope.launch {
                        cloudPairingState = cloudPairingState.copy(isBusy = true, errorMessage = null)
                        val bound = container.syncEngine.checkDeviceBindingAndSync()
                        if (bound != null) {
                            cloudPairingState = cloudPairingState.copy(
                                isBusy = false,
                                isPaired = true,
                                pairedMosqueId = bound,
                            )
                            forceOpenSetup = false
                        } else {
                            cloudPairingState = cloudPairingState.copy(
                                isBusy = false,
                                errorMessage = "Belum dipasangkan. Pastikan kode sudah dimasukkan di Portal DKM.",
                            )
                        }
                    }
                },
                onCompleteLocalSetup = { name: String, addr: String, preset: CityPreset, pinHash: String ->
                    scope.launch {
                        container.syncEngine.completeStandaloneLocalSetup(name, addr, preset, pinHash)
                        forceOpenSetup = false
                    }
                },
            )
        } else {
            BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
                val nativeDensity = LocalDensity.current
                val signageDensity = remember(
                    constraints.maxHeight,
                    nativeDensity.density,
                    nativeDensity.fontScale,
                    effectiveResolution,
                ) {
                    computeEffectiveSignageDensity(
                        windowHeightPx = constraints.maxHeight,
                        nativeDensity = nativeDensity.density,
                        nativeFontScale = nativeDensity.fontScale,
                        effectiveResolution = effectiveResolution,
                    )
                }

                CompositionLocalProvider(LocalDensity provides signageDensity) {
                    Box(modifier = Modifier.fillMaxSize()) {
                        when (val phase = screenState) {
                            is ScreenState.Standby -> {
                                container.audioController.stopAll()
                                container.exoPlayerHolder.release()
                                StandbyScreen(
                                    mosqueName = resolvedSettings.identity.name,
                                    wakeAtTime = phase.wakeAtTime,
                                    nowWib = effectiveWib,
                                    hijriOffsetDays = resolvedSettings.prayerConfig.hijriOffsetDays,
                                    advanceHijriAtMagrib = sessionState.advanceHijriAtMagrib,
                                    magribTime = safeTodaySchedule.magrib,
                                )
                            }

                            else -> {
                                SignageStageScreen(
                                    header = headerInfo,
                                    screenState = phase,
                                    nowWib = effectiveWib,
                                    todaySchedule = safeTodaySchedule,
                                    hijriOffsetDays = resolvedSettings.prayerConfig.hijriOffsetDays,
                                    advanceHijriAtMagrib = sessionState.advanceHijriAtMagrib,
                                    heroDeck = heroDeck,
                                    slideIntervalSec = resolvedSettings.identity.slideIntervalSec,
                                    runningTexts = runningTexts,
                                    activeQuotesCallout = activeCallout,
                                    exoPlayerHolder = container.exoPlayerHolder,
                                    imageLoader = imageLoader,
                                    onPlayTarhim = {
                                        container.audioController.playRawResource(context, DesignR.raw.tarhim)
                                    },
                                    onPlayBeep = {
                                        container.audioController.playRawResource(context, DesignR.raw.beep)
                                    },
                                    onStopAudio = {
                                        container.audioController.stopAll()
                                    },
                                    manualSlideStepDelta = slideStepDelta,
                                    manualSlideStepNonce = slideStepNonce,
                                    maxImageWidthPx = effectiveResolution.maxImageWidthPx,
                                    maxImageHeightPx = effectiveResolution.maxImageHeightPx,
                                )
                            }
                        }

                        if (demoAnchorWib != null && !showAdminPanel && !showPinOverlay) {
                            DemoActiveFloatingBar(
                                demoLabel = demoLabel ?: "Gladi Resik",
                                onStopDemo = {
                                    container.audioController.stopAll()
                                    demoAnchorWib = null
                                    demoLabel = null
                                    lastSelectedAdminModule = AdminModule.DEMO
                                    onReopenAdminPanel()
                                },
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(NoorTheme.spacing.tvSafeMargin),
                            )
                        }
                    }
                }
            }
        }

        if (showAdminPanel) {
            val adminSnapshot = remember(
                syncState,
                resolvedSettings,
                isOnline,
                sessionState,
                fridayOfficers,
                quotes,
                runningTexts,
                mediaItems,
                financeSummary,
                recentLogs,
                clockConfidence,
                demoLabel,
                appUpdateState,
            ) {
                val mem = Debug.MemoryInfo().also { Debug.getMemoryInfo(it) }
                val storage = container.mediaStorageManager.inspectStorage()
                AdminDashboardSnapshot(
                    mosqueId = syncState?.mosqueId ?: sessionState.pairedMosqueId.ifBlank { "LOCAL" },
                    mosqueName = resolvedSettings.identity.name,
                    address = resolvedSettings.identity.address,
                    logoUrl = resolvedSettings.identity.logoUrl,
                    syncVersion = syncState?.localSyncVersion ?: 0L,
                    lastSyncAtEpochMs = syncState?.lastSyncAtEpochMs ?: 0L,
                    lastSyncError = syncState?.lastError,
                    isOnline = isOnline,
                    slideIntervalSec = resolvedSettings.identity.slideIntervalSec,
                    prayerSource = sessionState.prayerSource,
                    myQuranCityId = sessionState.myQuranCityId,
                    showFinanceOnTv = resolvedSettings.showFinanceOnTv,
                    financeCycleMode = resolvedSettings.financeCycleMode,
                    advanceHijriAtMagrib = sessionState.advanceHijriAtMagrib,
                    prayerConfig = resolvedSettings.prayerConfig,
                    fridayOfficers = fridayOfficers,
                    quotes = quotes,
                    runningTexts = runningTexts,
                    mediaItems = mediaItems,
                    financeSummary = financeSummary,
                    recentLogs = recentLogs,
                    pssMb = mem.totalPss / 1024,
                    freeStorageMb = storage.usableBytes / MediaStorageManager.BYTES_PER_MB,
                    clockStatusLabel = clockConfidence.toString().substringBefore('('),
                    overlayGranted = Settings.canDrawOverlays(context),
                    demoActiveLabel = demoLabel,
                    appUpdate = appUpdateState,
                    displayResolution = selectedResolution,
                    displayCapability = displayCapability,
                )
            }

            val adminActions = remember(safeTodaySchedule, resolvedSettings.prayerConfig) {
                object : AdminPanelActions {
                    override fun onTriggerManualSync() {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.syncNow(forceFull = true) }
                    }

                    override fun onCheckAppUpdate() {
                        onAdminInteraction()
                        scope.launch { container.appUpdateManager.checkForUpdates(force = true) }
                    }

                    override fun onDownloadAppUpdate() {
                        onAdminInteraction()
                        scope.launch { container.appUpdateManager.downloadUpdate() }
                    }

                    override fun onInstallDownloadedUpdate() {
                        onAdminInteraction()
                        container.appUpdateManager.launchInstaller()
                    }

                    override fun onSaveIdentity(name: String, address: String) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.saveLocalIdentity(name, address) }
                    }

                    override fun onSavePrayerConfig(
                        config: PrayerEngineConfig,
                        prayerSource: String,
                        advanceHijriAtMagrib: Boolean,
                    ) {
                        onAdminInteraction()
                        scope.launch {
                            container.syncEngine.saveLocalPrayerAndPhaseConfig(
                                config,
                                prayerSource,
                                advanceHijriAtMagrib,
                            )
                        }
                    }

                    override fun onTestBeepAudio() {
                        onAdminInteraction()
                        container.audioController.playRawResource(context, DesignR.raw.beep)
                    }

                    override fun onTestTarhimAudio() {
                        onAdminInteraction()
                        container.audioController.playRawResource(context, DesignR.raw.tarhim)
                    }

                    override fun onSaveFinanceVisibility(showOnTv: Boolean) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.saveLocalFinanceVisibility(showOnTv) }
                    }

                    override fun onSaveFridayOfficers(date: String, imamKhatib: String, muadzin: String, displayRule: String) {
                        onAdminInteraction()
                        scope.launch {
                            container.syncEngine.saveLocalFridayOfficers(date, imamKhatib, muadzin, displayRule)
                        }
                    }

                    override fun onAddLocalQuote(text: String, source: String) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.addLocalQuote(text, source) }
                    }

                    override fun onToggleQuoteActive(id: String, active: Boolean) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.toggleQuoteActive(id, active) }
                    }

                    override fun onDeleteQuote(id: String) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.deleteQuote(id) }
                    }

                    override fun onAddLocalRunningText(text: String) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.addLocalRunningText(text) }
                    }

                    override fun onToggleRunningTextActive(id: String, active: Boolean) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.toggleRunningTextActive(id, active) }
                    }

                    override fun onDeleteRunningText(id: String) {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.deleteRunningText(id) }
                    }

                    override fun onPurgeMediaCache() {
                        onAdminInteraction()
                        scope.launch { container.syncEngine.purgeMediaCacheManually() }
                    }

                    override fun onOpenEmergencyClock() {
                        onAdminInteraction()
                        showEmergencyClockDialog = true
                    }

                    override fun onReopenSetupWizard() {
                        onAdminInteraction()
                        scope.launch {
                            container.sessionStore.reopenOnboarding()
                            cloudPairingState = CloudPairingUiState()
                            forceOpenSetup = true
                            onCloseAdminPanel()
                        }
                    }

                    override fun onStartDemo(scenario: DemoScenario) {
                        onAdminInteraction()
                        val cfg = resolvedSettings.prayerConfig.phaseDurationsSec
                        val baseDate = realNowWib.toLocalDate()
                        val targetSim: ZonedDateTime = when (scenario) {
                            DemoScenario.PRE_ADHAN_TO_ADHAN ->
                                ZonedDateTime.of(baseDate, safeTodaySchedule.subuh.minusSeconds(10), DemoTimeOverride.WIB)

                            DemoScenario.ADHAN ->
                                ZonedDateTime.of(baseDate, safeTodaySchedule.subuh.plusSeconds(2), DemoTimeOverride.WIB)

                            DemoScenario.PRE_IQAMAH_TO_PRAYER -> {
                                val secIntoIqamah = cfg.adhan.toLong() + cfg.iqamah.subuh.toLong() - 10L
                                ZonedDateTime.of(baseDate, safeTodaySchedule.subuh.plusSeconds(secIntoIqamah), DemoTimeOverride.WIB)
                            }

                            DemoScenario.FRIDAY_KHUTBAH -> {
                                val offsetDays = ((DayOfWeek.FRIDAY.value - baseDate.dayOfWeek.value + 7) % 7).toLong()
                                val nextFriday = baseDate.plusDays(offsetDays)
                                val fridaySched = MeeusPrayerCalculator.calculate(nextFriday)
                                ZonedDateTime.of(
                                    nextFriday,
                                    fridaySched.zuhur.plusSeconds(cfg.adhan.toLong() + 5L),
                                    DemoTimeOverride.WIB,
                                )
                            }
                        }
                        demoAnchorElapsedMs = SystemClock.elapsedRealtime()
                        demoAnchorWib = targetSim
                        demoLabel = scenario.label
                        lastSelectedAdminModule = AdminModule.DEMO
                        onCloseAdminPanel()
                    }

                    override fun onStopDemo() {
                        onAdminInteraction()
                        container.audioController.stopAll()
                        demoAnchorWib = null
                        demoLabel = null
                    }

                    override fun onUserInteraction() = onAdminInteraction()

                    override fun onExitAdmin() {
                        onCloseAdminPanel()
                    }

                    override fun onSelectDisplayResolution(resolution: SignageDisplayResolution) {
                        onAdminInteraction()
                        scope.launch { container.sessionStore.updateDisplayResolution(resolution.storageKey) }
                    }
                }
            }

            AdminPanelScreen(
                snapshot = adminSnapshot,
                actions = adminActions,
                initialModule = lastSelectedAdminModule,
                onModuleChanged = { lastSelectedAdminModule = it },
            )
        }

        if (!needsOnboarding && showPinOverlay && !showAdminPanel) {
            val nowMs = container.trustedClock.nowEpochMs()
            val secEntity = adminSecurity
            val currentLockout = LockoutState(
                failedAttempts = secEntity?.failedAttempts ?: 0,
                lockUntilEpochMs = secEntity?.lockUntilEpochMs ?: 0L,
            )
            val remainingSec = if (currentLockout.isLocked(nowMs)) {
                currentLockout.remainingLockSeconds(nowMs)
            } else 0L

            AdminPinPadOverlay(
                isVerifying = pinVerifying,
                errorMessage = pinError,
                lockoutRemainingSec = remainingSec,
                onSubmitPin = { enteredPin ->
                    scope.launch {
                        pinVerifying = true
                        pinError = null
                        val outcome = AdminPinAuthenticator.attemptVerify(
                            pin = enteredPin,
                            storedHash = secEntity?.tvPinHash,
                            currentLockout = currentLockout,
                            nowEpochMs = container.trustedClock.nowEpochMs(),
                            onPersistLockout = { nextLock -> container.syncEngine.persistAdminLockout(nextLock) },
                        )
                        pinVerifying = false
                        when (outcome) {
                            PinCheckOutcome.Verified -> onPinVerified()
                            PinCheckOutcome.NoPinConfigured -> {
                                pinError = "Belum ada PIN admin. Silakan selesaikan Setup terlebih dahulu."
                            }

                            is PinCheckOutcome.WrongPin -> {
                                pinError = "PIN salah (${outcome.remainingAttempts} percobaan tersisa)"
                            }

                            is PinCheckOutcome.LockedOut -> {
                                pinError = "Panel terkunci selama ${outcome.remainingSeconds} detik"
                            }
                        }
                    }
                },
                onDismiss = {
                    pinError = null
                    onRequestClosePinOverlay()
                },
            )
        }

        if (isClockSuspect || showEmergencyClockDialog) {
            EmergencyClockModal(
                initialWib = realNowWib,
                mandatory = isClockSuspect,
                onSaveWibDateTime = { selectedWib ->
                    scope.launch {
                        container.trustedClock.applyManualWibDateTime(selectedWib)
                        container.syncEngine.logEvent("CLOCK", "Jam darurat diatur manual ke $selectedWib")
                        showEmergencyClockDialog = false
                    }
                },
                onDismiss = { showEmergencyClockDialog = false },
            )
        }
    }
}

@Composable
private fun DemoActiveFloatingBar(
    demoLabel: String,
    onStopDemo: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val stopFocus = remember { FocusRequester() }
    LaunchedEffect(demoLabel) {
        awaitFrame()
        runCatching { stopFocus.requestFocus() }
    }

    Surface(
        modifier = modifier,
        shape = NoorTheme.shapes.lg,
        color = colors.primaryContainer.copy(alpha = 0.96f),
        border = BorderStroke(1.5.dp, colors.tertiary),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NoorStatusPill(
                text = "DEMO: $demoLabel",
                tone = NoorPillTone.Gold,
            )
            NoorButton(
                text = "Keluar Demo (BACK / OK)",
                onClick = onStopDemo,
                variant = NoorButtonVariant.Danger,
                modifier = Modifier.focusRequester(stopFocus),
            )
        }
    }
}
