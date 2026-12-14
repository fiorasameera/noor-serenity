package id.masjid.signage.feature.signage

import id.masjid.signage.core.database.AiQuoteScheduleEntity
import id.masjid.signage.core.database.FinanceSummaryEntity
import id.masjid.signage.core.database.FridayOfficersEntity
import id.masjid.signage.core.database.MediaItemEntity
import id.masjid.signage.core.database.QuoteEntity
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.HijriCalendar
import id.masjid.signage.core.prayer.PrayerSlot
import id.masjid.signage.core.prayer.ScreenState
import java.io.File
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

@Serializable
data class FinanceTxPreview(
    val date: String = "",
    val type: String = "IN",
    val title: String = "",
    val amount: Long = 0L,
)

enum class ConnectionIndicator {
    SYNCED_ONLINE,
    OFFLINE,
    CLOCK_SUSPECT,
}

data class SignageHeaderInfo(
    val mosqueName: String,
    val address: String,
    val logoFile: File?,
    val connectionIndicator: ConnectionIndicator,
    val demoActiveLabel: String?,
)

sealed interface HeroSlide {
    val stableKey: String

    data class QuoteSlide(
        val id: String,
        val text: String,
        val source: String,
    ) : HeroSlide {
        override val stableKey: String = "quote_$id"
    }

    data class FinanceSummarySlide(
        val periodLabel: String,
        val openingBalance: Long,
        val totalIncome: Long,
        val totalExpense: Long,
        val closingBalance: Long,
        val isAutoRolledOver: Boolean = false,
    ) : HeroSlide {
        override val stableKey: String = "finance_summary"
    }

    data class FinanceTransactionsSlide(
        val periodLabel: String,
        val totalIncome: Long,
        val totalExpense: Long,
        val transactions: List<FinanceTxPreview>,
    ) : HeroSlide {
        override val stableKey: String = "finance_transactions"
    }

    data class FridayOfficersSlide(
        val fridayDateLabel: String,
        val hijriLabel: String,
        val imamKhatib: String,
        val muadzin: String,
    ) : HeroSlide {
        override val stableKey: String = "friday_officers"
    }

    data class MediaImageSlide(
        val id: String,
        val file: File,
        val durationSec: Int,
    ) : HeroSlide {
        override val stableKey: String = "media_img_$id"
    }

    data class MediaVideoSlide(
        val id: String,
        val file: File,
    ) : HeroSlide {
        override val stableKey: String = "media_vid_$id"
    }
}

