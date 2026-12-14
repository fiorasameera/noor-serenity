package id.masjid.signage.tv.sync

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Handler
import android.os.Looper
import androidx.work.Configuration
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import id.masjid.signage.tv.BuildConfig
import id.masjid.signage.tv.SignageApplication
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

class SignageSyncWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext as? SignageApplication ?: return Result.failure()
        app.container.syncEngine.syncNow(forceFull = false)
        return Result.success()
    }
}

class SupabaseKeepAliveWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext as? SignageApplication ?: return Result.failure()
        val ok = app.container.syncEngine.pingSupabaseKeepAlive()
        return if (ok) Result.success() else Result.retry()
    }
}

class DeviceHealthWatchdogWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext as? SignageApplication ?: return Result.failure()
        val container = app.container

        // Lightweight main-thread responsiveness check (ANR canary with 5s deadline).
        val pingAck = CompletableDeferred<Unit>()
        Handler(Looper.getMainLooper()).post { pingAck.complete(Unit) }
        val responsive = withTimeoutOrNull(5_000L) { pingAck.await() } != null
        if (!responsive) {
            container.syncEngine.logEvent("WATCHDOG", "Main thread terlambat merespons > 5 detik")
        }

        container.trustedClock.persistLastKnownGoodIfReliable()
        container.syncEngine.reportDeviceHealth(BuildConfig.VERSION_NAME)
        return Result.success()
    }
}

class AppUpdateCheckWorker(
    appContext: Context,
    params: WorkerParameters,
) : CoroutineWorker(appContext, params) {
    override suspend fun doWork(): Result {
        val app = applicationContext as? SignageApplication ?: return Result.failure()
        app.container.appUpdateManager.checkForUpdates(force = false)
        return Result.success()
    }
}

object SignageWorkScheduler {
    fun schedulePeriodicWorkers(context: Context) {
        val appCtx = context.applicationContext
        if (!WorkManager.isInitialized()) {
            runCatching { WorkManager.initialize(appCtx, Configuration.Builder().build()) }
        }
        val wm = runCatching { WorkManager.getInstance(appCtx) }.getOrNull() ?: return
        val connectedConstraint = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()

        val syncRequest = PeriodicWorkRequestBuilder<SignageSyncWorker>(15, TimeUnit.MINUTES)
            .setConstraints(connectedConstraint)
            .build()
        wm.enqueueUniquePeriodicWork("signage_periodic_sync", ExistingPeriodicWorkPolicy.KEEP, syncRequest)

        val keepAliveRequest = PeriodicWorkRequestBuilder<SupabaseKeepAliveWorker>(24, TimeUnit.HOURS)
            .setConstraints(connectedConstraint)
            .build()
        wm.enqueueUniquePeriodicWork("supabase_keepalive", ExistingPeriodicWorkPolicy.KEEP, keepAliveRequest)

        val watchdogRequest = PeriodicWorkRequestBuilder<DeviceHealthWatchdogWorker>(15, TimeUnit.MINUTES)
            .build()
        wm.enqueueUniquePeriodicWork("device_health_watchdog", ExistingPeriodicWorkPolicy.KEEP, watchdogRequest)

        val otaUpdateRequest = PeriodicWorkRequestBuilder<AppUpdateCheckWorker>(6, TimeUnit.HOURS)
            .setConstraints(connectedConstraint)
            .build()
        wm.enqueueUniquePeriodicWork("app_ota_update_check", ExistingPeriodicWorkPolicy.KEEP, otaUpdateRequest)
    }
}

class NetworkConnectivityMonitor(
    context: Context,
    private val syncEngine: SyncEngine,
    private val scope: CoroutineScope,
) {
    private val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    private var registered = false

    private val callback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            syncEngine.setNetworkAvailable(true)
            scope.launch(Dispatchers.IO) {
                delay(1_500L)
                syncEngine.syncNow(forceFull = false)
            }
        }

        override fun onLost(network: Network) {
            syncEngine.setNetworkAvailable(false)
        }
    }

    fun register() {
        if (registered) return
        val activeNetwork = cm.activeNetwork
        val caps = activeNetwork?.let { cm.getNetworkCapabilities(it) }
        val hasInternet = caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true
        syncEngine.setNetworkAvailable(hasInternet)

        val req = NetworkRequest.Builder()
            .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
            .build()
        runCatching {
            cm.registerNetworkCallback(req, callback)
            registered = true
        }
    }

    fun unregister() {
        if (!registered) return
        runCatching { cm.unregisterNetworkCallback(callback) }
        registered = false
    }
}
