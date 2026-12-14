package id.masjid.signage.tv

import android.app.Application
import id.masjid.signage.core.database.OfflineMosqueDefaults
import id.masjid.signage.core.database.SignageDatabase
import id.masjid.signage.core.media.AudioController
import id.masjid.signage.core.media.MediaStorageManager
import id.masjid.signage.core.media.SharedExoPlayerHolder
import id.masjid.signage.core.network.FirebaseAuthRestClient
import id.masjid.signage.core.network.FirebaseRtdbRestClient
import id.masjid.signage.core.network.MyQuranClient
import id.masjid.signage.core.network.SupabaseKeepAliveClient
import id.masjid.signage.core.network.TvOtaUpdateClient
import id.masjid.signage.core.network.createDefaultHttpClient
import id.masjid.signage.core.time.DataStoreLastKnownTimeStore
import id.masjid.signage.core.time.DefaultTrustedClock
import id.masjid.signage.core.time.SntpClient
import id.masjid.signage.tv.sync.AppUpdateManager
import id.masjid.signage.tv.sync.DeviceSessionStore
import id.masjid.signage.tv.sync.NetworkConnectivityMonitor
import id.masjid.signage.tv.sync.SignageWorkScheduler
import id.masjid.signage.tv.sync.SyncEngine
import java.io.File
import kotlin.system.exitProcess
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import timber.log.Timber

class SignageAppContainer(application: Application) {
    val applicationScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    val database: SignageDatabase = SignageDatabase.build(application)
    val sessionStore = DeviceSessionStore(application)

    val trustedClock = DefaultTrustedClock(DataStoreLastKnownTimeStore(application))
    val sntpClient = SntpClient()
    val httpClient = createDefaultHttpClient()

    private val clockHeaderHook: suspend (String?, String) -> Unit = { dateHeader, source ->
        trustedClock.applyHttpDateHeader(dateHeader, source)
    }

    val authClient = FirebaseAuthRestClient(
        client = httpClient,
        apiKey = BuildConfig.FIREBASE_API_KEY,
        currentEpochMs = { trustedClock.nowEpochMs() },
        onHttpDateHeader = clockHeaderHook,
    )

    val rtdbClient = FirebaseRtdbRestClient(
        client = httpClient,
        onHttpDateHeader = clockHeaderHook,
        baseUrl = BuildConfig.RTDB_BASE_URL,
    )

    val myQuranClient = MyQuranClient(
        client = httpClient,
        onHttpDateHeader = clockHeaderHook,
    )

    val supabaseKeepAliveClient = SupabaseKeepAliveClient(
        client = httpClient,
        apiKey = BuildConfig.SUPABASE_PUBLISHABLE_KEY,
        onHttpDateHeader = clockHeaderHook,
        baseUrl = BuildConfig.SUPABASE_URL,
    )

    val otaUpdateClient = TvOtaUpdateClient(
        client = httpClient,
        manifestUrl = BuildConfig.OTA_MANIFEST_URL,
        onHttpDateHeader = clockHeaderHook,
    )

    val mediaDir = File(application.filesDir, "signage_media")
    val mediaStorageManager = MediaStorageManager(mediaDir = mediaDir, httpClient = httpClient)
    val exoPlayerHolder = SharedExoPlayerHolder()
    val audioController = AudioController()

    val appUpdateManager = AppUpdateManager(
        context = application,
        otaClient = otaUpdateClient,
        httpClient = httpClient,
        currentVersionCode = BuildConfig.VERSION_CODE,
        currentVersionName = BuildConfig.VERSION_NAME,
    )

    val syncEngine = SyncEngine(
        context = application,
        database = database,
        sessionStore = sessionStore,
        trustedClock = trustedClock,
        sntpClient = sntpClient,
        authClient = authClient,
        rtdbClient = rtdbClient,
        myQuranClient = myQuranClient,
        supabaseKeepAliveClient = supabaseKeepAliveClient,
        mediaStorageManager = mediaStorageManager,
    )

    val connectivityMonitor = NetworkConnectivityMonitor(
        context = application,
        syncEngine = syncEngine,
        scope = applicationScope,
    )
}

class SignageApplication : Application() {
    val container: SignageAppContainer by lazy(LazyThreadSafetyMode.SYNCHRONIZED) {
        SignageAppContainer(this)
    }

    val database: SignageDatabase
        get() = container.database

    override fun onCreate() {
        super.onCreate()
        if (BuildConfig.DEBUG) {
            Timber.plant(Timber.DebugTree())
        }
        installCrashHandler()

        // Initialize clock sanity, default offline content, crash marker, and background workers.
        container.applicationScope.launch {
            container.trustedClock.initializeOnBoot()
            OfflineMosqueDefaults.seedQuotesAndTextsIfEmpty(container.database)
            consumePendingCrashLog()
            container.appUpdateManager.cleanupInstalledApks()
            container.connectivityMonitor.register()
            SignageWorkScheduler.schedulePeriodicWorkers(this@SignageApplication)
            container.appUpdateManager.checkForUpdates(force = false)
        }
    }

    private fun installCrashHandler() {
        val defaultHandler = Thread.getDefaultUncaughtExceptionHandler()
        val crashFile = File(filesDir, CRASH_FLAG_FILENAME)
        Thread.setDefaultUncaughtExceptionHandler { thread, throwable ->
            runCatching {
                val trace = "${thread.name}: ${throwable.javaClass.simpleName}: ${throwable.message}"
                crashFile.writeText(trace.take(300))
            }
            if (BuildConfig.DEBUG && defaultHandler != null) {
                defaultHandler.uncaughtException(thread, throwable)
            } else {
                // Exit cleanly so OS HOME launcher respawns MainActivity immediately (K-04).
                exitProcess(2)
            }
        }
    }

    private suspend fun consumePendingCrashLog() {
        val crashFile = File(filesDir, CRASH_FLAG_FILENAME)
        if (crashFile.exists()) {
            val detail = runCatching { crashFile.readText() }.getOrNull().orEmpty()
            runCatching { crashFile.delete() }
            if (detail.isNotBlank()) {
                container.syncEngine.logEvent("CRASH_RECOVERY", detail)
            }
        }
    }

    companion object {
        @Volatile
        var isMainActivityVisible: Boolean = false

        private const val CRASH_FLAG_FILENAME = "last_crash_marker.txt"
    }
}
