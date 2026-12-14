package id.masjid.signage.feature.signage

import android.view.SurfaceView
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Brightness6
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Mosque
import androidx.compose.material.icons.rounded.NightsStay
import androidx.compose.material.icons.rounded.WbSunny
import androidx.compose.material.icons.rounded.WbTwilight
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.Player
import coil3.ImageLoader
import coil3.compose.AsyncImage
import coil3.request.CachePolicy
import coil3.request.ImageRequest
import coil3.request.allowRgb565
import coil3.request.crossfade
import id.masjid.signage.core.database.RunningTextEntity
import id.masjid.signage.core.designsystem.NoorFinanceSummaryRow
import id.masjid.signage.core.designsystem.NoorIslamicOrnamentRule
import id.masjid.signage.core.designsystem.NoorMosqueDomeMark
import id.masjid.signage.core.designsystem.NoorOfficerMedallion
import id.masjid.signage.core.designsystem.NoorPillTone
import id.masjid.signage.core.designsystem.NoorStatusPill
import id.masjid.signage.core.designsystem.NoorTheme
import id.masjid.signage.core.designsystem.R as DesignR
import id.masjid.signage.core.media.SharedExoPlayerHolder
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.HijriCalendar
import id.masjid.signage.core.prayer.PrayerSlot
import id.masjid.signage.core.prayer.ScreenState
import java.io.File
import java.time.ZonedDateTime
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Isolated digital clock tile recomposing strictly every 1 second without re-evaluating sibling panels.
 */
@Composable
fun IsolatedClockCard(
    nowWibProvider: () -> ZonedDateTime,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val now = nowWibProvider()
    val hhMm = "%02d:%02d".format(now.hour, now.minute)
    val ss = "%02d".format(now.second)
    val clockStyle = NoorTheme.typography.tvClock
    val secStyle = NoorTheme.typography.tvClockSeconds

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.lg,
        color = colors.primaryContainer,
        border = BorderStroke(1.5.dp, colors.brassHairline),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Box(
                modifier = Modifier
                    .width(44.dp)
                    .height(2.5.dp)
                    .clip(NoorTheme.shapes.full)
                    .background(colors.tertiary),
            )
            Spacer(modifier = Modifier.height(2.dp))
            Row(verticalAlignment = Alignment.Top) {
                Text(
                    text = hhMm,
                    color = colors.onPrimaryContainer,
                    style = clockStyle,
                    maxLines = 1,
                )
                Spacer(modifier = Modifier.width(4.dp))
                Column(
                    horizontalAlignment = Alignment.Start,
                    modifier = Modifier.padding(top = 4.dp),
                ) {
                    AnimatedContent(
                        targetState = ss,
                        transitionSpec = {
                            (slideIntoContainer(AnimatedContentTransitionScope.SlideDirection.Up, tween(180)) + fadeIn(tween(180)))
                                .togetherWith(
                                    slideOutOfContainer(AnimatedContentTransitionScope.SlideDirection.Up, tween(180)) + fadeOut(tween(180)),
                                )
                        },
                        label = "clockSecondsTick",
                    ) { secValue ->
                        Text(
                            text = secValue,
                            color = colors.tertiary,
                            style = secStyle,
                            maxLines = 1,
                        )
                    }
                    Text(
                        text = "WIB",
                        color = colors.onPrimaryContainer.copy(alpha = 0.72f),
                        style = NoorTheme.typography.tvCaption.copy(fontWeight = FontWeight.Bold),
                        maxLines = 1,
                    )
                }
            }
        }
    }
}

