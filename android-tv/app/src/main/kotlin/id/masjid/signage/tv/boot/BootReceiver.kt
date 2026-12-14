package id.masjid.signage.tv.boot

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import id.masjid.signage.tv.MainActivity
import id.masjid.signage.tv.SignageApplication

/**
 * Triple-Layer Auto-Start Layer 3 (directBootAware BootReceiver) ensuring recovery after power
 * outages even on TV boxes that lock down the default HOME launcher (K-04).
 */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        val action = intent?.action
        if (shouldLaunchOnBoot(action, SignageApplication.isMainActivityVisible)) {
            val launchIntent = Intent(context, MainActivity::class.java).apply {
                addFlags(
                    Intent.FLAG_ACTIVITY_NEW_TASK or
                        Intent.FLAG_ACTIVITY_CLEAR_TOP or
                        Intent.FLAG_ACTIVITY_SINGLE_TOP,
                )
            }
            runCatching { context.startActivity(launchIntent) }
        }
    }

    companion object {
        val BOOT_ACTIONS = setOf(
            Intent.ACTION_LOCKED_BOOT_COMPLETED,
            Intent.ACTION_BOOT_COMPLETED,
            "android.intent.action.QUICKBOOT_POWERON",
            "com.htc.intent.action.QUICKBOOT_POWERON",
        )

        fun shouldLaunchOnBoot(action: String?, isMainVisible: Boolean): Boolean {
            return action in BOOT_ACTIONS && !isMainVisible
        }
    }
}
