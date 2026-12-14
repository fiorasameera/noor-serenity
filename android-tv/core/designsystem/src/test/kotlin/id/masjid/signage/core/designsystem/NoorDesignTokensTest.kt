package id.masjid.signage.core.designsystem

import androidx.compose.ui.graphics.Color
import com.google.common.truth.Truth.assertThat
import org.junit.Test
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

class NoorDesignTokensTest {
    @Test
    fun primaryCreamPairs_meetWcagAaaContrast() {
        val colors = DefaultNoorColors
        assertThat(contrastRatio(colors.onPrimaryContainer, colors.primaryContainer)).isAtLeast(7.0)
        assertThat(contrastRatio(colors.onPrimary, colors.primary)).isAtLeast(7.0)
        assertThat(contrastRatio(colors.onSurface, colors.surface)).isAtLeast(7.0)
        assertThat(contrastRatio(colors.onSurfaceVariant, colors.neutral)).isAtLeast(7.0)
        assertThat(contrastRatio(colors.onSecondaryContainer, colors.secondaryContainer)).isAtLeast(7.0)
    }

    @Test
    fun warmGoldAccent_meetsWcagLargeTextAndFocusRingContrastOnDeepEmerald() {
        val colors = DefaultNoorColors
        assertThat(contrastRatio(colors.tertiary, colors.primaryContainer)).isAtLeast(4.5)
        assertThat(contrastRatio(colors.onTertiary, colors.tertiary)).isAtLeast(4.5)
        assertThat(contrastRatio(colors.nightDim, colors.nightCanvas)).isAtLeast(7.0)
    }

    @Test
    fun scaleFactor_handles720pAnd1080pViewportsProportionally() {
        assertThat(NoorScale.computeFactor(960, 540)).isWithin(0.01f).of(1.0f)
        assertThat(NoorScale.computeFactor(1280, 720)).isWithin(0.01f).of(1.333f)
        assertThat(NoorScale.computeFactor(640, 360)).isEqualTo(0.75f)
    }

    @Test
    fun mergeAndSortInstalledApps_deduplicatesPrefersLeanbackExcludesOwnPackageAndSortsAlphabetically() {
        val leanback = listOf(
            InstalledTvApp("com.google.android.youtube.tv", "MainTv", "YouTube", isLeanbackTv = true),
            InstalledTvApp("id.masjid.signage.tv", "MainActivity", "Signage Masjid", isLeanbackTv = true),
        )
        val standard = listOf(
            InstalledTvApp("com.google.android.youtube.tv", "MainPhone", "YouTube", isLeanbackTv = false),
            InstalledTvApp("com.example.browser", "BrowserAct", "Browser TV", isLeanbackTv = false),
            InstalledTvApp("com.android.vending", "AssetBrowser", "Play Store", isLeanbackTv = false),
        )

        val merged = NoorSystemSettings.mergeAndSortInstalledApps(
            leanbackApps = leanback,
            standardApps = standard,
            ownPackageName = "id.masjid.signage.tv",
        )

        assertThat(merged.map { it.packageName }).containsExactly(
            "com.example.browser",
            "com.android.vending",
            "com.google.android.youtube.tv",
        ).inOrder()
        assertThat(merged.first { it.packageName == "com.google.android.youtube.tv" }.isLeanbackTv).isTrue()
        assertThat(merged.first { it.packageName == "com.google.android.youtube.tv" }.activityName).isEqualTo("MainTv")
        assertThat(merged.first { it.packageName == "com.example.browser" }.isLeanbackTv).isFalse()
    }

    @Test
    fun pickVendorHomeCandidate_excludesOwnAndFallbackHomeAndPrefersTvLauncher() {
        val candidates = listOf(
            HomeLauncherCandidate("id.masjid.signage.tv", "MainActivity"),
            HomeLauncherCandidate("com.android.settings", "com.android.settings.FallbackHome"),
            HomeLauncherCandidate("com.vendor.custom", "com.vendor.custom.Home"),
            HomeLauncherCandidate("com.google.android.tvlauncher", "com.google.android.tvlauncher.MainActivity"),
        )
        val picked = NoorSystemSettings.pickVendorHomeCandidate(candidates, ownPackageName = "id.masjid.signage.tv")
        assertThat(picked?.packageName).isEqualTo("com.google.android.tvlauncher")

        val onlySelfAndFallback = listOf(
            HomeLauncherCandidate("id.masjid.signage.tv", "MainActivity"),
            HomeLauncherCandidate("com.android.settings", "FallbackHome"),
        )
        assertThat(NoorSystemSettings.pickVendorHomeCandidate(onlySelfAndFallback, "id.masjid.signage.tv")).isNull()
    }

    private fun contrastRatio(fg: Color, bg: Color): Double {
        val l1 = relativeLuminance(fg)
        val l2 = relativeLuminance(bg)
        return (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    }

    private fun relativeLuminance(color: Color): Double {
        fun channel(v: Float): Double {
            val c = v.toDouble()
            return if (c <= 0.03928) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * channel(color.red) + 0.7152 * channel(color.green) + 0.0722 * channel(color.blue)
    }
}
