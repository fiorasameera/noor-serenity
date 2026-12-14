package id.masjid.signage.tv.sync

import id.masjid.signage.core.database.MosqueConfigEntity
import id.masjid.signage.core.network.MosqueConfigDto
import id.masjid.signage.core.network.NetworkJson
import id.masjid.signage.core.prayer.AudioSettings
import id.masjid.signage.core.prayer.FardhuAudioFlags
import id.masjid.signage.core.prayer.IqamahDurationsSec
import id.masjid.signage.core.prayer.PhaseDurationsSec
import id.masjid.signage.core.prayer.PrayerEngineConfig
import id.masjid.signage.core.prayer.PrayerOffsets
import id.masjid.signage.core.prayer.StandbyConfig
import kotlinx.serialization.Serializable

object ConfigSectionKeys {
    const val IDENTITY = "identity"
    const val PRAYER = "prayer"
    const val AUDIO = "audio"
    const val STANDBY = "standby"
    const val FINANCE_DISPLAY = "financeDisplay"
    const val AI_QUOTES = "aiQuotes"
}

@Serializable
data class IdentitySectionPayload(
    val name: String = "Masjid Royal Campaka",
    val address: String = "Perumnas Royal Campaka Purwakarta",
    val logoUrl: String = "",
    val logoSha256: String = "",
    val slideIntervalSec: Int = 18,
    val prayerSource: String = "AUTO",
    val myquranCityId: String = "38af86134b65d0f10fe33d30dd76442e",
)

@Serializable
data class PrayerSectionPayload(
    val latitude: Double = -6.5569,
    val longitude: Double = 107.4421,
    val elevationM: Double = 80.0,
    val hijriOffsetDays: Int = 0,
    val prayerOffsets: PrayerOffsets = PrayerOffsets(),
    val phaseDurationsSec: PhaseDurationsSec = PhaseDurationsSec(),
)

@Serializable
data class AudioSectionPayload(
    val audioSettings: AudioSettings = AudioSettings(),
)

@Serializable
data class StandbySectionPayload(
    val standby: StandbyConfig = StandbyConfig(),
)

@Serializable
data class FinanceDisplaySectionPayload(
    val showOnTv: Boolean = true,
    val cycleMode: String = "FRIDAY_TO_THURSDAY",
    val customStartDate: String = "",
    val customEndDate: String = "",
)

@Serializable
data class AiQuotesSectionPayload(
    val enabled: Boolean = true,
    val maxActiveAiQuotes: Int = 2,
    val allowedKinds: List<String> = listOf("QURAN", "HADITH_SHAHIH"),
)

data class ResolvedMosqueSettings(
    val identity: IdentitySectionPayload = IdentitySectionPayload(),
    val prayerConfig: PrayerEngineConfig = PrayerEngineConfig(),
    val showFinanceOnTv: Boolean = true,
    val financeCycleMode: String = "FRIDAY_TO_THURSDAY",
    val financeCustomStartDate: String = "",
    val financeCustomEndDate: String = "",
    val aiQuotesEnabled: Boolean = true,
    val maxActiveAiQuotes: Int = 2,
)

