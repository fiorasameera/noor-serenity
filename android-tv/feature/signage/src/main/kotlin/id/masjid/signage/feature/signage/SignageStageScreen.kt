package id.masjid.signage.feature.signage

import android.content.Context
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import coil3.ImageLoader
import coil3.memory.MemoryCache
import coil3.request.CachePolicy
import id.masjid.signage.core.database.RunningTextEntity
import id.masjid.signage.core.media.SharedExoPlayerHolder
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.PrayerSlot
import id.masjid.signage.core.prayer.ScreenState
import java.time.ZonedDateTime
import kotlinx.coroutines.delay

/**
 * Configures Coil 3 memory cache strictly <= 16 MB with disk cache disabled because every slide
 * image is already cached locally via SHA-256 verification (Plan 4.11 PSS < 120 MB budget).
 */
fun createLowRamSignageImageLoader(context: Context): ImageLoader {
    return ImageLoader.Builder(context.applicationContext)
        .memoryCache {
            MemoryCache.Builder()
                .maxSizeBytes(16L * 1024L * 1024L)
                .build()
        }
        .diskCachePolicy(CachePolicy.DISABLED)
        .build()
}

private enum class PhaseGroup {
    NORMAL,
    PRE_ADHAN,
    ADHAN,
    PRE_IQAMAH,
    PRAYER,
    KHUTBAH,
}