object HeroDeckBuilder {
    private val JSON = Json { ignoreUnknownKeys = true; isLenient = true }
    private val ID_DATE_FORMAT = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.forLanguageTag("id-ID"))

    fun resolveActivePrayerWindowSlot(
        nowTime: LocalTime,
        schedule: DailyPrayerSchedule,
    ): PrayerSlot = when {
        !nowTime.isBefore(schedule.isya) -> PrayerSlot.ISYA
        !nowTime.isBefore(schedule.magrib) -> PrayerSlot.MAGRIB
        !nowTime.isBefore(schedule.asar) -> PrayerSlot.ASAR
        !nowTime.isBefore(schedule.zuhur) -> PrayerSlot.ZUHUR
        !nowTime.isBefore(schedule.subuh) -> PrayerSlot.SUBUH
        else -> PrayerSlot.ISYA
    }

    fun selectActiveAiQuotes(
        today: LocalDate,
        activePrayerSlot: PrayerSlot,
        aiQuotesEnabled: Boolean,
        maxActiveAiQuotes: Int,
        aiQuoteSchedule: List<AiQuoteScheduleEntity>,
        excludeNormalizedTexts: Set<String> = emptySet(),
    ): List<AiQuoteScheduleEntity> {
        if (!aiQuotesEnabled || aiQuoteSchedule.isEmpty() || maxActiveAiQuotes <= 0) {
            return emptyList()
        }
        val limit = maxActiveAiQuotes.coerceIn(1, 3)
        val todayIso = today.toString()
        val slotKey = activePrayerSlot.name

        val candidates: List<AiQuoteScheduleEntity> = run {
            val exactTodaySlot = aiQuoteSchedule.filter {
                it.dateIso == todayIso && it.prayerSlot.equals(slotKey, ignoreCase = true)
            }
            if (exactTodaySlot.isNotEmpty()) return@run exactTodaySlot

            val anyToday = aiQuoteSchedule.filter { it.dateIso == todayIso }
            if (anyToday.isNotEmpty()) return@run anyToday

            // Offline fallback (>7 days without internet): recycle most recent cached day's matching slot.
            val latestCachedDate = aiQuoteSchedule.maxOfOrNull { it.dateIso } ?: return@run emptyList()
            val latestSlot = aiQuoteSchedule.filter {
                it.dateIso == latestCachedDate && it.prayerSlot.equals(slotKey, ignoreCase = true)
            }
            if (latestSlot.isNotEmpty()) latestSlot else aiQuoteSchedule.filter { it.dateIso == latestCachedDate }
        }

        val seen = excludeNormalizedTexts.toMutableSet()
        return candidates
            .sortedBy { it.sortOrder }
            .filter { entry ->
                val norm = entry.text.trim().lowercase(Locale.ROOT)
                norm.isNotEmpty() && seen.add(norm)
            }
            .take(limit)
    }

    fun buildDeck(
        today: LocalDate,
        hijriOffsetDays: Int,
        quotes: List<QuoteEntity>,
        financeSummary: FinanceSummaryEntity?,
        showFinanceOnTv: Boolean,
        fridayOfficers: FridayOfficersEntity?,
        verifiedMedia: List<MediaItemEntity>,
        fileExistsChecker: (String) -> Boolean = { path -> File(path).exists() },
        aiQuotesEnabled: Boolean = true,
        maxActiveAiQuotes: Int = 2,
        activePrayerSlot: PrayerSlot = PrayerSlot.SUBUH,
        aiQuoteSchedule: List<AiQuoteScheduleEntity> = emptyList(),
    ): List<HeroSlide> {
        val slides = mutableListOf<HeroSlide>()

        val activeQuotes = quotes.filter { it.active && it.text.isNotBlank() }.take(10)
        val manualNormalized = activeQuotes.map { it.text.trim().lowercase(Locale.ROOT) }.toSet()
        activeQuotes.forEach { q ->
            slides += HeroSlide.QuoteSlide(id = q.id, text = q.text, source = q.source)
        }

        val activeAiQuotes = selectActiveAiQuotes(
            today = today,
            activePrayerSlot = activePrayerSlot,
            aiQuotesEnabled = aiQuotesEnabled,
            maxActiveAiQuotes = maxActiveAiQuotes,
            aiQuoteSchedule = aiQuoteSchedule,
            excludeNormalizedTexts = manualNormalized,
        )
        activeAiQuotes.forEach { ai ->
            slides += HeroSlide.QuoteSlide(id = "ai_${ai.id}", text = ai.text, source = ai.source)
        }

        if (showFinanceOnTv && financeSummary != null) {
            val resolvedFinance = FinanceRolloverCalculator.resolveForToday(today, financeSummary)
            slides += HeroSlide.FinanceSummarySlide(
                periodLabel = resolvedFinance.periodLabel,
                openingBalance = resolvedFinance.openingBalance,
                totalIncome = resolvedFinance.totalIncome,
                totalExpense = resolvedFinance.totalExpense,
                closingBalance = resolvedFinance.closingBalance,
                isAutoRolledOver = resolvedFinance.isAutoRolledOver,
            )
            val txs = if (resolvedFinance.isAutoRolledOver) emptyList() else parseTransactions(financeSummary.recentTransactionsJson)
            if (txs.isNotEmpty()) {
                slides += HeroSlide.FinanceTransactionsSlide(
                    periodLabel = resolvedFinance.periodLabel,
                    totalIncome = resolvedFinance.totalIncome,
                    totalExpense = resolvedFinance.totalExpense,
                    transactions = txs.take(20),
                )
            }
        }

        if (shouldShowFridayOfficers(today, fridayOfficers)) {
            val officer = fridayOfficers!!
            val targetDate = runCatching { LocalDate.parse(officer.date) }.getOrNull() ?: today
            val hijri = HijriCalendar.toHijri(targetDate, offsetDays = hijriOffsetDays).formatted()
            slides += HeroSlide.FridayOfficersSlide(
                fridayDateLabel = targetDate.format(ID_DATE_FORMAT),
                hijriLabel = hijri,
                imamKhatib = officer.imamKhatib,
                muadzin = officer.muadzin,
            )
        }

        verifiedMedia
            .filter {
                it.status == "VERIFIED" &&
                    !it.localPath.isNullOrBlank() &&
                    isMediaActiveForDate(today, it.expiresAt) &&
                    fileExistsChecker(it.localPath!!)
            }
            .sortedBy { it.sortOrder }
            .forEach { item ->
                val file = File(item.localPath!!)
                if (item.type.equals("VIDEO", ignoreCase = true)) {
                    slides += HeroSlide.MediaVideoSlide(id = item.id, file = file)
                } else {
                    slides += HeroSlide.MediaImageSlide(
                        id = item.id,
                        file = file,
                        durationSec = item.durationSec.coerceIn(10, 60),
                    )
                }
            }

        return slides
    }

    internal fun isMediaActiveForDate(today: LocalDate, expiresAt: String?): Boolean {
        val raw = expiresAt?.trim().orEmpty()
        if (raw.isEmpty()) return true
        val expiryDate = runCatching { LocalDate.parse(raw) }.getOrNull() ?: return true
        return !expiryDate.isBefore(today)
    }

    internal fun shouldShowFridayOfficers(today: LocalDate, officer: FridayOfficersEntity?): Boolean {
        if (officer == null) return false
        if (officer.imamKhatib.isBlank() && officer.muadzin.isBlank()) return false

        val officerDate = officer.date.takeIf { it.isNotBlank() }?.let {
            runCatching { LocalDate.parse(it) }.getOrNull()
        }
        if (officerDate != null && officerDate.isBefore(today)) {
            return false
        }

        return when (officer.displayRule.uppercase(Locale.US)) {
            "THU_FRI" -> today.dayOfWeek == DayOfWeek.THURSDAY || today.dayOfWeek == DayOfWeek.FRIDAY
            else -> true
        }
    }

    internal fun parseTransactions(json: String): List<FinanceTxPreview> {
        if (json.isBlank() || json == "[]") return emptyList()
        return runCatching { JSON.decodeFromString<List<FinanceTxPreview>>(json) }.getOrDefault(emptyList())
    }
}

