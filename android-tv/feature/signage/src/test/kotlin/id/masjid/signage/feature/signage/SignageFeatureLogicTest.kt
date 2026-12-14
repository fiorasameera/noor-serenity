package id.masjid.signage.feature.signage

import com.google.common.truth.Truth.assertThat
import id.masjid.signage.core.database.AiQuoteScheduleEntity
import id.masjid.signage.core.database.FinanceSummaryEntity
import id.masjid.signage.core.database.FridayOfficersEntity
import id.masjid.signage.core.database.MediaItemEntity
import id.masjid.signage.core.database.QuoteEntity
import id.masjid.signage.core.prayer.DailyPrayerSchedule
import id.masjid.signage.core.prayer.PrayerSlot
import id.masjid.signage.core.prayer.ScreenState
import java.time.LocalDate
import java.time.LocalTime
import org.junit.Test

class SignageFeatureLogicTest {
    @Test
    fun heroDeckBuilder_skipsHiddenFinance_expiredOrNonMatchingFridayOfficers_andUnverifiedMedia() {
        val friday = LocalDate.of(2026, 11, 20)
        val wednesday = LocalDate.of(2026, 11, 18)

        val quotes = listOf(
            QuoteEntity("q1", "Shaf rapat", "HR. Muslim", 1, true, "CLOUD"),
            QuoteEntity("q2", "Nonaktif", "HR. Muslim", 2, false, "CLOUD"),
        )
        val finance = FinanceSummaryEntity(
            periodStart = "2026-11-20",
            periodEnd = "2026-11-26",
            periodLabel = "20 Nov 2026 - 26 Nov 2026",
            cycleMode = "FRIDAY_TO_THURSDAY",
            openingBalance = 12_500_000L,
            totalIncome = 3_250_000L,
            totalExpense = 650_000L,
            closingBalance = 15_100_000L,
            recentTransactionsJson = """[{"date":"2026-11-17","type":"OUT","title":"Listrik","amount":650000}]""",
            computedAtEpochMs = 1L,
            ledgerRev = 1L,
        )
        val thuFriOfficers = FridayOfficersEntity(
            date = "2026-11-20",
            imamKhatib = "Ust. Fauzi",
            muadzin = "Sdr. Rizky",
            displayRule = "THU_FRI",
        )
        val media = listOf(
            MediaItemEntity("m1", "IMAGE", "u1", "p1", "a".repeat(64), 15, 1, "VERIFIED", "/tmp/m1.jpg", 1024L, expiresAt = "2026-11-20"),
            MediaItemEntity("m2", "VIDEO", "u2", "p2", "b".repeat(64), 30, 2, "PENDING", null, 2048L),
            MediaItemEntity("m_expired", "IMAGE", "u3", "p3", "c".repeat(64), 15, 3, "VERIFIED", "/tmp/m3.jpg", 1024L, expiresAt = "2026-11-19"),
        )

        val wednesdayDeck = HeroDeckBuilder.buildDeck(
            today = wednesday,
            hijriOffsetDays = 0,
            quotes = quotes,
            financeSummary = finance,
            showFinanceOnTv = false,
            fridayOfficers = thuFriOfficers,
            verifiedMedia = media,
            fileExistsChecker = { it == "/tmp/m1.jpg" || it == "/tmp/m3.jpg" },
        )
        assertThat(wednesdayDeck.map { it.stableKey }).containsExactly("quote_q1", "media_img_m1", "media_img_m_expired")

        val fridayDeck = HeroDeckBuilder.buildDeck(
            today = friday,
            hijriOffsetDays = 0,
            quotes = quotes,
            financeSummary = finance,
            showFinanceOnTv = true,
            fridayOfficers = thuFriOfficers,
            verifiedMedia = media,
            fileExistsChecker = { it == "/tmp/m1.jpg" || it == "/tmp/m3.jpg" },
        )
        assertThat(fridayDeck.map { it.stableKey }).containsExactly(
            "quote_q1",
            "finance_summary",
            "finance_transactions",
            "friday_officers",
            "media_img_m1",
        )
    }

    @Test
    fun formatRupiah_formatsIndonesianDotGrouping() {
        assertThat(SignageFormatters.formatRupiah(15_100_000L)).isEqualTo("Rp 15.100.000")
        assertThat(SignageFormatters.formatRupiah(0L)).isEqualTo("Rp 0")
    }

