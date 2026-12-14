package id.masjid.signage.feature.admin

import android.view.KeyEvent

/**
 * Detects the hidden DKM trigger (5x DPAD_CENTER / ENTER key-up events within <= 3 seconds)
 * using monotonic elapsed time so wall clock shifts never affect trigger recognition.
 */
class SecretTriggerDetector(
    private val requiredCount: Int = DEFAULT_REQUIRED_COUNT,
    private val windowMs: Long = DEFAULT_WINDOW_MS,
) {
    private val recentClicksElapsedMs = ArrayDeque<Long>(requiredCount + 1)

    @Synchronized
    fun onKeyUp(keyCode: Int, elapsedRealtimeMs: Long): Boolean {
        if (keyCode !in TRIGGER_KEY_CODES) return false

        while (recentClicksElapsedMs.isNotEmpty() &&
            elapsedRealtimeMs - recentClicksElapsedMs.first() > windowMs
        ) {
            recentClicksElapsedMs.removeFirst()
        }

        recentClicksElapsedMs.addLast(elapsedRealtimeMs)
        if (recentClicksElapsedMs.size >= requiredCount) {
            recentClicksElapsedMs.clear()
            return true
        }
        return false
    }

    @Synchronized
    fun reset() {
        recentClicksElapsedMs.clear()
    }

    companion object {
        const val DEFAULT_REQUIRED_COUNT = 5
        const val DEFAULT_WINDOW_MS = 3_000L
        const val ADMIN_IDLE_TIMEOUT_MS = 120_000L

        private val TRIGGER_KEY_CODES = setOf(
            KeyEvent.KEYCODE_DPAD_CENTER,
            KeyEvent.KEYCODE_ENTER,
            KeyEvent.KEYCODE_NUMPAD_ENTER,
        )
    }
}
