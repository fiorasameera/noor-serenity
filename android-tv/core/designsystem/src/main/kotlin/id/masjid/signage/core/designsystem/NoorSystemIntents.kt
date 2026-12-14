package id.masjid.signage.core.designsystem

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ResolveInfo
import android.graphics.Bitmap
import android.graphics.Canvas
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.net.wifi.WifiManager
import android.os.Build
import android.provider.Settings
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap

data class TvNetworkSummary(
    val isConnected: Boolean,
    val transportLabel: String,
    val detailLabel: String,
)

data class InstalledTvApp(
    val packageName: String,
    val activityName: String,
    val label: String,
    val isLeanbackTv: Boolean,
)

internal data class HomeLauncherCandidate(
    val packageName: String,
    val activityName: String,
)

/**
 * Android TV safe Settings launchers, network inspection, vendor HOME escape hatch, and D-Pad
 * App Drawer helpers. Android TV Leanback settings (e.g. TvSettings on ZTE B860H) often reject
 * ACTION_MANAGE_OVERLAY_PERMISSION when a package: URI is attached, so targeted intents are
 * probed first with safe fallbacks.
 */
object NoorSystemSettings {
    fun openOverlaySettings(context: Context): Boolean {
        val pkgUri = Uri.parse("package:${context.packageName}")
        val candidates = listOf(
            Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, pkgUri),
            Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION),
            Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri),
            Intent(Settings.ACTION_SETTINGS),
        )
        return launchFirstResolvable(context, candidates)
    }

    fun openUnknownAppSourcesSettings(context: Context): Boolean {
        val pkgUri = Uri.parse("package:${context.packageName}")
        val candidates = buildList {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                add(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, pkgUri))
                add(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES))
            }
            add(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, pkgUri))
            add(Intent(Settings.ACTION_SETTINGS))
        }
        return launchFirstResolvable(context, candidates)
    }

    fun openWifiSettings(context: Context): Boolean {
        val candidates = listOf(
            Intent(Settings.ACTION_WIFI_SETTINGS),
            Intent("android.settings.WIRELESS_SETTINGS"),
            Intent(Settings.ACTION_SETTINGS),
        )
        return launchFirstResolvable(context, candidates)
    }

    fun openAndroidSettings(context: Context): Boolean {
        return launchFirstResolvable(context, listOf(Intent(Settings.ACTION_SETTINGS)))
    }

    fun openHomeSettings(context: Context): Boolean {
        val candidates = listOf(
            Intent(Settings.ACTION_HOME_SETTINGS),
            Intent(Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS),
            Intent(Settings.ACTION_SETTINGS),
        )
        return launchFirstResolvable(context, candidates)
    }

    fun openAppAndStorageSettings(context: Context): Boolean {
        val candidates = listOf(
            Intent(Settings.ACTION_MANAGE_ALL_APPLICATIONS_SETTINGS),
            Intent(Settings.ACTION_APPLICATION_SETTINGS),
            Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS),
            Intent(Settings.ACTION_SETTINGS),
        )
        return launchFirstResolvable(context, candidates)
    }

    fun openVendorHomeLauncher(context: Context): Boolean {
        val homeQuery = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME)
        val candidates = queryActivitiesCompat(context.packageManager, homeQuery).mapNotNull { info ->
            val act = info.activityInfo ?: return@mapNotNull null
            HomeLauncherCandidate(packageName = act.packageName, activityName = act.name)
        }
        val target = pickVendorHomeCandidate(candidates, context.packageName)
        if (target != null) {
            val explicit = Intent(Intent.ACTION_MAIN).apply {
                addCategory(Intent.CATEGORY_HOME)
                component = ComponentName(target.packageName, target.activityName)
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (runCatching { context.startActivity(explicit) }.isSuccess) {
                return true
            }
        }
        return openHomeSettings(context)
    }

    fun readNetworkSummary(context: Context): TvNetworkSummary = runCatching {
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return TvNetworkSummary(false, "Tidak Diketahui", "Layanan jaringan tidak tersedia")
        val network = cm.activeNetwork
            ?: return TvNetworkSummary(false, "Offline", "Buka Pengaturan Wi-Fi")
        val caps = cm.getNetworkCapabilities(network)
            ?: return TvNetworkSummary(false, "Offline", "Buka Pengaturan Wi-Fi")
        when {
            caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> {
                val wifiMgr = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager
                @Suppress("DEPRECATION")
                val rawSsid = runCatching { wifiMgr?.connectionInfo?.ssid }.getOrNull()
                val cleanSsid = rawSsid
                    ?.trim('"')
                    ?.takeIf { it.isNotBlank() && !it.equals("<unknown ssid>", ignoreCase = true) }
                    ?: "Wi-Fi Aktif"
                TvNetworkSummary(true, "Wi-Fi", cleanSsid)
            }
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) ->
                TvNetworkSummary(true, "Ethernet (LAN)", "Kabel jaringan aktif")
            caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) ->
                TvNetworkSummary(true, "Seluler", "Koneksi data aktif")
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) ->
                TvNetworkSummary(true, "Terhubung", "Jaringan aktif")
            else -> TvNetworkSummary(false, "Offline", "Buka Pengaturan Wi-Fi")
        }
    }.getOrElse {
        TvNetworkSummary(false, "Offline", "Buka Pengaturan Wi-Fi")
    }

    fun queryInstalledApps(context: Context): List<InstalledTvApp> {
        val pm = context.packageManager
        val leanbackIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LEANBACK_LAUNCHER)
        val launcherIntent = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)

        val leanbackApps = queryActivitiesCompat(pm, leanbackIntent).mapNotNull { info ->
            toInstalledApp(pm, info, isLeanbackTv = true)
        }
        val standardApps = queryActivitiesCompat(pm, launcherIntent).mapNotNull { info ->
            toInstalledApp(pm, info, isLeanbackTv = false)
        }
        return mergeAndSortInstalledApps(
            leanbackApps = leanbackApps,
            standardApps = standardApps,
            ownPackageName = context.packageName,
        )
    }

    fun loadAppIconBitmap(context: Context, app: InstalledTvApp, sizePx: Int = 72): ImageBitmap? = runCatching {
        val pm = context.packageManager
        val drawable = runCatching {
            pm.getActivityIcon(ComponentName(app.packageName, app.activityName))
        }.getOrElse {
            pm.getApplicationIcon(app.packageName)
        }
        val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        drawable.setBounds(0, 0, sizePx, sizePx)
        drawable.draw(canvas)
        bitmap.asImageBitmap()
    }.getOrNull()

    fun launchInstalledApp(context: Context, app: InstalledTvApp): Boolean {
        val pm = context.packageManager
        val explicit = Intent(Intent.ACTION_MAIN).apply {
            addCategory(if (app.isLeanbackTv) Intent.CATEGORY_LEANBACK_LAUNCHER else Intent.CATEGORY_LAUNCHER)
            component = ComponentName(app.packageName, app.activityName)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
        }
        if (runCatching { context.startActivity(explicit) }.isSuccess) {
            return true
        }
        val fallbacks = listOfNotNull(
            pm.getLeanbackLaunchIntentForPackage(app.packageName),
            pm.getLaunchIntentForPackage(app.packageName),
        ).map { it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK) }
        return launchFirstResolvable(context, fallbacks)
    }

    internal fun mergeAndSortInstalledApps(
        leanbackApps: List<InstalledTvApp>,
        standardApps: List<InstalledTvApp>,
        ownPackageName: String,
    ): List<InstalledTvApp> {
        val byPackage = LinkedHashMap<String, InstalledTvApp>()
        for (app in leanbackApps) {
            if (app.packageName.isBlank() || app.activityName.isBlank() || app.packageName == ownPackageName) continue
            byPackage.putIfAbsent(app.packageName, app.copy(isLeanbackTv = true))
        }
        for (app in standardApps) {
            if (app.packageName.isBlank() || app.activityName.isBlank() || app.packageName == ownPackageName) continue
            byPackage.putIfAbsent(app.packageName, app)
        }
        return byPackage.values.sortedWith(
            compareBy<InstalledTvApp> { it.label.lowercase() }
                .thenBy { it.packageName.lowercase() },
        )
    }

    internal fun pickVendorHomeCandidate(
        candidates: List<HomeLauncherCandidate>,
        ownPackageName: String,
    ): HomeLauncherCandidate? {
        val valid = candidates.filter { cand ->
            cand.packageName.isNotBlank() &&
                cand.activityName.isNotBlank() &&
                cand.packageName != ownPackageName &&
                !cand.activityName.endsWith("FallbackHome") &&
                cand.packageName != "com.android.settings"
        }
        if (valid.isEmpty()) return null
        val preferredOrder = listOf(
            "com.google.android.tvlauncher",
            "com.google.android.apps.tv.launcherx",
            "com.google.android.leanbacklauncher",
        )
        for (pkg in preferredOrder) {
            valid.firstOrNull { it.packageName == pkg }?.let { return it }
        }
        return valid.firstOrNull { it.packageName.contains("launcher", ignoreCase = true) }
            ?: valid.first()
    }

    private fun toInstalledApp(pm: PackageManager, info: ResolveInfo, isLeanbackTv: Boolean): InstalledTvApp? {
        val act = info.activityInfo ?: return null
        val pkg = act.packageName ?: return null
        val name = act.name ?: return null
        val label = runCatching { info.loadLabel(pm).toString() }.getOrNull().orEmpty().ifBlank { pkg }
        return InstalledTvApp(
            packageName = pkg,
            activityName = name,
            label = label,
            isLeanbackTv = isLeanbackTv,
        )
    }

    private fun queryActivitiesCompat(pm: PackageManager, intent: Intent): List<ResolveInfo> = runCatching {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentActivities(intent, PackageManager.ResolveInfoFlags.of(0L))
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentActivities(intent, 0)
        }
    }.getOrDefault(emptyList())

    private fun launchFirstResolvable(context: Context, intents: List<Intent>): Boolean {
        val pm = context.packageManager
        for (raw in intents) {
            val intent = Intent(raw).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val resolved = intent.resolveActivity(pm) != null
            if (resolved) {
                val started = runCatching { context.startActivity(intent) }.isSuccess
                if (started) return true
            }
        }
        return false
    }
}