object SignageFormatters {
    private val RUPIAH_SYMBOLS = DecimalFormatSymbols(Locale.forLanguageTag("id-ID")).apply {
        groupingSeparator = '.'
        decimalSeparator = ','
    }
    private val DATE_ID_LONG = DateTimeFormatter.ofPattern("EEEE, d MMMM yyyy", Locale.forLanguageTag("id-ID"))
    private val DATE_ID_SHORT = DateTimeFormatter.ofPattern("d MMM yyyy", Locale.forLanguageTag("id-ID"))
    private val TIME_HH_MM = DateTimeFormatter.ofPattern("HH:mm", Locale.US)

    fun formatRupiah(amount: Long): String {
        val formatter = DecimalFormat("#,###", RUPIAH_SYMBOLS)
        val absVal = if (amount < 0) -amount else amount
        val prefix = if (amount < 0) "- Rp " else "Rp "
        return prefix + formatter.format(absVal)
    }

    fun formatCountdownHms(totalSec: Long): String {
        val clamped = totalSec.coerceAtLeast(0L)
        val h = clamped / 3600L
        val m = (clamped % 3600L) / 60L
        val s = clamped % 60L
        return "%02d:%02d:%02d".format(h, m, s)
    }

    fun formatCountdownMs(totalSec: Long): String {
        val clamped = totalSec.coerceAtLeast(0L)
        val m = clamped / 60L
        val s = clamped % 60L
        return "%02d:%02d".format(m, s)
    }

    fun formatGregorianLong(date: LocalDate): String = date.format(DATE_ID_LONG)

    fun formatShortDateIso(isoDate: String): String {
        val parsed = runCatching { LocalDate.parse(isoDate) }.getOrNull() ?: return isoDate
        return parsed.format(DATE_ID_SHORT)
    }

    fun formatTimeHm(time: LocalTime): String = time.format(TIME_HH_MM)
}