@Composable
fun SignageStageScreen(
    header: SignageHeaderInfo,
    screenState: ScreenState,
    nowWib: ZonedDateTime,
    todaySchedule: DailyPrayerSchedule,
    hijriOffsetDays: Int,
    advanceHijriAtMagrib: Boolean,
    heroDeck: List<HeroSlide>,
    slideIntervalSec: Int,
    runningTexts: List<RunningTextEntity>,
    activeQuotesCallout: Pair<String, String>,
    exoPlayerHolder: SharedExoPlayerHolder,
    imageLoader: ImageLoader,
    onPlayTarhim: () -> Unit,
    onPlayBeep: () -> Unit,
    onStopAudio: () -> Unit,
    modifier: Modifier = Modifier,
    manualSlideStepDelta: Int = 0,
    manualSlideStepNonce: Int = 0,
    maxImageWidthPx: Int = 1280,
    maxImageHeightPx: Int = 720,
) {
    val audioTriggerState = remember { PrayerAudioTriggerState() }
    var slideIndex by remember { mutableIntStateOf(0) }
    var lastSlideDirection by remember { mutableIntStateOf(1) }

    LaunchedEffect(manualSlideStepNonce) {
        if (manualSlideStepNonce > 0 && heroDeck.isNotEmpty()) {
            val size = heroDeck.size
            lastSlideDirection = if (manualSlideStepDelta < 0) -1 else 1
            slideIndex = ((slideIndex + manualSlideStepDelta) % size + size) % size
        }
    }

    val clampedSlideIndex = if (heroDeck.isEmpty()) 0 else slideIndex % heroDeck.size
    val currentSlide = heroDeck.getOrNull(clampedSlideIndex)
    val currentSlideDurationSec = remember(currentSlide, slideIntervalSec) {
        when (val s = currentSlide) {
            is HeroSlide.MediaImageSlide -> s.durationSec.coerceIn(5, 120)
            is HeroSlide.FinanceTransactionsSlide -> {
                val pages = ((s.transactions.size + 3) / 4).coerceAtLeast(1)
                maxOf(slideIntervalSec.coerceIn(10, 60), pages * 5)
            }
            else -> slideIntervalSec.coerceIn(10, 60)
        }
    }

    val phaseGroup = when (screenState) {
        is ScreenState.Normal -> PhaseGroup.NORMAL
        is ScreenState.PreAdhan -> PhaseGroup.PRE_ADHAN
        is ScreenState.Adhan -> PhaseGroup.ADHAN
        is ScreenState.PreIqamah -> PhaseGroup.PRE_IQAMAH
        is ScreenState.Prayer -> PhaseGroup.PRAYER
        is ScreenState.KhutbahQuiet -> PhaseGroup.KHUTBAH
        is ScreenState.Standby -> PhaseGroup.PRAYER
    }

    // Trigger Tarhim & Beep audio strictly once per transition key and release video hardware codec outside Normal.
    LaunchedEffect(screenState) {
        if (screenState !is ScreenState.Normal) {
            exoPlayerHolder.release()
        }
        audioTriggerState.evaluateTransition(
            state = screenState,
            dateIso = nowWib.toLocalDate().toString(),
            onPlayTarhim = onPlayTarhim,
            onPlayBeep = onPlayBeep,
            onStopAudio = onStopAudio,
        )
    }

    // Rotate Hero slides only while on Normal Dashboard; Video slides advance on playback completion.
    LaunchedEffect(phaseGroup, clampedSlideIndex, heroDeck.size, slideIntervalSec, manualSlideStepNonce) {
        if (phaseGroup != PhaseGroup.NORMAL || heroDeck.size <= 1) return@LaunchedEffect
        val slide = heroDeck[clampedSlideIndex]
        if (slide is HeroSlide.MediaVideoSlide) {
            // Hard safety timeout (5 min) prevents stuck deck if a corrupted MP4 fails to emit STATE_ENDED.
            delay(300_000L)
            lastSlideDirection = 1
            slideIndex = (clampedSlideIndex + 1) % heroDeck.size
        } else {
            delay(currentSlideDurationSec.toLong() * 1_000L)
            lastSlideDirection = 1
            slideIndex = (clampedSlideIndex + 1) % heroDeck.size
        }
    }

    Crossfade(
        targetState = phaseGroup,
        animationSpec = tween(durationMillis = 600),
        modifier = modifier,
        label = "prayerPhaseCrossfade",
    ) { targetPhase ->
        when (targetPhase) {
            PhaseGroup.NORMAL -> {
                val normal = screenState as? ScreenState.Normal ?: ScreenState.Normal(
                    nextSlot = PrayerSlot.SUBUH,
                    nextSlotLabel = PrayerSlot.SUBUH.displayName,
                    remainingToNextSec = 0L,
                    isFriday = false,
                    schedule = todaySchedule,
                )
                MainDashboardLayout(
                    header = header,
                    normalState = normal,
                    nowWib = nowWib,
                    hijriOffsetDays = hijriOffsetDays,
                    advanceHijriAtMagrib = advanceHijriAtMagrib,
                    currentSlide = currentSlide,
                    runningTexts = runningTexts,
                    imageLoader = imageLoader,
                    exoPlayerHolder = exoPlayerHolder,
                    onVideoFinished = {
                        if (heroDeck.isNotEmpty()) {
                            lastSlideDirection = 1
                            slideIndex = (clampedSlideIndex + 1) % heroDeck.size
                        }
                    },
                    slideIndex = clampedSlideIndex,
                    slideCount = heroDeck.size,
                    slideDurationSec = currentSlideDurationSec,
                    slideDirection = lastSlideDirection,
                    maxImageWidthPx = maxImageWidthPx,
                    maxImageHeightPx = maxImageHeightPx,
                )
            }

            PhaseGroup.PRE_ADHAN -> {
                val preAdhan = screenState as? ScreenState.PreAdhan
                PreCountdownPhaseScreen(
                    header = header,
                    nowWib = nowWib,
                    schedule = todaySchedule,
                    hijriOffsetDays = hijriOffsetDays,
                    advanceHijriAtMagrib = advanceHijriAtMagrib,
                    imageLoader = imageLoader,
                    headlineTop = "MENJELANG ADZAN",
                    slotLabel = preAdhan?.slotLabel ?: PrayerSlot.SUBUH.displayName,
                    remainingSec = preAdhan?.remainingSec ?: 0L,
                    totalSec = preAdhan?.totalSec ?: 300L,
                    calloutText = activeQuotesCallout.first,
                    calloutSource = activeQuotesCallout.second,
                    bottomReminderText = "HARAP TENANG & PERSIAPKAN SHOLAT BERJAMAAH",
                    activeSlot = preAdhan?.slot ?: PrayerSlot.SUBUH,
                )
            }

            PhaseGroup.PRE_IQAMAH -> {
                val preIqamah = screenState as? ScreenState.PreIqamah
                PreCountdownPhaseScreen(
                    header = header,
                    nowWib = nowWib,
                    schedule = todaySchedule,
                    hijriOffsetDays = hijriOffsetDays,
                    advanceHijriAtMagrib = advanceHijriAtMagrib,
                    imageLoader = imageLoader,
                    headlineTop = "MENJELANG IQAMAH",
                    slotLabel = preIqamah?.slotLabel ?: PrayerSlot.ZUHUR.displayName,
                    remainingSec = preIqamah?.remainingSec ?: 0L,
                    totalSec = preIqamah?.totalSec ?: 420L,
                    calloutText = "Luruskan dan rapatkan shaf. Sesungguhnya meluruskan shaf termasuk kesempurnaan sholat.",
                    calloutSource = "HR. Bukhari & Muslim",
                    bottomReminderText = "MOHON TENANG & HENINGKAN NADA DERING PONSEL",
                    activeSlot = preIqamah?.slot ?: PrayerSlot.ZUHUR,
                )
            }

            PhaseGroup.ADHAN -> {
                val adhan = screenState as? ScreenState.Adhan ?: ScreenState.Adhan(
                    slot = PrayerSlot.SUBUH,
                    slotLabel = PrayerSlot.SUBUH.displayName,
                    remainingSec = 0L,
                    totalSec = 210L,
                    triggerKey = "",
                    playBeep = false,
                )
                AdhanPhaseScreen(
                    header = header,
                    adhanState = adhan,
                    nowWib = nowWib,
                    schedule = todaySchedule,
                    hijriOffsetDays = hijriOffsetDays,
                    advanceHijriAtMagrib = advanceHijriAtMagrib,
                    imageLoader = imageLoader,
                )
            }

            PhaseGroup.PRAYER -> {
                val prayer = screenState as? ScreenState.Prayer
                PrayerKhusyukPhaseScreen(
                    mosqueName = header.mosqueName,
                    slotLabel = prayer?.slotLabel ?: "",
                    nowWib = nowWib,
                )
            }

            PhaseGroup.KHUTBAH -> {
                KhutbahQuietPhaseScreen(
                    mosqueName = header.mosqueName,
                    nowWib = nowWib,
                )
            }
        }
    }
}
