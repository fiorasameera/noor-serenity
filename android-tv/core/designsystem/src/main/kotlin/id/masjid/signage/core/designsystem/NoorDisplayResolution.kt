package id.masjid.signage.core.designsystem

import android.app.ActivityManager
import android.content.Context
import android.hardware.display.DisplayManager
import android.view.Display
import androidx.compose.ui.unit.Density
import kotlin.math.abs

/**
 * Pilihan resolusi tampilan khusus aplikasi signage (tidak mengubah resolusi sistem TV keseluruhan).
 */
enum class SignageDisplayResolution(
    val storageKey: String,
    val label: String,
    val shortLabel: String,
    val targetWidthPx: Int,
    val targetHeightPx: Int,
    val targetLogicalHeightDp: Float,
    val maxImageWidthPx: Int,
    val maxImageHeightPx: Int,
    val description: String,
) {
    AUTO(
        storageKey = "AUTO",
        label = "Otomatis (Ikuti TV)",
        shortLabel = "Otomatis",
        targetWidthPx = 0,
        targetHeightPx = 0,
        targetLogicalHeightDp = 0f,
        maxImageWidthPx = 1280,
        maxImageHeightPx = 720,
        description = "Mengikuti rekomendasi panel & RAM perangkat TV",
    ),
    RES_1080P(
        storageKey = "1080P",
        label = "1080p (Full HD)",
        shortLabel = "1080p",
        targetWidthPx = 1920,
        targetHeightPx = 1080,
        targetLogicalHeightDp = 600f,
        maxImageWidthPx = 1920,
        maxImageHeightPx = 1080,
        description = "Tampilan lebih tajam & ruang lebih lega (1066×600 dp)",
    ),
    RES_720P(
        storageKey = "720P",
        label = "720p (HD)",
        shortLabel = "720p",
        targetWidthPx = 1280,
        targetHeightPx = 720,
        targetLogicalHeightDp = 540f,
        maxImageWidthPx = 1280,
        maxImageHeightPx = 720,
        description = "Standar Android TV seimbang & ringan (960×540 dp)",
    ),
    RES_360P(
        storageKey = "360P",
        label = "360p (Hemat RAM)",
        shortLabel = "360p",
        targetWidthPx = 640,
        targetHeightPx = 360,
        targetLogicalHeightDp = 500f,
        maxImageWidthPx = 640,
        maxImageHeightPx = 360,
        description = "Elemen lebih besar & decode poster hemat RAM (640×360)",
    );

    companion object {
        fun fromStorageKey(raw: String?): SignageDisplayResolution {
            return entries.firstOrNull { it.storageKey.equals(raw?.trim(), ignoreCase = true) } ?: AUTO
        }
    }
}

data class TvDisplayModeCandidate(
    val modeId: Int,
    val width: Int,
    val height: Int,
    val refreshRateHz: Float,
)

data class TvDisplayCapability(
    val activeWidthPx: Int = 1280,
    val activeHeightPx: Int = 720,
    val activeRefreshHz: Float = 60f,
    val maxSupportedWidthPx: Int = 1280,
    val maxSupportedHeightPx: Int = 720,
    val totalRamMb: Long = 1024L,
    val recommended: SignageDisplayResolution = SignageDisplayResolution.RES_720P,
    val recommendationReason: String = "Standar Android TV seimbang & ringan",
    val supportedModesSummary: String = "1280×720",
)

fun recommendSignageResolution(
    maxSupportedHeightPx: Int,
    activeWidthPx: Int,
    activeHeightPx: Int,
    totalRamMb: Long,
): Pair<SignageDisplayResolution, String> {
    if (totalRamMb in 1L..640L || maxSupportedHeightPx in 1..539) {
        return SignageDisplayResolution.RES_360P to
            "RAM perangkat terbatas (${totalRamMb} MB) — mode hemat memori disarankan"
    }
    if (maxSupportedHeightPx >= 1080 && totalRamMb >= 1536L) {
        return SignageDisplayResolution.RES_1080P to
            "Panel mendukung 1080p dan RAM mencukupi (${totalRamMb} MB)"
    }
    val reason = if (maxSupportedHeightPx in 1..1079) {
        "Output grafis TV aktif ${activeWidthPx}×${activeHeightPx} (maks. ${maxSupportedHeightPx}p)"
    } else {
        "Optimal untuk TV RAM ${totalRamMb} MB agar tetap lancar"
    }
    return SignageDisplayResolution.RES_720P to reason
}