data class ResolvedFinancePeriod(
    val periodLabel: String,
    val openingBalance: Long,
    val totalIncome: Long,
    val totalExpense: Long,
    val closingBalance: Long,
    val isAutoRolledOver: Boolean,
)

/**
 * Implements K-03 Weekly Finance Auto-Rollover: when a new weekly cycle starts on Friday
 * (or Monday) before the treasurer syncs a new transaction, TV rolls the prior closing
 * balance into openingBalance and clears stale weekly income/expense rows automatically.
 */
object FinanceRolloverCalculator {
    private val DATE_PERIOD_SHORT = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.forLanguageTag("id-ID"))

    fun resolveForToday(today: LocalDate, summary: FinanceSummaryEntity): ResolvedFinancePeriod {
        val isCustomRange = summary.cycleMode.equals("CUSTOM_RANGE", ignoreCase = true)
        val storedEnd = summary.periodEnd.takeIf { it.isNotBlank() }?.let {
            runCatching { LocalDate.parse(it) }.getOrNull()
        }
        if (isCustomRange || storedEnd == null || !today.isAfter(storedEnd)) {
            return ResolvedFinancePeriod(
                periodLabel = summary.periodLabel,
                openingBalance = summary.openingBalance,
                totalIncome = summary.totalIncome,
                totalExpense = summary.totalExpense,
                closingBalance = summary.closingBalance,
                isAutoRolledOver = false,
            )
        }

        val anchorDay = if (summary.cycleMode.equals("MONDAY_TO_SUNDAY", ignoreCase = true)) {
            DayOfWeek.MONDAY
        } else {
            DayOfWeek.FRIDAY
        }
        val diffDays = ((today.dayOfWeek.value - anchorDay.value) + 7) % 7
        val cycleStart = today.minusDays(diffDays.toLong())
        val cycleEnd = cycleStart.plusDays(6)
        val label = "${cycleStart.format(DATE_PERIOD_SHORT)} - ${cycleEnd.format(DATE_PERIOD_SHORT)}"

        return ResolvedFinancePeriod(
            periodLabel = label,
            openingBalance = summary.closingBalance,
            totalIncome = 0L,
            totalExpense = 0L,
            closingBalance = summary.closingBalance,
            isAutoRolledOver = true,
        )
    }
}

/**
 * Coordinates phase-specific audio cues (Tarhim & Beep) once per transition key while ensuring
 * active playback stops immediately upon entering silent phases or closing the dashboard.
 */
class PrayerAudioTriggerState {
    private var lastTarhimKey: String? = null
    private var lastAdhanBeepKey: String? = null
    private var lastPrayerBeepKey: String? = null
    private var lastPreIqamahSlotKey: String? = null

    fun evaluateTransition(
        state: ScreenState,
        dateIso: String,
        onPlayTarhim: () -> Unit,
        onPlayBeep: () -> Unit,
        onStopAudio: () -> Unit,
    ) {
        when (state) {
            is ScreenState.PreAdhan -> {
                val key = "${dateIso}_${state.slot.name}"
                if (state.playTarhim && lastTarhimKey != key) {
                    lastTarhimKey = key
                    onPlayTarhim()
                }
            }

            is ScreenState.Adhan -> {
                if (lastAdhanBeepKey != state.triggerKey) {
                    lastAdhanBeepKey = state.triggerKey
                    onStopAudio()
                    if (state.playBeep) {
                        onPlayBeep()
                    }
                }
            }

            is ScreenState.PreIqamah -> {
                lastPreIqamahSlotKey = "${dateIso}_${state.slot.name}"
            }

            is ScreenState.Prayer -> {
                if (lastPrayerBeepKey != state.triggerBeepKey) {
                    lastPrayerBeepKey = state.triggerBeepKey
                    if (state.playBeepOnStart && lastPreIqamahSlotKey == "${dateIso}_${state.slot.name}") {
                        onPlayBeep()
                    }
                }
            }

            is ScreenState.KhutbahQuiet, is ScreenState.Standby -> {
                onStopAudio()
            }

            is ScreenState.Normal -> {
                // Keep quiet when outside worship transition phases.
            }
        }
    }
}
