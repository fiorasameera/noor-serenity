package id.masjid.signage.core.database

import kotlinx.coroutines.flow.first

/**
 * Built-in offline fallback content for Masjid Royal Campaka so standalone TV installations or
 * offline cold boots render complete, calm signage content immediately.
 */
object OfflineMosqueDefaults {
    val defaultQuotes: List<QuoteEntity> = listOf(
        QuoteEntity(
            id = "offline_q1",
            text = "Shalat berjamaah lebih utama dua puluh tujuh derajat dibandingkan shalat sendirian.",
            source = "HR. Bukhari & Muslim",
            sortOrder = 1,
            active = true,
            origin = "LOCAL",
        ),
        QuoteEntity(
            id = "offline_q2",
            text = "Sebaik-baik amal adalah shalat pada awal waktunya.",
            source = "HR. Tirmidzi & Hakim",
            sortOrder = 2,
            active = true,
            origin = "LOCAL",
        ),
    )

    val defaultRunningTexts: List<RunningTextEntity> = listOf(
        RunningTextEntity(
            id = "offline_r1",
            text = "Selamat datang di Masjid Royal Campaka, Perumnas Royal Campaka Purwakarta. " +
                "Mohon luruskan dan rapatkan shaf sebelum sholat berjamaah dimulai.",
            sortOrder = 1,
            active = true,
            origin = "LOCAL",
        ),
        RunningTextEntity(
            id = "offline_r2",
            text = "Harap menonaktifkan atau menyenyapkan nada dering ponsel saat memasuki area masjid.",
            sortOrder = 2,
            active = true,
            origin = "LOCAL",
        ),
    )

    suspend fun seedQuotesAndTextsIfEmpty(database: SignageDatabase) {
        if (database.quoteDao().observeAll().first().isEmpty()) {
            database.quoteDao().upsertAll(defaultQuotes)
        }
        if (database.runningTextDao().observeAll().first().isEmpty()) {
            database.runningTextDao().upsertAll(defaultRunningTexts)
        }
    }
}
