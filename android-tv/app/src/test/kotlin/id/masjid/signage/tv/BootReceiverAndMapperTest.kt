package id.masjid.signage.tv

import android.content.Intent
import com.google.common.truth.Truth.assertThat
import id.masjid.signage.core.database.MosqueConfigEntity
import id.masjid.signage.core.designsystem.SignageDisplayResolution
import id.masjid.signage.core.designsystem.TvDisplayModeCandidate
import id.masjid.signage.core.designsystem.computeEffectiveSignageDensity
import id.masjid.signage.core.designsystem.recommendSignageResolution
import id.masjid.signage.core.designsystem.selectPreferredDisplayModeId
import id.masjid.signage.core.network.MosqueConfigDto
import id.masjid.signage.core.network.SectionUpdatedAtDto
import id.masjid.signage.tv.boot.BootReceiver
import id.masjid.signage.tv.sync.ConfigSectionKeys
import id.masjid.signage.tv.sync.MosqueConfigMapper
import org.junit.Test

class BootReceiverAndMapperTest {
    @Test
    fun bootReceiver_matchesAllPowerRecoveryActionsOnlyWhenActivityNotVisible() {
        assertThat(BootReceiver.shouldLaunchOnBoot(Intent.ACTION_BOOT_COMPLETED, isMainVisible = false)).isTrue()
        assertThat(BootReceiver.shouldLaunchOnBoot(Intent.ACTION_LOCKED_BOOT_COMPLETED, isMainVisible = false)).isTrue()
        assertThat(BootReceiver.shouldLaunchOnBoot("android.intent.action.QUICKBOOT_POWERON", isMainVisible = false)).isTrue()
        assertThat(BootReceiver.shouldLaunchOnBoot("com.htc.intent.action.QUICKBOOT_POWERON", isMainVisible = false)).isTrue()

        // Must avoid duplicate start if MainActivity already resumed as HOME launcher.
        assertThat(BootReceiver.shouldLaunchOnBoot(Intent.ACTION_BOOT_COMPLETED, isMainVisible = true)).isFalse()
        assertThat(BootReceiver.shouldLaunchOnBoot("android.intent.action.AIRPLANE_MODE", isMainVisible = false)).isFalse()
    }

    @Test
    fun mergeCloudSectionsLww_preservesNewerLocalAdminOverrides_andAcceptsNewerCloud() {
        val localIdentity = MosqueConfigEntity(
            section = ConfigSectionKeys.IDENTITY,
            jsonPayload = """{"name":"Nama Lokal Terbaru"}""",
            updatedAtEpochMs = 2_000L,
            source = "LOCAL",
        )
        val localStandby = MosqueConfigEntity(
            section = ConfigSectionKeys.STANDBY,
            jsonPayload = """{"standby":{"enabled":false}}""",
            updatedAtEpochMs = 1_000L,
            source = "LOCAL",
        )
        val existing = mapOf(
            ConfigSectionKeys.IDENTITY to localIdentity,
            ConfigSectionKeys.STANDBY to localStandby,
        )

        val remote = MosqueConfigDto(
            name = "Nama Cloud Lama",
            address = "Alamat Cloud",
            sectionUpdatedAt = SectionUpdatedAtDto(
                identity = 1_500L, // Older than local 2_000L -> local preserved!
                prayer = 3_000L,
                audio = 3_000L,
                standby = 3_500L, // Newer than local 1_000L -> cloud overwrites!
                financeDisplay = 3_000L,
            ),
        )

        val merged = MosqueConfigMapper.mergeCloudSectionsLww(existing, remote, fallbackNowMs = 3_000L)
        val updatedSections = merged.map { it.section }

        assertThat(updatedSections).doesNotContain(ConfigSectionKeys.IDENTITY)
        assertThat(updatedSections).containsAtLeast(
            ConfigSectionKeys.PRAYER,
            ConfigSectionKeys.AUDIO,
            ConfigSectionKeys.STANDBY,
            ConfigSectionKeys.FINANCE_DISPLAY,
        )

        val forced = MosqueConfigMapper.mergeCloudSectionsLww(existing, remote, fallbackNowMs = 3_000L, overwriteLocal = true)
        assertThat(forced.map { it.section }).contains(ConfigSectionKeys.IDENTITY)
    }