@Composable
fun SignageTopHeaderBar(
    header: SignageHeaderInfo,
    nowWib: ZonedDateTime,
    hijriOffsetDays: Int,
    advanceHijriAtMagrib: Boolean,
    magribTime: java.time.LocalTime?,
    imageLoader: ImageLoader,
    modifier: Modifier = Modifier,
    showInlineClock: Boolean = false,
) {
    val colors = NoorTheme.colors
    val context = LocalContext.current
    val gregorianLabel = remember(nowWib.toLocalDate()) {
        SignageFormatters.formatGregorianLong(nowWib.toLocalDate())
    }
    val hijriLabel = remember(nowWib.toLocalDate(), nowWib.hour, hijriOffsetDays, advanceHijriAtMagrib) {
        HijriCalendar.toHijri(
            gregorianDate = nowWib.toLocalDate(),
            offsetDays = hijriOffsetDays,
            nowTime = nowWib.toLocalTime(),
            magribTime = magribTime,
            advanceAtMagrib = advanceHijriAtMagrib,
        ).formatted()
    }
    val logo = header.logoFile
    val hasCustomLogo = logo != null && logo.exists()

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.lg,
        color = colors.primaryContainer,
        border = BorderStroke(1.5.dp, colors.brassHairline),
    ) {
        Column(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.weight(1f),
                ) {
                    Box(
                        modifier = Modifier
                            .size(42.dp)
                            .clip(NoorTheme.shapes.md)
                            .background(if (hasCustomLogo) colors.surface else colors.emeraldDeep)
                            .border(
                                width = 1.5.dp,
                                color = if (hasCustomLogo) colors.tertiary else colors.tertiary.copy(alpha = 0.72f),
                                shape = NoorTheme.shapes.md,
                            )
                            .padding(if (hasCustomLogo) 3.dp else 0.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (hasCustomLogo) {
                            AsyncImage(
                                model = remember(logo) {
                                    ImageRequest.Builder(context)
                                        .data(logo)
                                        .allowRgb565(true)
                                        .diskCachePolicy(CachePolicy.DISABLED)
                                        .build()
                                },
                                imageLoader = imageLoader,
                                contentDescription = "Logo Masjid",
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.fillMaxSize(),
                            )
                        } else {
                            NoorMosqueDomeMark(size = 28.dp, tint = colors.tertiary)
                        }
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Text(
                                text = header.mosqueName.ifBlank { "Masjid" },
                                color = colors.onPrimaryContainer,
                                style = NoorTheme.typography.tvDisplay,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            if (header.demoActiveLabel != null) {
                                NoorStatusPill(text = "DEMO", tone = NoorPillTone.Gold)
                            }
                        }
                        if (header.address.isNotBlank()) {
                            Text(
                                text = header.address,
                                color = colors.onPrimaryContainer.copy(alpha = 0.80f),
                                style = NoorTheme.typography.portalBody,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                        }
                    }
                }

                Column(
                    horizontalAlignment = Alignment.End,
                    verticalArrangement = Arrangement.spacedBy(2.dp),
                ) {
                    if (showInlineClock) {
                        Text(
                            text = "%02d:%02d:%02d WIB".format(nowWib.hour, nowWib.minute, nowWib.second),
                            color = colors.onPrimaryContainer,
                            style = NoorTheme.typography.tvPrayerTime,
                            maxLines = 1,
                        )
                        Text(
                            text = "$gregorianLabel  •  $hijriLabel",
                            color = colors.tertiary,
                            style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                            maxLines = 1,
                        )
                    } else {
                        Text(
                            text = hijriLabel,
                            color = colors.tertiary,
                            style = NoorTheme.typography.tvBody.copy(fontWeight = FontWeight.Bold),
                            maxLines = 1,
                        )
                        Text(
                            text = gregorianLabel,
                            color = colors.onPrimaryContainer.copy(alpha = 0.86f),
                            style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.Medium),
                            maxLines = 1,
                        )
                    }
                }
            }
            // Architectural brass hairline rule anchoring the header band.
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(2.dp)
                    .background(colors.tertiary.copy(alpha = 0.72f)),
            )
        }
    }
}