object MosqueConfigMapper {
    fun decodeSections(rows: List<MosqueConfigEntity>): ResolvedMosqueSettings {
        val byKey = rows.associateBy { it.section }
        val identity = byKey[ConfigSectionKeys.IDENTITY]?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<IdentitySectionPayload>(it) }.getOrNull()
        } ?: IdentitySectionPayload()

        val prayer = byKey[ConfigSectionKeys.PRAYER]?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<PrayerSectionPayload>(it) }.getOrNull()
        } ?: PrayerSectionPayload()

        val audio = byKey[ConfigSectionKeys.AUDIO]?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<AudioSectionPayload>(it) }.getOrNull()
        } ?: AudioSectionPayload()

        val standby = byKey[ConfigSectionKeys.STANDBY]?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<StandbySectionPayload>(it) }.getOrNull()
        } ?: StandbySectionPayload()

        val financeDisplay = byKey[ConfigSectionKeys.FINANCE_DISPLAY]?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<FinanceDisplaySectionPayload>(it) }.getOrNull()
        } ?: FinanceDisplaySectionPayload()

        val aiQuotes = byKey[ConfigSectionKeys.AI_QUOTES]?.jsonPayload?.let {
            runCatching { NetworkJson.decodeFromString<AiQuotesSectionPayload>(it) }.getOrNull()
        } ?: AiQuotesSectionPayload()

        return ResolvedMosqueSettings(
            identity = identity,
            prayerConfig = PrayerEngineConfig(
                latitude = prayer.latitude,
                longitude = prayer.longitude,
                elevationM = prayer.elevationM,
                hijriOffsetDays = prayer.hijriOffsetDays,
                prayerOffsets = prayer.prayerOffsets,
                phaseDurationsSec = prayer.phaseDurationsSec,
                audioSettings = audio.audioSettings,
                standby = standby.standby,
            ),
            showFinanceOnTv = financeDisplay.showOnTv,
            financeCycleMode = financeDisplay.cycleMode,
            financeCustomStartDate = financeDisplay.customStartDate,
            financeCustomEndDate = financeDisplay.customEndDate,
            aiQuotesEnabled = aiQuotes.enabled,
            maxActiveAiQuotes = aiQuotes.maxActiveAiQuotes.coerceIn(1, 3),
        )
    }

    /**
     * Merges incoming RTDB config sections against locally persisted rows using Last-Writer-Wins
     * per section so local D-Pad edits are preserved until superseded by newer Web Portal saves.
     */
    fun mergeCloudSectionsLww(
        existingRows: Map<String, MosqueConfigEntity>,
        remote: MosqueConfigDto,
        fallbackNowMs: Long,
        overwriteLocal: Boolean = false,
    ): List<MosqueConfigEntity> {
        val ts = remote.sectionUpdatedAt
        val candidates = listOf(
            buildEntity(
                section = ConfigSectionKeys.IDENTITY,
                json = NetworkJson.encodeToString(
                    IdentitySectionPayload(
                        name = remote.name,
                        address = remote.address,
                        logoUrl = remote.logoUrl,
                        logoSha256 = remote.logoSha256,
                        slideIntervalSec = remote.slideIntervalSec,
                        prayerSource = remote.prayerSource,
                        myquranCityId = remote.myquranCityId,
                    ),
                ),
                cloudTs = ts.identity.takeIf { it > 0L } ?: fallbackNowMs,
            ),
            buildEntity(
                section = ConfigSectionKeys.PRAYER,
                json = NetworkJson.encodeToString(
                    PrayerSectionPayload(
                        latitude = remote.latitude,
                        longitude = remote.longitude,
                        elevationM = remote.elevationM,
                        hijriOffsetDays = remote.hijriOffsetDays,
                        prayerOffsets = PrayerOffsets(
                            subuh = remote.prayerOffsets.subuh,
                            terbit = remote.prayerOffsets.terbit,
                            dhuha = remote.prayerOffsets.dhuha,
                            zuhur = remote.prayerOffsets.zuhur,
                            asar = remote.prayerOffsets.asar,
                            magrib = remote.prayerOffsets.magrib,
                            isya = remote.prayerOffsets.isya,
                        ),
                        phaseDurationsSec = PhaseDurationsSec(
                            preAdhanSubuh = remote.phaseDurationsSec.preAdhanSubuh,
                            preAdhanDefault = remote.phaseDurationsSec.preAdhanDefault,
                            adhan = remote.phaseDurationsSec.adhan,
                            iqamah = IqamahDurationsSec(
                                subuh = remote.phaseDurationsSec.iqamah.subuh,
                                zuhur = remote.phaseDurationsSec.iqamah.zuhur,
                                asar = remote.phaseDurationsSec.iqamah.asar,
                                magrib = remote.phaseDurationsSec.iqamah.magrib,
                                isya = remote.phaseDurationsSec.iqamah.isya,
                            ),
                            prayer = remote.phaseDurationsSec.prayer,
                            khutbahQuiet = remote.phaseDurationsSec.khutbahQuiet,
                        ),
                    ),
                ),
                cloudTs = ts.prayer.takeIf { it > 0L } ?: fallbackNowMs,
            ),
            buildEntity(
                section = ConfigSectionKeys.AUDIO,
                json = NetworkJson.encodeToString(
                    AudioSectionPayload(
                        audioSettings = AudioSettings(
                            tarhim = FardhuAudioFlags(
                                subuh = remote.audioSettings.tarhim.subuh,
                                zuhur = remote.audioSettings.tarhim.zuhur,
                                asar = remote.audioSettings.tarhim.asar,
                                magrib = remote.audioSettings.tarhim.magrib,
                                isya = remote.audioSettings.tarhim.isya,
                            ),
                            beep = FardhuAudioFlags(
                                subuh = remote.audioSettings.beep.subuh,
                                zuhur = remote.audioSettings.beep.zuhur,
                                asar = remote.audioSettings.beep.asar,
                                magrib = remote.audioSettings.beep.magrib,
                                isya = remote.audioSettings.beep.isya,
                            ),
                        ),
                    ),
                ),
                cloudTs = ts.audio.takeIf { it > 0L } ?: fallbackNowMs,
            ),
            buildEntity(
                section = ConfigSectionKeys.STANDBY,
                json = NetworkJson.encodeToString(
                    StandbySectionPayload(
                        standby = StandbyConfig(
                            enabled = remote.standby.enabled,
                            startTime = remote.standby.startTime,
                            endTime = remote.standby.endTime,
                            wakeEarlyMinutes = remote.standby.wakeEarlyMinutes,
                        ),
                    ),
                ),
                cloudTs = ts.standby.takeIf { it > 0L } ?: fallbackNowMs,
            ),
            buildEntity(
                section = ConfigSectionKeys.FINANCE_DISPLAY,
                json = NetworkJson.encodeToString(
                    FinanceDisplaySectionPayload(
                        showOnTv = remote.financeDisplay.showOnTv,
                        cycleMode = remote.financeDisplay.cycleMode,
                        customStartDate = remote.financeDisplay.customStartDate,
                        customEndDate = remote.financeDisplay.customEndDate,
                    ),
                ),
                cloudTs = ts.financeDisplay.takeIf { it > 0L } ?: fallbackNowMs,
            ),
            buildEntity(
                section = ConfigSectionKeys.AI_QUOTES,
                json = NetworkJson.encodeToString(
                    AiQuotesSectionPayload(
                        enabled = remote.aiQuotes.enabled,
                        maxActiveAiQuotes = remote.aiQuotes.maxActiveAiQuotes.coerceIn(1, 3),
                        allowedKinds = remote.aiQuotes.allowedKinds,
                    ),
                ),
                cloudTs = ts.aiQuotes.takeIf { it > 0L } ?: fallbackNowMs,
            ),
        )

        return candidates.mapNotNull { incoming ->
            val current = existingRows[incoming.section]
            val shouldOverwrite = overwriteLocal ||
                current == null ||
                current.source != "LOCAL" ||
                current.updatedAtEpochMs > 2_524_608_000_000L ||
                incoming.updatedAtEpochMs >= current.updatedAtEpochMs
            if (shouldOverwrite) incoming else null
        }
    }

    private fun buildEntity(section: String, json: String, cloudTs: Long): MosqueConfigEntity =
        MosqueConfigEntity(
            section = section,
            jsonPayload = json,
            updatedAtEpochMs = cloudTs,
            source = "CLOUD",
        )
}
