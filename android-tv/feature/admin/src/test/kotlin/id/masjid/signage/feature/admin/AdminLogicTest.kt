package id.masjid.signage.feature.admin

import android.view.KeyEvent
import com.google.common.truth.Truth.assertThat
import id.masjid.signage.core.security.LockoutState
import id.masjid.signage.core.security.Pbkdf2Sha256
import id.masjid.signage.core.security.PinLockoutPolicy
import kotlinx.coroutines.test.runTest
import org.junit.Test

class AdminLogicTest {
    @Test
    fun secretTriggerDetector_requiresFiveCenterPressesWithinThreeSeconds() {
        val detector = SecretTriggerDetector()

        // 4 presses within 2s should not fire yet.
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 1_000L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 1_400L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_ENTER, 1_800L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_NUMPAD_ENTER, 2_200L)).isFalse()

        // Non-center key ignored cleanly.
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_UP, 2_400L)).isFalse()

        // 5th press at 2.9s fires and clears buffer.
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 2_900L)).isTrue()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 3_000L)).isFalse()
    }

    @Test
    fun secretTriggerDetector_evictsExpiredClicksOutsideWindow() {
        val detector = SecretTriggerDetector()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 1_000L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 1_200L)).isFalse()

        // Jump 4 seconds forward so previous two expire.
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 5_100L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 5_300L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 5_500L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 5_700L)).isFalse()
        assertThat(detector.onKeyUp(KeyEvent.KEYCODE_DPAD_CENTER, 5_900L)).isTrue()
    }

    @Test
    fun adminPinAuthenticator_enforcesPersistentFiveFailureLockout() = runTest {
        val storedHash = Pbkdf2Sha256.hashPin("739150".toCharArray(), iterations = 10_000)
        var saved = LockoutState()
        val now = 1_794_880_000_000L

        repeat(4) { attempt ->
            val outcome = AdminPinAuthenticator.attemptVerify(
                pin = "000000",
                storedHash = storedHash,
                currentLockout = saved,
                nowEpochMs = now + attempt * 1000L,
                onPersistLockout = { saved = it },
            )
            assertThat(outcome).isInstanceOf(PinCheckOutcome.WrongPin::class.java)
        }

        val fifth = AdminPinAuthenticator.attemptVerify(
            pin = "000000",
            storedHash = storedHash,
            currentLockout = saved,
            nowEpochMs = now + 5_000L,
            onPersistLockout = { saved = it },
        )
        assertThat(fifth).isInstanceOf(PinCheckOutcome.LockedOut::class.java)
        assertThat(saved.failedAttempts).isEqualTo(PinLockoutPolicy.MAX_FAILED_ATTEMPTS)

        // Even with the right PIN during lockout window, access stays denied.
        val duringLock = AdminPinAuthenticator.attemptVerify(
            pin = "739150",
            storedHash = storedHash,
            currentLockout = saved,
            nowEpochMs = now + 10_000L,
            onPersistLockout = { saved = it },
        )
        assertThat(duringLock).isInstanceOf(PinCheckOutcome.LockedOut::class.java)

        // After lockout duration expires, valid PIN succeeds and resets failure count.
        val afterLock = AdminPinAuthenticator.attemptVerify(
            pin = "739150",
            storedHash = storedHash,
            currentLockout = saved,
            nowEpochMs = now + 5_000L + PinLockoutPolicy.LOCKOUT_DURATION_MS + 1_000L,
            onPersistLockout = { saved = it },
        )
        assertThat(afterLock).isEqualTo(PinCheckOutcome.Verified)
        assertThat(saved.failedAttempts).isEqualTo(0)
    }

    @Test
    fun adminModules_placesTvSystemBetweenDiagnosticsAndDemo() {
        val entries = AdminModule.entries
        val diagIdx = entries.indexOf(AdminModule.DIAGNOSTICS)
        val tvIdx = entries.indexOf(AdminModule.TV_SYSTEM)
        val demoIdx = entries.indexOf(AdminModule.DEMO)

        assertThat(tvIdx).isEqualTo(diagIdx + 1)
        assertThat(demoIdx).isEqualTo(tvIdx + 1)
        assertThat(AdminModule.TV_SYSTEM.number).isEqualTo(12)
        assertThat(AdminModule.DEMO.number).isEqualTo(13)
    }
}
