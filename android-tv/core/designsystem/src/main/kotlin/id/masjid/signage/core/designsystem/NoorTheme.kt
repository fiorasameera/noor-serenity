package id.masjid.signage.core.designsystem

import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.platform.LocalConfiguration

val LocalNoorColors = staticCompositionLocalOf { DefaultNoorColors }
val LocalNoorTypography = staticCompositionLocalOf { NoorScale.typographyFor(1f) }
val LocalNoorShapes = staticCompositionLocalOf { NoorShapes() }
val LocalNoorSpacing = staticCompositionLocalOf { NoorSpacing() }
val LocalNoorTvScale = staticCompositionLocalOf { 1f }

object NoorTheme {
    val colors: NoorColorPalette
        @Composable get() = LocalNoorColors.current

    val typography: NoorTypography
        @Composable get() = LocalNoorTypography.current

    val shapes: NoorShapes
        @Composable get() = LocalNoorShapes.current

    val spacing: NoorSpacing
        @Composable get() = LocalNoorSpacing.current

    val tvScale: Float
        @Composable get() = LocalNoorTvScale.current
}

@Composable
fun NoorTheme(
    colors: NoorColorPalette = DefaultNoorColors,
    scaleOverride: Float? = null,
    content: @Composable () -> Unit,
) {
    val configuration = LocalConfiguration.current
    val tvScale = scaleOverride ?: NoorScale.computeFactor(
        screenWidthDp = configuration.screenWidthDp,
        screenHeightDp = configuration.screenHeightDp,
    )
    val typography = NoorScale.typographyFor(tvScale)
    val spacing = NoorSpacing().scaled(tvScale)
    val shapes = NoorShapes()

    CompositionLocalProvider(
        LocalNoorColors provides colors,
        LocalNoorTypography provides typography,
        LocalNoorShapes provides shapes,
        LocalNoorSpacing provides spacing,
        LocalNoorTvScale provides tvScale,
    ) {
        MaterialTheme(
            colorScheme = colors.toMaterial3LightScheme(),
            content = content,
        )
    }
}