@Composable
fun MainDashboardLayout(
    header: SignageHeaderInfo,
    normalState: ScreenState.Normal,
    nowWib: ZonedDateTime,
    hijriOffsetDays: Int,
    advanceHijriAtMagrib: Boolean,
    currentSlide: HeroSlide?,
    runningTexts: List<RunningTextEntity>,
    imageLoader: ImageLoader,
    exoPlayerHolder: SharedExoPlayerHolder,
    onVideoFinished: () -> Unit,
    modifier: Modifier = Modifier,
    slideIndex: Int = 0,
    slideCount: Int = 1,
    slideDurationSec: Int = 18,
    slideDirection: Int = 1,
    maxImageWidthPx: Int = 1280,
    maxImageHeightPx: Int = 720,
) {
    val colors = NoorTheme.colors
    val schedule = normalState.schedule

    Column(
        modifier = modifier
            .fillMaxSize()
            .background(colors.neutral)
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        SignageTopHeaderBar(
            header = header,
            nowWib = nowWib,
            hijriOffsetDays = hijriOffsetDays,
            advanceHijriAtMagrib = advanceHijriAtMagrib,
            magribTime = schedule.magrib,
            imageLoader = imageLoader,
        )

        // Middle Hero Split Row (left 30% time & special slots rail + right 70% Hero stage).
        Row(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
        ) {
            Column(
                modifier = Modifier
                    .weight(0.30f)
                    .fillMaxHeight(),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                IsolatedClockCard(nowWibProvider = { nowWib })

                NextPrayerCountdownCard(normalState = normalState)

                SpecialPrayerTimesCard(
                    schedule = schedule,
                    modifier = Modifier.weight(1f),
                )
            }

            Surface(
                modifier = Modifier
                    .weight(0.70f)
                    .fillMaxHeight(),
                shape = NoorTheme.shapes.lg,
                color = colors.surface,
                border = BorderStroke(1.2.dp, colors.outlineSubtle),
            ) {
                Box(modifier = Modifier.fillMaxSize()) {
                    AnimatedContent(
                        targetState = currentSlide,
                        modifier = Modifier.fillMaxSize(),
                        contentKey = { it?.stableKey ?: "empty" },
                        transitionSpec = {
                            val dir = if (slideDirection >= 0) {
                                AnimatedContentTransitionScope.SlideDirection.Left
                            } else {
                                AnimatedContentTransitionScope.SlideDirection.Right
                            }
                            (slideIntoContainer(dir, tween(durationMillis = 450)) + fadeIn(tween(durationMillis = 450)))
                                .togetherWith(
                                    slideOutOfContainer(dir, tween(durationMillis = 450)) + fadeOut(tween(durationMillis = 320)),
                                )
                        },
                        label = "heroSlideDirectionalTransition",
                    ) { slide ->
                        when (slide) {
                            is HeroSlide.QuoteSlide -> QuoteHeroView(slide)
                            is HeroSlide.FinanceSummarySlide -> FinanceSummaryHeroView(slide)
                            is HeroSlide.FinanceTransactionsSlide -> FinanceTransactionsHeroView(slide)
                            is HeroSlide.FridayOfficersSlide -> FridayOfficersHeroView(slide)
                            is HeroSlide.MediaImageSlide -> ImageHeroView(
                                file = slide.file,
                                imageLoader = imageLoader,
                                maxWidthPx = maxImageWidthPx,
                                maxHeightPx = maxImageHeightPx,
                            )
                            is HeroSlide.MediaVideoSlide -> VideoHeroView(slide.file, exoPlayerHolder, onVideoFinished)
                            null -> EmptyHeroPlaceholder(header.mosqueName)
                        }
                    }

                    if (slideCount > 1) {
                        HeroSlidePaginationIndicator(
                            slideIndex = slideIndex,
                            slideCount = slideCount,
                            slideKey = currentSlide?.stableKey,
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .padding(top = 10.dp, end = 12.dp),
                        )
                    }
                }
            }
        }

        BottomFardhuPrayerRail(
            schedule = schedule,
            activeSlot = normalState.nextSlot,
            isFriday = normalState.isFriday,
        )

        SmoothRunningTickerBar(
            runningTexts = runningTexts,
            modifier = Modifier
                .height(30.dp)
                .clip(NoorTheme.shapes.md),
        )
    }
}

@Composable
private fun NextPrayerCountdownCard(
    normalState: ScreenState.Normal,
) {
    val colors = NoorTheme.colors
    val totalWindow = normalState.totalWindowToNextSec
    val countdownProgress = if (totalWindow > 0L) {
        (1f - normalState.remainingToNextSec.toFloat() / totalWindow.toFloat()).coerceIn(0.03f, 1f)
    } else {
        0f
    }
    val animatedProgress by animateFloatAsState(
        targetValue = countdownProgress,
        animationSpec = tween(durationMillis = 500),
        label = "menjelangCountdownProgress",
    )

    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.lg,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Column(
            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            NoorStatusPill(
                text = "MENJELANG ${normalState.nextSlotLabel.uppercase()}",
                tone = NoorPillTone.Sage,
            )
            Text(
                text = SignageFormatters.formatCountdownHms(normalState.remainingToNextSec),
                color = colors.primaryContainer,
                style = NoorTheme.typography.tvDisplay.copy(fontFeatureSettings = "tnum"),
                maxLines = 1,
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(6.dp)
                    .clip(NoorTheme.shapes.full)
                    .background(colors.surfaceContainerHigh),
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxHeight()
                        .fillMaxWidth(animatedProgress)
                        .clip(NoorTheme.shapes.full)
                        .background(colors.tertiary),
                )
            }
        }
    }
}