    @Test
    fun prayerAudioCoordinator_triggersOncePerPhaseKeyAndStopsOnSilentModes() {
        val tracker = PrayerAudioTriggerState()
        var tarhimCount = 0
        var beepCount = 0
        var stopCount = 0

        val preAdhan = ScreenState.PreAdhan(
            slot = PrayerSlot.SUBUH,
            slotLabel = "Subuh",
            remainingSec = 300,
            totalSec = 600,
            targetTime = java.time.LocalTime.of(4, 4),
            playTarhim = true,
        )
        repeat(3) {
            tracker.evaluateTransition(preAdhan, "2026-11-17", { tarhimCount++ }, { beepCount++ }, { stopCount++ })
        }
        assertThat(tarhimCount).isEqualTo(1)

        val adhan = ScreenState.Adhan(
            slot = PrayerSlot.SUBUH,
            slotLabel = "Subuh",
            remainingSec = 200,
            totalSec = 210,
            triggerKey = "adhan_SUBUH_2026-11-17",
            playBeep = true,
        )
        repeat(2) {
            tracker.evaluateTransition(adhan, "2026-11-17", { tarhimCount++ }, { beepCount++ }, { stopCount++ })
        }
        assertThat(beepCount).isEqualTo(1)
        assertThat(stopCount).isEqualTo(1)
    }

    @Test
    fun financeRolloverCalculator_rollsClosingToOpeningWhenWeekAdvances() {
        val lastWeek = FinanceSummaryEntity(
            periodStart = "2026-11-13",
            periodEnd = "2026-11-19",
            periodLabel = "13 Nov 2026 - 19 Nov 2026",
            cycleMode = "FRIDAY_TO_THURSDAY",
            openingBalance = 12_500_000L,
            totalIncome = 3_250_000L,
            totalExpense = 650_000L,
            closingBalance = 15_100_000L,
            recentTransactionsJson = """[{"date":"2026-11-17","type":"IN","title":"Infaq","amount":1000}]""",
            computedAtEpochMs = 1L,
            ledgerRev = 1L,
        )

        // Still inside active cycle -> keeps weekly income/expense unchanged
        val sameWeek = FinanceRolloverCalculator.resolveForToday(LocalDate.of(2026, 11, 19), lastWeek)
        assertThat(sameWeek.isAutoRolledOver).isFalse()
        assertThat(sameWeek.totalIncome).isEqualTo(3_250_000L)

        // Friday 20 Nov starts new cycle -> auto-rollover K-03!
        val nextWeek = FinanceRolloverCalculator.resolveForToday(LocalDate.of(2026, 11, 20), lastWeek)
        assertThat(nextWeek.isAutoRolledOver).isTrue()
        assertThat(nextWeek.openingBalance).isEqualTo(15_100_000L)
        assertThat(nextWeek.totalIncome).isEqualTo(0L)
        assertThat(nextWeek.totalExpense).isEqualTo(0L)
        assertThat(nextWeek.closingBalance).isEqualTo(15_100_000L)
        assertThat(nextWeek.periodLabel).contains("20 Nov 2026 - 26 Nov 2026")
    }

    @Test
    fun financeRolloverCalculator_preservesCustomRangeWithoutAutoRolloverAfterPeriodEnd() {
        val customWeek = FinanceSummaryEntity(
            periodStart = "2026-11-01",
            periodEnd = "2026-11-07",
            periodLabel = "01 Nov 2026 - 07 Nov 2026",
            cycleMode = "CUSTOM_RANGE",
            openingBalance = 10_000_000L,
            totalIncome = 4_000_000L,
            totalExpense = 1_000_000L,
            closingBalance = 13_000_000L,
            recentTransactionsJson = """[{"date":"2026-11-05","type":"IN","title":"Infaq","amount":4000000}]""",
            computedAtEpochMs = 1L,
            ledgerRev = 2L,
        )

        val resolvedLater = FinanceRolloverCalculator.resolveForToday(LocalDate.of(2026, 12, 4), customWeek)
        assertThat(resolvedLater.isAutoRolledOver).isFalse()
        assertThat(resolvedLater.periodLabel).isEqualTo("01 Nov 2026 - 07 Nov 2026")
        assertThat(resolvedLater.totalIncome).isEqualTo(4_000_000L)
        assertThat(resolvedLater.totalExpense).isEqualTo(1_000_000L)
        assertThat(resolvedLater.closingBalance).isEqualTo(13_000_000L)
    }

