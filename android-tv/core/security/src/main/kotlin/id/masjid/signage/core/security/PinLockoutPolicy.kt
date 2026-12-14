package id.masjid.signage.core.security

data class LockoutState(
    val failedAttempts: Int = 0,
    val lockUntilEpochMs: Long = 0L,
) {
    fun isLocked(nowEpochMs: Long): Boolean = lockUntilEpochMs > nowEpochMs

    fun remainingLockSeconds(nowEpochMs: Long): Long =
        ((lockUntilEpochMs - nowEpochMs).coerceAtLeast(0L) + 999L) / 1000L
}

object PinLockoutPolicy {
    const val MAX_FAILED_ATTEMPTS = 5
    const val LOCKOUT_DURATION_MS = 5 * 60 * 1000L

    fun onFailedAttempt(current: LockoutState, nowEpochMs: Long): LockoutState {
        if (current.isLocked(nowEpochMs)) return current
        val nextFailures = current.failedAttempts + 1
        return if (nextFailures >= MAX_FAILED_ATTEMPTS) {
            LockoutState(
                failedAttempts = nextFailures,
                lockUntilEpochMs = nowEpochMs + LOCKOUT_DURATION_MS,
            )
        } else {
            LockoutState(
                failedAttempts = nextFailures,
                lockUntilEpochMs = 0L,
            )
        }
    }

    fun onSuccess(): LockoutState = LockoutState(failedAttempts = 0, lockUntilEpochMs = 0L)
}