@Composable
private fun SpecialPrayerTimesCard(
    schedule: DailyPrayerSchedule,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val imsak = remember(schedule.subuh) { schedule.subuh.minusMinutes(10) }
    val sourceLabel = when (schedule.source) {
        "MYQURAN" -> "Kemenag RI"
        else -> "Hisab Kemenag"
    }

    Surface(
        modifier = modifier.fillMaxWidth(),
        shape = NoorTheme.shapes.lg,
        color = colors.surface,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 12.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text(
                    text = "WAKTU KHUSUS",
                    style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.Bold),
                    color = colors.primaryContainer,
                )
                NoorStatusPill(text = sourceLabel, tone = NoorPillTone.Sage)
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                SpecialTimeRow("Imsak", SignageFormatters.formatTimeHm(imsak), modifier = Modifier.weight(1f))
                SpecialTimeRow("Terbit (Syuruq)", SignageFormatters.formatTimeHm(schedule.terbit), modifier = Modifier.weight(1f))
                SpecialTimeRow("Dhuha", SignageFormatters.formatTimeHm(schedule.dhuha), modifier = Modifier.weight(1f))
            }
        }
    }
}

@Composable
private fun SpecialTimeRow(
    label: String,
    timeText: String,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(NoorTheme.shapes.sm)
            .background(colors.surfaceWarm)
            .border(1.dp, colors.outlineSubtle, NoorTheme.shapes.sm)
            .padding(horizontal = 10.dp, vertical = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = label,
            style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.SemiBold),
            color = colors.onSurfaceVariant,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        Text(
            text = timeText,
            style = NoorTheme.typography.portalMono.copy(fontSize = 16.sp, fontWeight = FontWeight.Bold),
            color = colors.primaryContainer,
            maxLines = 1,
        )
    }
}

@Composable
private fun BottomFardhuPrayerRail(
    schedule: DailyPrayerSchedule,
    activeSlot: PrayerSlot,
    isFriday: Boolean,
) {
    val colors = NoorTheme.colors
    val slots = remember(schedule, isFriday) {
        listOf(
            PrayerSlot.SUBUH to schedule.subuh,
            PrayerSlot.ZUHUR to schedule.zuhur,
            PrayerSlot.ASAR to schedule.asar,
            PrayerSlot.MAGRIB to schedule.magrib,
            PrayerSlot.ISYA to schedule.isya,
        )
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.sm),
    ) {
        slots.forEach { (slot, time) ->
            val isActive = slot == activeSlot
            val label = if (isFriday && slot == PrayerSlot.ZUHUR) "JUMAT" else slot.displayName.uppercase()
            val bg = if (isActive) colors.primaryContainer else colors.surface
            val labelColor = if (isActive) colors.tertiary else colors.onSurfaceVariant
            val timeColor = if (isActive) colors.onPrimaryContainer else colors.onSurface
            val border = if (isActive) BorderStroke(2.5.dp, colors.tertiary) else BorderStroke(1.dp, colors.outlineSubtle)
            val cardShape = if (isActive) NoorTheme.shapes.xl else NoorTheme.shapes.lg

            Surface(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 72.dp),
                shape = cardShape,
                color = bg,
                border = border,
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 72.dp)
                        .clip(cardShape),
                ) {
                    Column(
                        modifier = Modifier
                            .align(Alignment.Center)
                            .fillMaxWidth()
                            .padding(vertical = 5.dp, horizontal = 8.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.Center,
                    ) {
                        if (isActive) {
                            Box(
                                modifier = Modifier
                                    .width(34.dp)
                                    .height(3.dp)
                                    .clip(NoorTheme.shapes.full)
                                    .background(colors.tertiary),
                            )
                            Spacer(modifier = Modifier.height(2.dp))
                        }
                        Text(
                            text = label,
                            color = labelColor,
                            style = NoorTheme.typography.tvPrayerName,
                            maxLines = 1,
                        )
                        Text(
                            text = SignageFormatters.formatTimeHm(time),
                            color = timeColor,
                            style = NoorTheme.typography.tvPrayerTimeLarge,
                            maxLines = 1,
                        )
                    }
                }
            }
        }
    }
}