fun selectPreferredDisplayModeId(
    modes: List<TvDisplayModeCandidate>,
    currentModeId: Int,
    effectiveResolution: SignageDisplayResolution,
): Int? {
    val best = when (effectiveResolution) {
        SignageDisplayResolution.AUTO -> return null
        SignageDisplayResolution.RES_1080P -> modes
            .filter { it.width == 1920 && it.height == 1080 }
            .minWithOrNull(
                compareBy<TvDisplayModeCandidate> { abs(it.refreshRateHz - 60f) }
                    .thenByDescending { it.refreshRateHz },
            )
        SignageDisplayResolution.RES_720P -> modes
            .filter { it.width == 1280 && it.height == 720 }
            .minWithOrNull(
                compareBy<TvDisplayModeCandidate> { abs(it.refreshRateHz - 60f) }
                    .thenByDescending { it.refreshRateHz },
            )
        SignageDisplayResolution.RES_360P -> modes
            .filter { it.height in 1..720 }
            .minWithOrNull(
                compareBy<TvDisplayModeCandidate> { it.height }
                    .thenBy { abs(it.refreshRateHz - 60f) },
            )
    } ?: return null

    return best.modeId.takeIf { it != currentModeId }
}

fun computeEffectiveSignageDensity(
    windowHeightPx: Int,
    nativeDensity: Float,
    nativeFontScale: Float,
    effectiveResolution: SignageDisplayResolution,
): Density {
    if (windowHeightPx <= 0 || effectiveResolution.targetLogicalHeightDp <= 0f) {
        return Density(density = nativeDensity, fontScale = nativeFontScale)
    }
    val density = (windowHeightPx.toFloat() / effectiveResolution.targetLogicalHeightDp)
        .coerceIn(0.65f, 3.5f)
    val fontScale = if (effectiveResolution == SignageDisplayResolution.RES_360P) 1.05f else 1.0f
    return Density(density = density, fontScale = fontScale)
}

fun inspectTvDisplayCapability(context: Context): TvDisplayCapability {
    val totalRamMb = runCatching {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        val info = ActivityManager.MemoryInfo()
        if (am != null) {
            am.getMemoryInfo(info)
            (info.totalMem / (1024L * 1024L)).coerceAtLeast(1L)
        } else {
            1024L
        }
    }.getOrDefault(1024L)

    val dm = runCatching {
        context.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
    }.getOrNull()
    val display = runCatching { dm?.getDisplay(Display.DEFAULT_DISPLAY) }.getOrNull()
        ?: return TvDisplayCapability(totalRamMb = totalRamMb).let { fallback ->
            val (rec, reason) = recommendSignageResolution(
                maxSupportedHeightPx = fallback.maxSupportedHeightPx,
                activeWidthPx = fallback.activeWidthPx,
                activeHeightPx = fallback.activeHeightPx,
                totalRamMb = totalRamMb,
            )
            fallback.copy(recommended = rec, recommendationReason = reason)
        }

    val activeMode = display.mode
    val activeWidth = activeMode?.physicalWidth ?: 1280
    val activeHeight = activeMode?.physicalHeight ?: 720
    val activeRefresh = activeMode?.refreshRate ?: 60f

    val supported = display.supportedModes.orEmpty().toList()
    val bestMode = supported.maxWithOrNull(
        compareBy<Display.Mode> { it.physicalHeight }.thenBy { it.physicalWidth },
    )
    val maxWidth = maxOf(activeWidth, bestMode?.physicalWidth ?: activeWidth)
    val maxHeight = maxOf(activeHeight, bestMode?.physicalHeight ?: activeHeight)

    val summary = supported
        .map { it.physicalWidth to it.physicalHeight }
        .distinct()
        .sortedWith(compareByDescending<Pair<Int, Int>> { it.second }.thenByDescending { it.first })
        .joinToString(", ") { "${it.first}×${it.second}" }
        .ifBlank { "${activeWidth}×${activeHeight}" }

    val (recommended, reason) = recommendSignageResolution(
        maxSupportedHeightPx = maxHeight,
        activeWidthPx = activeWidth,
        activeHeightPx = activeHeight,
        totalRamMb = totalRamMb,
    )

    return TvDisplayCapability(
        activeWidthPx = activeWidth,
        activeHeightPx = activeHeight,
        activeRefreshHz = activeRefresh,
        maxSupportedWidthPx = maxWidth,
        maxSupportedHeightPx = maxHeight,
        totalRamMb = totalRamMb,
        recommended = recommended,
        recommendationReason = reason,
        supportedModesSummary = summary,
    )
}
