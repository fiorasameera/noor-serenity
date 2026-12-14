package id.masjid.signage.core.designsystem

import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Immutable
import androidx.compose.ui.graphics.Color

/**
 * Noor Serenity palette tokens sourced from DESIGN.md with architectural tonal & accent roles.
 */
@Immutable
data class NoorColorPalette(
    val primary: Color = Color(0xFF145A41),
    val onPrimary: Color = Color(0xFFFAF6EE),
    val primaryHover: Color = Color(0xFF0E4431),
    val primaryContainer: Color = Color(0xFF0B3B2B),
    val onPrimaryContainer: Color = Color(0xFFFAF6EE),
    val secondary: Color = Color(0xFF12503B),
    val onSecondary: Color = Color(0xFFF3ECDF),
    val secondaryContainer: Color = Color(0xFFE3EFE8),
    val onSecondaryContainer: Color = Color(0xFF1A4D38),
    val tertiary: Color = Color(0xFFD9B45B),
    val onTertiary: Color = Color(0xFF0B3B2B),
    val tertiaryContainer: Color = Color(0xFFDFC37C),
    val onTertiaryContainer: Color = Color(0xFF11241B),
    val neutral: Color = Color(0xFFFAF6EE),
    val surface: Color = Color(0xFFFFFDF8),
    val surfaceContainer: Color = Color(0xFFF3ECDF),
    val surfaceContainerHigh: Color = Color(0xFFEFE6D5),
    val onSurface: Color = Color(0xFF11241B),
    val onSurfaceVariant: Color = Color(0xFF3B4F43),
    val outline: Color = Color(0xFF7A7262),
    val outlineSubtle: Color = Color(0x407A7262),
    val error: Color = Color(0xFF9E2A2B),
    val onError: Color = Color(0xFFFAF6EE),
    val errorContainer: Color = Color(0xFFFBEAE8),
    val onErrorContainer: Color = Color(0xFF7A1C1D),
    val nightCanvas: Color = Color(0xFF070A08),
    val onNightCanvas: Color = Color(0xFFF5EDE0),
    val nightDim: Color = Color(0xFFA69F90),
    val emeraldDeep: Color = Color(0xFF072B1F),
    val emeraldBorder: Color = Color(0xFF1E6A4E),
    val brassHairline: Color = Color(0x52D9B45B),
    val brassSoft: Color = Color(0x24D9B45B),
    val surfaceWarm: Color = Color(0xFFF6EFE2),
    val onlineDot: Color = Color(0xFF34D399),
    val warningDot: Color = Color(0xFFF59E0B),
)

val DefaultNoorColors = NoorColorPalette()

internal fun NoorColorPalette.toMaterial3LightScheme() = lightColorScheme(
    primary = primary,
    onPrimary = onPrimary,
    primaryContainer = primaryContainer,
    onPrimaryContainer = onPrimaryContainer,
    secondary = secondary,
    onSecondary = onSecondary,
    secondaryContainer = secondaryContainer,
    onSecondaryContainer = onSecondaryContainer,
    tertiary = tertiary,
    onTertiary = onTertiary,
    tertiaryContainer = tertiaryContainer,
    onTertiaryContainer = onTertiaryContainer,
    background = neutral,
    onBackground = onSurface,
    surface = surface,
    onSurface = onSurface,
    surfaceVariant = surfaceContainer,
    onSurfaceVariant = onSurfaceVariant,
    surfaceContainerLow = surface,
    surfaceContainer = surfaceContainer,
    surfaceContainerHigh = surfaceContainerHigh,
    outline = outline,
    outlineVariant = outlineSubtle,
    error = error,
    onError = onError,
    errorContainer = errorContainer,
    onErrorContainer = onErrorContainer,
)