internal fun prayerSlotIconRes(slot: PrayerSlot): Int = when (slot) {
    PrayerSlot.SUBUH -> DesignR.drawable.ic_fa_cloud_sun
    PrayerSlot.TERBIT -> DesignR.drawable.ic_fa_sun
    PrayerSlot.DHUHA -> DesignR.drawable.ic_fa_sun
    PrayerSlot.ZUHUR -> DesignR.drawable.ic_fa_sun
    PrayerSlot.ASAR -> DesignR.drawable.ic_fa_cloud
    PrayerSlot.MAGRIB -> DesignR.drawable.ic_fa_cloud_moon
    PrayerSlot.ISYA -> DesignR.drawable.ic_fa_star_and_crescent
}

@Composable
private fun HeroSlidePaginationIndicator(
    slideIndex: Int,
    slideCount: Int,
    slideKey: String?,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    val indicatorAlpha = remember { Animatable(0f) }

    LaunchedEffect(slideIndex, slideKey) {
        indicatorAlpha.animateTo(1f, tween(durationMillis = 200))
        delay(2_200L)
        indicatorAlpha.animateTo(0f, tween(durationMillis = 450))
    }

    if (indicatorAlpha.value <= 0.01f) return

    Surface(
        modifier = modifier.graphicsLayer { alpha = indicatorAlpha.value },
        shape = NoorTheme.shapes.full,
        color = colors.surfaceWarm.copy(alpha = 0.92f),
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            val visibleDotCount = slideCount.coerceAtMost(8)
            for (idx in 0 until visibleDotCount) {
                val isActive = idx == (slideIndex % visibleDotCount)
                Box(
                    modifier = Modifier
                        .width(if (isActive) 18.dp else 7.dp)
                        .height(4.dp)
                        .clip(NoorTheme.shapes.full)
                        .background(if (isActive) colors.primary else colors.primary.copy(alpha = 0.25f)),
                )
            }
            Text(
                text = "${(slideIndex % slideCount) + 1}/$slideCount",
                style = NoorTheme.typography.portalLabel,
                color = colors.primaryContainer,
            )
        }
    }
}

@Composable
private fun QuoteHeroView(slide: HeroSlide.QuoteSlide) {
    val colors = NoorTheme.colors
    val lengthScale = if (slide.text.length > 140) 0.92f else 1.02f
    val quoteStyle = NoorTheme.typography.tvDisplay.copy(
        fontSize = NoorTheme.typography.tvDisplay.fontSize * lengthScale,
        lineHeight = NoorTheme.typography.tvDisplay.lineHeight * (lengthScale * 1.08f),
        fontStyle = FontStyle.Italic,
    )
    val sourceStyle = NoorTheme.typography.tvHeroTitle.copy(
        fontWeight = FontWeight.Bold,
    )

    Box(
        modifier = Modifier.fillMaxSize(),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 22.dp, vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            NoorStatusPill(text = "MUTIARA & HADITS", tone = NoorPillTone.Sage)

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .padding(horizontal = NoorTheme.spacing.md),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.Center,
            ) {
                NoorIslamicOrnamentRule(modifier = Modifier.fillMaxWidth(0.55f))
                Spacer(modifier = Modifier.height(10.dp))
                Text(
                    text = "\"${slide.text}\"",
                    style = quoteStyle,
                    color = colors.onSurface,
                    textAlign = TextAlign.Center,
                    maxLines = 5,
                    overflow = TextOverflow.Ellipsis,
                )
                Spacer(modifier = Modifier.height(10.dp))
                NoorIslamicOrnamentRule(modifier = Modifier.fillMaxWidth(0.55f))
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = slide.source,
                    style = sourceStyle,
                    color = colors.primary,
                    textAlign = TextAlign.Center,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun FinanceHeroHeader(
    title: String,
    periodLabel: String,
) {
    val colors = NoorTheme.colors
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        NoorStatusPill(text = "LAPORAN KAS MASJID", tone = NoorPillTone.Sage)
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(
                text = title,
                style = NoorTheme.typography.tvDisplay,
                color = colors.primaryContainer,
                modifier = Modifier.weight(1f),
            )
            Surface(
                shape = NoorTheme.shapes.md,
                color = colors.surfaceWarm,
                border = BorderStroke(1.dp, colors.outlineSubtle),
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "PERIODE",
                        style = NoorTheme.typography.portalLabel,
                        color = colors.onSurfaceVariant,
                    )
                    Text(
                        text = periodLabel,
                        style = NoorTheme.typography.portalMono,
                        color = colors.primaryContainer,
                    )
                }
            }
        }
    }
}