    @Test
    fun heroDeckBuilder_rotatesAiQuotesByPrayerSlot_respectsKillSwitch_andRecyclesWhenOfflineBeyond7Days() {
        val schedule = DailyPrayerSchedule(
            date = LocalDate.of(2026, 11, 19),
            subuh = LocalTime.of(4, 10),
            terbit = LocalTime.of(5, 25),
            dhuha = LocalTime.of(5, 50),
            zuhur = LocalTime.of(11, 40),
            asar = LocalTime.of(15, 0),
            magrib = LocalTime.of(17, 50),
            isya = LocalTime.of(19, 5),
            source = "TEST",
        )
        assertThat(HeroDeckBuilder.resolveActivePrayerWindowSlot(LocalTime.of(3, 30), schedule)).isEqualTo(PrayerSlot.ISYA)
        assertThat(HeroDeckBuilder.resolveActivePrayerWindowSlot(LocalTime.of(5, 0), schedule)).isEqualTo(PrayerSlot.SUBUH)
        assertThat(HeroDeckBuilder.resolveActivePrayerWindowSlot(LocalTime.of(12, 15), schedule)).isEqualTo(PrayerSlot.ZUHUR)
        assertThat(HeroDeckBuilder.resolveActivePrayerWindowSlot(LocalTime.of(15, 30), schedule)).isEqualTo(PrayerSlot.ASAR)
        assertThat(HeroDeckBuilder.resolveActivePrayerWindowSlot(LocalTime.of(18, 0), schedule)).isEqualTo(PrayerSlot.MAGRIB)
        assertThat(HeroDeckBuilder.resolveActivePrayerWindowSlot(LocalTime.of(20, 0), schedule)).isEqualTo(PrayerSlot.ISYA)

        val manualQuotes = listOf(
            QuoteEntity("q1", "Shaf rapat", "HR. Muslim", 1, true, "CLOUD"),
        )
        val aiRows = listOf(
            AiQuoteScheduleEntity("2026-11-19_SUBUH_0", "2026-11-19", "SUBUH", "qs-20-14", "QURAN", "Ayat Subuh 1", "QS. Taha: 14", 0),
            AiQuoteScheduleEntity("2026-11-19_SUBUH_1", "2026-11-19", "SUBUH", "hr-1", "HADITH_SHAHIH", "Hadits Subuh 2", "HR. Muslim", 1),
            AiQuoteScheduleEntity("2026-11-19_ZUHUR_0", "2026-11-19", "ZUHUR", "qs-2-263", "QURAN", "Ayat Zuhur 1", "QS. Al-Baqarah: 263", 0),
        )

        // Subuh window appends Subuh AI quotes after pinned manual quote
        val subuhDeck = HeroDeckBuilder.buildDeck(
            today = LocalDate.of(2026, 11, 19),
            hijriOffsetDays = 0,
            quotes = manualQuotes,
            financeSummary = null,
            showFinanceOnTv = false,
            fridayOfficers = null,
            verifiedMedia = emptyList(),
            aiQuotesEnabled = true,
            maxActiveAiQuotes = 2,
            activePrayerSlot = PrayerSlot.SUBUH,
            aiQuoteSchedule = aiRows,
        )
        assertThat(subuhDeck.map { it.stableKey }).containsExactly(
            "quote_q1",
            "quote_ai_2026-11-19_SUBUH_0",
            "quote_ai_2026-11-19_SUBUH_1",
        ).inOrder()

        // Kill switch OFF hides AI quotes completely while keeping manual quotes
        val disabledDeck = HeroDeckBuilder.buildDeck(
            today = LocalDate.of(2026, 11, 19),
            hijriOffsetDays = 0,
            quotes = manualQuotes,
            financeSummary = null,
            showFinanceOnTv = false,
            fridayOfficers = null,
            verifiedMedia = emptyList(),
            aiQuotesEnabled = false,
            maxActiveAiQuotes = 2,
            activePrayerSlot = PrayerSlot.SUBUH,
            aiQuoteSchedule = aiRows,
        )
        assertThat(disabledDeck.map { it.stableKey }).containsExactly("quote_q1")

        // Offline > 7 days later recycles latest cached day's Zuhur slot cleanly
        val offlineRecycledDeck = HeroDeckBuilder.buildDeck(
            today = LocalDate.of(2026, 12, 10),
            hijriOffsetDays = 0,
            quotes = manualQuotes,
            financeSummary = null,
            showFinanceOnTv = false,
            fridayOfficers = null,
            verifiedMedia = emptyList(),
            aiQuotesEnabled = true,
            maxActiveAiQuotes = 2,
            activePrayerSlot = PrayerSlot.ZUHUR,
            aiQuoteSchedule = aiRows,
        )
        assertThat(offlineRecycledDeck.map { it.stableKey }).containsExactly(
            "quote_q1",
            "quote_ai_2026-11-19_ZUHUR_0",
        ).inOrder()
    }
}
