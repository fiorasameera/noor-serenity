package id.masjid.signage.core.designsystem

import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Immutable
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.min

val PlusJakartaSansFontFamily = FontFamily(
    Font(R.font.plus_jakarta_sans_regular, FontWeight.Normal),
    Font(R.font.plus_jakarta_sans_medium, FontWeight.Medium),
    Font(R.font.plus_jakarta_sans_semibold, FontWeight.SemiBold),
    Font(R.font.plus_jakarta_sans_bold, FontWeight.Bold),
)

val JetBrainsMonoFontFamily = FontFamily(
    Font(R.font.jetbrains_mono_semibold, FontWeight.SemiBold),
    Font(R.font.jetbrains_mono_bold, FontWeight.Bold),
)

@Immutable
data class NoorTypography(
    val tvCountdown: TextStyle,
    val tvClock: TextStyle,
    val tvClockSeconds: TextStyle,
    val tvDisplay: TextStyle,
    val tvPhaseHeadline: TextStyle,
    val tvHeroTitle: TextStyle,
    val tvSectionTitle: TextStyle,
    val tvPrayerName: TextStyle,
    val tvPrayerTimeLarge: TextStyle,
    val tvPrayerTime: TextStyle,
    val tvBody: TextStyle,
    val tvLabel: TextStyle,
    val tvCaption: TextStyle,
    val portalH1: TextStyle,
    val portalH2: TextStyle,
    val portalBody: TextStyle,
    val portalMono: TextStyle,
    val portalLabel: TextStyle,
)

/**
 * Scales 10-foot TV typography relative to a canonical 960x540 dp TV viewport so 720p and
 * 1080p televisions maintain consistent safe margins and back-row readability.
 */
object NoorScale {
    fun computeFactor(screenWidthDp: Int, screenHeightDp: Int): Float {
        if (screenWidthDp <= 0 || screenHeightDp <= 0) return 1f
        val widthRatio = screenWidthDp / 960f
        val heightRatio = screenHeightDp / 540f
        return min(widthRatio, heightRatio).coerceIn(0.75f, 1.75f)
    }

    fun typographyFor(tvFactor: Float = 1f): NoorTypography {
        // Clamp TV factor softly when mapping DESIGN.md px reference specs to Android dp/sp.
        val s = tvFactor * 0.56f
        return NoorTypography(
            tvCountdown = TextStyle(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (120f * s).sp,
                lineHeight = (120f * s).sp,
                letterSpacing = (-0.02f * 120f * s).sp,
                fontFeatureSettings = "tnum",
            ),
            tvClock = TextStyle(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (68f * s).sp,
                lineHeight = (71f * s).sp,
                letterSpacing = (-0.02f * 68f * s).sp,
                fontFeatureSettings = "tnum",
            ),
            tvClockSeconds = TextStyle(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.SemiBold,
                fontSize = (34f * s).sp,
                lineHeight = (38f * s).sp,
                fontFeatureSettings = "tnum",
            ),
            tvDisplay = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (40f * s).sp,
                lineHeight = (46f * s).sp,
                letterSpacing = (-0.01f * 40f * s).sp,
            ),
            tvPhaseHeadline = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (54f * s).sp,
                lineHeight = (60f * s).sp,
                letterSpacing = (-0.02f * 54f * s).sp,
            ),
            tvHeroTitle = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (32f * s).sp,
                lineHeight = (40f * s).sp,
            ),
            tvSectionTitle = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (28f * s).sp,
                lineHeight = (34f * s).sp,
            ),
            tvPrayerName = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (23f * s).sp,
                lineHeight = (27f * s).sp,
                letterSpacing = (0.06f * 23f * s).sp,
            ),
            tvPrayerTimeLarge = TextStyle(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (46f * s).sp,
                lineHeight = (50f * s).sp,
                letterSpacing = (-0.01f * 46f * s).sp,
                fontFeatureSettings = "tnum",
            ),
            tvPrayerTime = TextStyle(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = (32f * s).sp,
                lineHeight = (35f * s).sp,
                fontFeatureSettings = "tnum",
            ),
            tvBody = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = (26f * s).sp,
                lineHeight = (36f * s).sp,
            ),
            tvLabel = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.SemiBold,
                fontSize = (18f * s).sp,
                lineHeight = (24f * s).sp,
                letterSpacing = (0.04f * 18f * s).sp,
            ),
            tvCaption = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Medium,
                fontSize = (16f * s).sp,
                lineHeight = (22f * s).sp,
            ),
            portalH1 = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Bold,
                fontSize = 24.sp,
                lineHeight = 30.sp,
            ),
            portalH2 = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.SemiBold,
                fontSize = 18.sp,
                lineHeight = 24.sp,
            ),
            portalBody = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.Normal,
                fontSize = 15.sp,
                lineHeight = 22.sp,
            ),
            portalMono = TextStyle(
                fontFamily = JetBrainsMonoFontFamily,
                fontWeight = FontWeight.SemiBold,
                fontSize = 15.sp,
                lineHeight = 20.sp,
                fontFeatureSettings = "tnum",
            ),
            portalLabel = TextStyle(
                fontFamily = PlusJakartaSansFontFamily,
                fontWeight = FontWeight.SemiBold,
                fontSize = 13.sp,
                lineHeight = 18.sp,
            ),
        )
    }
}

@Immutable
data class NoorShapes(
    val none: RoundedCornerShape = RoundedCornerShape(0.dp),
    val sm: RoundedCornerShape = RoundedCornerShape(6.dp),
    val md: RoundedCornerShape = RoundedCornerShape(10.dp),
    val lg: RoundedCornerShape = RoundedCornerShape(16.dp),
    val xl: RoundedCornerShape = RoundedCornerShape(24.dp),
    val full: androidx.compose.foundation.shape.CornerBasedShape = CircleShape,
)

@Immutable
data class NoorSpacing(
    val xs: Dp = 4.dp,
    val sm: Dp = 8.dp,
    val md: Dp = 16.dp,
    val lg: Dp = 24.dp,
    val xl: Dp = 32.dp,
    val tvSafeMargin: Dp = 24.dp,
) {
    fun scaled(factor: Float): NoorSpacing = NoorSpacing(
        xs = (4f * factor).dp,
        sm = (8f * factor).dp,
        md = (14f * factor).dp,
        lg = (20f * factor).dp,
        xl = (28f * factor).dp,
        tvSafeMargin = (24f * factor).dp,
    )
}