@Composable
private fun FinanceSummaryHeroView(slide: HeroSlide.FinanceSummarySlide) {
    val colors = NoorTheme.colors
    val rowProgress = remember(slide) { List(4) { Animatable(0f) } }

    LaunchedEffect(slide) {
        rowProgress.forEachIndexed { idx, anim ->
            launch {
                delay(idx * 55L)
                anim.animateTo(1f, tween(durationMillis = 280))
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        FinanceHeroHeader(
            title = "Ringkasan Laporan",
            periodLabel = slide.periodLabel,
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            NoorFinanceSummaryRow(
                label = "Saldo awal",
                formattedAmount = SignageFormatters.formatRupiah(slide.openingBalance),
                verticalPadding = 6.dp,
                modifier = Modifier
                    .weight(1f)
                    .graphicsLayer {
                        val p = rowProgress[0].value
                        alpha = p
                        translationY = (1f - p) * 12f
                    },
            )
            NoorFinanceSummaryRow(
                label = "Pemasukan",
                formattedAmount = "+ ${SignageFormatters.formatRupiah(slide.totalIncome)}",
                amountColor = colors.primary,
                verticalPadding = 6.dp,
                modifier = Modifier
                    .weight(1f)
                    .graphicsLayer {
                        val p = rowProgress[1].value
                        alpha = p
                        translationY = (1f - p) * 12f
                    },
            )
            NoorFinanceSummaryRow(
                label = "Pengeluaran",
                formattedAmount = "- ${SignageFormatters.formatRupiah(slide.totalExpense)}",
                amountColor = colors.error,
                verticalPadding = 6.dp,
                modifier = Modifier
                    .weight(1f)
                    .graphicsLayer {
                        val p = rowProgress[2].value
                        alpha = p
                        translationY = (1f - p) * 12f
                    },
            )
            NoorFinanceSummaryRow(
                label = "Saldo akhir",
                formattedAmount = SignageFormatters.formatRupiah(slide.closingBalance),
                highlighted = true,
                verticalPadding = 6.dp,
                modifier = Modifier
                    .weight(1f)
                    .graphicsLayer {
                        val p = rowProgress[3].value
                        alpha = p
                        translationY = (1f - p) * 12f
                    },
            )
        }

        if (slide.isAutoRolledOver) {
            Text(
                text = "Saldo awal pekan baru diteruskan otomatis dari penutupan pekan lalu.",
                style = NoorTheme.typography.portalLabel,
                color = colors.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        } else {
            Spacer(modifier = Modifier.height(2.dp))
        }
    }
}

@Composable
private fun FinanceTransactionsHeroView(slide: HeroSlide.FinanceTransactionsSlide) {
    val colors = NoorTheme.colors
    val pages = remember(slide.transactions) {
        slide.transactions.chunked(4).ifEmpty { listOf(emptyList()) }
    }
    var currentPage by remember(slide.transactions) { mutableIntStateOf(0) }

    LaunchedEffect(pages.size) {
        if (pages.size <= 1) return@LaunchedEffect
        while (true) {
            delay(4_500L)
            currentPage = (currentPage + 1) % pages.size
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        FinanceHeroHeader(
            title = "Rincian Keuangan",
            periodLabel = slide.periodLabel,
        )

        Surface(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
            shape = NoorTheme.shapes.md,
            color = colors.surfaceContainer,
            border = BorderStroke(1.dp, colors.outlineSubtle),
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 12.dp, vertical = 8.dp),
                verticalArrangement = Arrangement.spacedBy(5.dp),
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(NoorTheme.shapes.sm)
                        .background(colors.primaryContainer)
                        .padding(horizontal = 10.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text("KETERANGAN", style = NoorTheme.typography.portalLabel, color = colors.onPrimaryContainer, modifier = Modifier.weight(2.2f))
                    Text("TANGGAL", style = NoorTheme.typography.portalLabel, color = colors.onPrimaryContainer, modifier = Modifier.weight(1f))
                    Text("NOMINAL", style = NoorTheme.typography.portalLabel, color = colors.tertiary, textAlign = TextAlign.End, modifier = Modifier.weight(1.2f))
                }

                AnimatedContent(
                    targetState = currentPage.coerceIn(0, pages.lastIndex),
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                    transitionSpec = {
                        (slideIntoContainer(AnimatedContentTransitionScope.SlideDirection.Up, tween(350)) + fadeIn(tween(350)))
                            .togetherWith(
                                slideOutOfContainer(AnimatedContentTransitionScope.SlideDirection.Up, tween(350)) + fadeOut(tween(250)),
                            )
                    },
                    label = "financeTransactionsPageScroll",
                ) { pageIdx ->
                    val pageItems = pages[pageIdx]
                    val rowAnims = remember(pageIdx, pageItems) { List(pageItems.size) { Animatable(0f) } }
                    LaunchedEffect(pageIdx, pageItems) {
                        rowAnims.forEachIndexed { i, anim ->
                            launch {
                                delay(i * 50L)
                                anim.animateTo(1f, tween(240))
                            }
                        }
                    }

                    Column(
                        modifier = Modifier.fillMaxWidth(),
                        verticalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        pageItems.forEachIndexed { idx, tx ->
                            val isIncome = tx.type.equals("IN", ignoreCase = true)
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .graphicsLayer {
                                        val p = rowAnims.getOrNull(idx)?.value ?: 1f
                                        alpha = p
                                        translationY = (1f - p) * 10f
                                    }
                                    .clip(NoorTheme.shapes.sm)
                                    .background(if (idx % 2 == 0) colors.surface else colors.surfaceWarm)
                                    .padding(horizontal = 10.dp, vertical = 4.dp),
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text(
                                    text = tx.title,
                                    style = NoorTheme.typography.portalBody.copy(fontWeight = FontWeight.SemiBold),
                                    color = colors.onSurface,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.weight(2.2f),
                                )
                                Text(
                                    text = SignageFormatters.formatShortDateIso(tx.date),
                                    style = NoorTheme.typography.portalLabel,
                                    color = colors.onSurfaceVariant,
                                    maxLines = 1,
                                    modifier = Modifier.weight(1f),
                                )
                                Text(
                                    text = "${if (isIncome) "+ " else "- "}${SignageFormatters.formatRupiah(tx.amount)}",
                                    style = NoorTheme.typography.portalMono,
                                    color = if (isIncome) colors.primary else colors.error,
                                    textAlign = TextAlign.End,
                                    maxLines = 1,
                                    modifier = Modifier.weight(1.2f),
                                )
                            }
                        }
                    }
                }

                HorizontalDivider(color = colors.outlineSubtle)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Total ${slide.transactions.size} transaksi tercatat pekan ini",
                        style = NoorTheme.typography.portalLabel,
                        color = colors.onSurfaceVariant,
                    )
                    Text(
                        text = if (pages.size > 1) {
                            "Halaman ${currentPage + 1} / ${pages.size} (Otomatis bergulir)"
                        } else {
                            "Halaman 1 / 1"
                        },
                        style = NoorTheme.typography.portalLabel.copy(fontWeight = FontWeight.SemiBold),
                        color = colors.primary,
                    )
                }
            }
        }
    }
}