    @Test
    fun selectPreferred1080pModeId_picks1080p60HzWhenExposed_andNoOpsOnLocked720pOrAlreadyActive() {
        val mixedModes = listOf(
            DisplayModeCandidate(modeId = 1, width = 1280, height = 720, refreshRateHz = 60f),
            DisplayModeCandidate(modeId = 2, width = 1920, height = 1080, refreshRateHz = 30f),
            DisplayModeCandidate(modeId = 3, width = 1920, height = 1080, refreshRateHz = 60f),
            DisplayModeCandidate(modeId = 4, width = 3840, height = 2160, refreshRateHz = 60f),
        )
        assertThat(selectPreferred1080pModeId(mixedModes, currentModeId = 1)).isEqualTo(3)
        assertThat(selectPreferred1080pModeId(mixedModes, currentModeId = 3)).isNull()

        val locked720pOnly = listOf(
            DisplayModeCandidate(modeId = 1, width = 1280, height = 720, refreshRateHz = 60f),
        )
        assertThat(selectPreferred1080pModeId(locked720pOnly, currentModeId = 1)).isNull()
    }

    @Test
    fun recommendSignageResolution_selectsHardwareOptimalPreset() {
        val (fullHdRec, _) = recommendSignageResolution(
            maxSupportedHeightPx = 1080,
            activeWidthPx = 1920,
            activeHeightPx = 1080,
            totalRamMb = 2048L,
        )
        assertThat(fullHdRec).isEqualTo(SignageDisplayResolution.RES_1080P)

        val (hdLockedPanelRec, _) = recommendSignageResolution(
            maxSupportedHeightPx = 720,
            activeWidthPx = 1280,
            activeHeightPx = 720,
            totalRamMb = 912L,
        )
        assertThat(hdLockedPanelRec).isEqualTo(SignageDisplayResolution.RES_720P)

        val (hdLowRam1080pRec, _) = recommendSignageResolution(
            maxSupportedHeightPx = 1080,
            activeWidthPx = 1280,
            activeHeightPx = 720,
            totalRamMb = 912L,
        )
        assertThat(hdLowRam1080pRec).isEqualTo(SignageDisplayResolution.RES_720P)

        val (lowRamRec, _) = recommendSignageResolution(
            maxSupportedHeightPx = 720,
            activeWidthPx = 1280,
            activeHeightPx = 720,
            totalRamMb = 512L,
        )
        assertThat(lowRamRec).isEqualTo(SignageDisplayResolution.RES_360P)
    }

    @Test
    fun selectPreferredDisplayModeId_andComputeEffectiveSignageDensity_scaleDistinctlyPerPreset() {
        val modes = listOf(
            TvDisplayModeCandidate(modeId = 10, width = 640, height = 360, refreshRateHz = 60f),
            TvDisplayModeCandidate(modeId = 11, width = 1280, height = 720, refreshRateHz = 60f),
            TvDisplayModeCandidate(modeId = 12, width = 1920, height = 1080, refreshRateHz = 60f),
        )
        assertThat(selectPreferredDisplayModeId(modes, 11, SignageDisplayResolution.RES_1080P)).isEqualTo(12)
        assertThat(selectPreferredDisplayModeId(modes, 12, SignageDisplayResolution.RES_720P)).isEqualTo(11)
        assertThat(selectPreferredDisplayModeId(modes, 11, SignageDisplayResolution.RES_360P)).isEqualTo(10)
        assertThat(selectPreferredDisplayModeId(modes, 11, SignageDisplayResolution.AUTO)).isNull()

        val density1080 = computeEffectiveSignageDensity(720, 1.33125f, 1.0f, SignageDisplayResolution.RES_1080P)
        val density720 = computeEffectiveSignageDensity(720, 1.33125f, 1.0f, SignageDisplayResolution.RES_720P)
        val density360 = computeEffectiveSignageDensity(720, 1.33125f, 1.0f, SignageDisplayResolution.RES_360P)
        val densityAuto = computeEffectiveSignageDensity(720, 1.33125f, 1.0f, SignageDisplayResolution.AUTO)

        // Lower logical height target -> higher density (bigger elements on screen); 1080p -> lower density (more room)
        assertThat(density1080.density).isLessThan(density720.density)
        assertThat(density720.density).isLessThan(density360.density)
        assertThat(density360.fontScale).isGreaterThan(density720.fontScale)
        assertThat(densityAuto.density).isEqualTo(1.33125f)
        assertThat(density1080.density).isAtLeast(0.65f)
        assertThat(density1080.density).isAtMost(3.5f)
        assertThat(density360.density).isAtLeast(0.65f)
        assertThat(density360.density).isAtMost(3.5f)
    }
}
