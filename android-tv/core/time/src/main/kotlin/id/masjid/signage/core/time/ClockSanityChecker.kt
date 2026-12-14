package id.masjid.signage.core.time

import java.time.Instant
import java.time.ZonedDateTime
import java.time.format.DateTimeFormatter
import java.util.Locale

object ClockSanityChecker {
    fun evaluateBootClock(
        systemEpochMs: Long,
        savedLastKnownGoodMs: Long?,
        minValidEpochMs: Long = TrustedClock.MIN_VALID_EPOCH_MS,
        maxValidEpochMs: Long = TrustedClock.MAX_VALID_EPOCH_MS,
    ): Pair<Long, ClockConfidence> {
        val rawSaved = savedLastKnownGoodMs ?: 0L
        val saved = if (rawSaved in minValidEpochMs..maxValidEpochMs) rawSaved else 0L
        val minExpected = maxOf(minValidEpochMs, saved - 60_000L)
        return if (systemEpochMs !in minExpected..maxValidEpochMs) {
            val fallbackAnchor = maxOf(minValidEpochMs, saved)
            fallbackAnchor to ClockConfidence.Suspect(
                systemEpochMs = systemEpochMs,
                lastKnownGoodEpochMs = fallbackAnchor,
            )
        } else {
            systemEpochMs to ClockConfidence.RtcPlausible
        }
    }
}

object HttpDateParser {
    private val formatter: DateTimeFormatter = DateTimeFormatter.RFC_1123_DATE_TIME.withLocale(Locale.US)

    fun parseEpochMsOrNull(dateHeader: String?): Long? {
        if (dateHeader.isNullOrBlank()) return null
        return runCatching {
            val zdt = ZonedDateTime.parse(dateHeader.trim(), formatter)
            Instant.from(zdt).toEpochMilli()
        }.getOrNull()
    }
}