@Composable
private fun FridayOfficersHeroView(slide: HeroSlide.FridayOfficersSlide) {
    val colors = NoorTheme.colors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 18.dp, vertical = 12.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.SpaceBetween,
    ) {
        NoorStatusPill(text = "INFORMASI SHOLAT JUMAT", tone = NoorPillTone.Sage)

        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = slide.fridayDateLabel,
                style = NoorTheme.typography.tvDisplay,
                color = colors.primaryContainer,
                textAlign = TextAlign.Center,
            )
            Text(
                text = slide.hijriLabel,
                style = NoorTheme.typography.portalH2,
                color = colors.primary,
                textAlign = TextAlign.Center,
            )
            Spacer(modifier = Modifier.height(4.dp))
            NoorIslamicOrnamentRule(modifier = Modifier.fillMaxWidth(0.5f))
        }

        // Balanced 2-column architectural officer showcase suited for 16:9 TV hero panel.
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(NoorTheme.spacing.md),
        ) {
            OfficerShowcaseCard(
                roleHeader = "KHATIB & IMAM",
                personName = slide.imamKhatib,
                iconRes = DesignR.drawable.icon_imam_jumat_m3,
                modifier = Modifier.weight(1f),
            )
            OfficerShowcaseCard(
                roleHeader = "MUADZIN",
                personName = slide.muadzin,
                iconRes = DesignR.drawable.icon_muadzin_jumat_m3,
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun OfficerShowcaseCard(
    roleHeader: String,
    personName: String,
    iconRes: Int,
    modifier: Modifier = Modifier,
) {
    val colors = NoorTheme.colors
    Surface(
        modifier = modifier,
        shape = NoorTheme.shapes.lg,
        color = colors.surfaceContainer,
        border = BorderStroke(1.dp, colors.outlineSubtle),
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 12.dp, vertical = 10.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            NoorOfficerMedallion(
                drawableRes = iconRes,
                contentDescription = roleHeader,
                size = 60.dp,
            )
            NoorStatusPill(text = roleHeader, tone = NoorPillTone.Emerald)
            Text(
                text = personName.ifBlank { "Belum ditetapkan" },
                style = NoorTheme.typography.tvHeroTitle,
                color = colors.onSurface,
                textAlign = TextAlign.Center,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun ImageHeroView(
    file: File,
    imageLoader: ImageLoader,
    maxWidthPx: Int = 1280,
    maxHeightPx: Int = 720,
) {
    val context = LocalContext.current
    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(NoorTheme.colors.surface),
        contentAlignment = Alignment.Center,
    ) {
        AsyncImage(
            model = remember(file, maxWidthPx, maxHeightPx) {
                ImageRequest.Builder(context)
                    .data(file)
                    .size(maxWidthPx, maxHeightPx)
                    .allowRgb565(maxWidthPx <= 1280)
                    .diskCachePolicy(CachePolicy.DISABLED)
                    .crossfade(true)
                    .build()
            },
            imageLoader = imageLoader,
            contentDescription = "Poster Informasi Masjid",
            contentScale = ContentScale.Fit,
            modifier = Modifier.fillMaxSize(),
        )
    }
}

@Composable
private fun VideoHeroView(
    file: File,
    exoPlayerHolder: SharedExoPlayerHolder,
    onVideoFinished: () -> Unit,
) {
    val context = LocalContext.current
    val player = remember(exoPlayerHolder) { exoPlayerHolder.obtain(context) }

    DisposableEffect(file, player) {
        val listener = object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED) {
                    onVideoFinished()
                }
            }
        }
        player.addListener(listener)
        exoPlayerHolder.playLocalFile(context, file, repeatOne = false, muted = true)

        onDispose {
            player.removeListener(listener)
            exoPlayerHolder.stopAndClear()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black),
        contentAlignment = Alignment.Center,
    ) {
        AndroidView(
            factory = { ctx ->
                SurfaceView(ctx).also { sv -> player.setVideoSurfaceView(sv) }
            },
            update = { sv -> player.setVideoSurfaceView(sv) },
            onRelease = { sv -> player.clearVideoSurfaceView(sv) },
            modifier = Modifier.fillMaxSize(),
        )
    }
}

@Composable
private fun EmptyHeroPlaceholder(mosqueName: String) {
    val colors = NoorTheme.colors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(NoorTheme.spacing.xl),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        Box(
            modifier = Modifier
                .size(92.dp)
                .clip(NoorTheme.shapes.full)
                .background(colors.primaryContainer)
                .border(2.dp, colors.tertiary, NoorTheme.shapes.full),
            contentAlignment = Alignment.Center,
        ) {
            NoorMosqueDomeMark(size = 54.dp, tint = colors.tertiary)
        }
        Spacer(modifier = Modifier.height(16.dp))
        Text(
            text = mosqueName.ifBlank { "Selamat Datang" },
            style = NoorTheme.typography.tvDisplay,
            color = colors.primaryContainer,
            textAlign = TextAlign.Center,
        )
        Spacer(modifier = Modifier.height(10.dp))
        NoorIslamicOrnamentRule(modifier = Modifier.fillMaxWidth(0.42f))
        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = "Jaga Kebersihan, Kerapihan, dan Kekhusyukan Masjid",
            style = NoorTheme.typography.tvBody,
            color = colors.onSurfaceVariant,
            textAlign = TextAlign.Center,
        )
    }
}
