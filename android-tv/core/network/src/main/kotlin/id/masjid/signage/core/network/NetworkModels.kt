package id.masjid.signage.core.network

import kotlinx.serialization.Serializable

/** Default JSON codec shared by REST clients, tolerant of forward-compatible server fields. */
val NetworkJson = kotlinx.serialization.json.Json {
    ignoreUnknownKeys = true
    isLenient = true
    coerceInputValues = true
    encodeDefaults = true
}

class HttpStatusException(
    val statusCode: Int,
    val responseBody: String,
    message: String = "HTTP $statusCode: ${responseBody.take(200)}",
) : RuntimeException(message)

data class HttpResponseWithClock<out T>(
    val data: T,
    val httpDateHeader: String?,
    val eTag: String? = null,
)

data class SyncPollResult(
    val syncVersion: Long?,
    val notModified: Boolean,
    val eTag: String?,
    val httpDateHeader: String?,
)

@Serializable
data class FirebaseAuthSession(
    val idToken: String,
    val refreshToken: String,
    val localId: String,
    val expiresAtEpochMs: Long,
)

@Serializable
internal data class FirebaseSignUpRequest(
    val returnSecureToken: Boolean = true,
)

@Serializable
internal data class FirebaseSignUpResponse(
    val idToken: String,
    val refreshToken: String,
    val localId: String,
    val expiresIn: String = "3600",
)

@Serializable
internal data class SecureTokenResponse(
    val id_token: String,
    val refresh_token: String,
    val user_id: String,
    val expires_in: String = "3600",
)

@Serializable
data class PrayerOffsetsDto(
    val subuh: Int = 0,
    val terbit: Int = 0,
    val dhuha: Int = 0,
    val zuhur: Int = 0,
    val asar: Int = 0,
    val magrib: Int = 0,
    val isya: Int = 0,
)

@Serializable
data class IqamahDurationsDto(
    val subuh: Int = 600,
    val zuhur: Int = 420,
    val asar: Int = 420,
    val magrib: Int = 300,
    val isya: Int = 420,
)

@Serializable
data class PhaseDurationsDto(
    val preAdhanSubuh: Int = 600,
    val preAdhanDefault: Int = 300,
    val adhan: Int = 210,
    val iqamah: IqamahDurationsDto = IqamahDurationsDto(),
    val prayer: Int = 600,
    val khutbahQuiet: Int = 2700,
)

@Serializable
data class PrayerSwitchMapDto(
    val subuh: Boolean = false,
    val zuhur: Boolean = false,
    val asar: Boolean = false,
    val magrib: Boolean = false,
    val isya: Boolean = false,
)

@Serializable
data class AudioSettingsDto(
    val tarhim: PrayerSwitchMapDto = PrayerSwitchMapDto(subuh = true),
    val beep: PrayerSwitchMapDto = PrayerSwitchMapDto(
        subuh = true,
        zuhur = true,
        asar = true,
        magrib = true,
        isya = true,
    ),
)

@Serializable
data class StandbyConfigDto(
    val enabled: Boolean = true,
    val startTime: String = "22:30",
    val endTime: String = "03:00",
    val wakeEarlyMinutes: Int = 15,
)

@Serializable
data class FinanceDisplayConfigDto(
    val showOnTv: Boolean = true,
    val cycleMode: String = "FRIDAY_TO_THURSDAY",
    val customStartDate: String = "",
    val customEndDate: String = "",
)

@Serializable
data class AiQuotesConfigDto(
    val enabled: Boolean = true,
    val maxActiveAiQuotes: Int = 2,
    val allowedKinds: List<String> = listOf("QURAN", "HADITH_SHAHIH"),
    val lastGeneratedAt: Long = 0L,
    val lastModel: String = "",
    val validFrom: String = "",
    val validUntil: String = "",
)

@Serializable
data class AiQuoteEntryDto(
    val corpusId: String = "",
    val kind: String = "QURAN",
    val text: String = "",
    val source: String = "",
)

@Serializable
data class SectionUpdatedAtDto(
    val identity: Long = 0L,
    val prayer: Long = 0L,
    val audio: Long = 0L,
    val standby: Long = 0L,
    val financeDisplay: Long = 0L,
    val aiQuotes: Long = 0L,
)

@Serializable
data class MosqueConfigDto(
    val name: String = "",
    val address: String = "",
    val latitude: Double = -6.5569,
    val longitude: Double = 107.4421,
    val elevationM: Double = 80.0,
    val logoUrl: String = "",
    val logoStoragePath: String = "",
    val logoSha256: String = "",
    val hijriOffsetDays: Int = 0,
    val prayerOffsets: PrayerOffsetsDto = PrayerOffsetsDto(),
    val phaseDurationsSec: PhaseDurationsDto = PhaseDurationsDto(),
    val audioSettings: AudioSettingsDto = AudioSettingsDto(),
    val standby: StandbyConfigDto = StandbyConfigDto(),
    val financeDisplay: FinanceDisplayConfigDto = FinanceDisplayConfigDto(),
    val aiQuotes: AiQuotesConfigDto = AiQuotesConfigDto(),
    val slideIntervalSec: Int = 18,
    val prayerSource: String = "AUTO",
    val myquranCityId: String = "38af86134b65d0f10fe33d30dd76442e",
    val sectionUpdatedAt: SectionUpdatedAtDto = SectionUpdatedAtDto(),
)

@Serializable
data class MosqueMetaDto(
    val syncVersion: Long = 0L,
    val lastUpdated: Long = 0L,
)

@Serializable
data class FridayOfficersDto(
    val date: String = "",
    val imamKhatib: String = "",
    val muadzin: String = "",
    val displayRule: String = "EVERYDAY",
)

@Serializable
data class QuoteDto(
    val text: String = "",
    val source: String = "",
    val order: Int = 0,
    val active: Boolean = true,
)

@Serializable
data class RunningTextDto(
    val text: String = "",
    val order: Int = 0,
    val active: Boolean = true,
)

@Serializable
data class MediaItemDto(
    val type: String = "IMAGE",
    val url: String = "",
    val storagePath: String = "",
    val sha256: String = "",
    val sizeBytes: Long = 0L,
    val durationSec: Int = 18,
    val order: Int = 0,
    val title: String? = null,
    val expiresAt: String? = null,
)

@Serializable
data class RecentTransactionDto(
    val date: String = "",
    val type: String = "IN",
    val title: String = "",
    val amount: Long = 0L,
)

@Serializable
data class FinanceSummaryDto(
    val periodStart: String = "",
    val periodEnd: String = "",
    val periodLabel: String = "",
    val cycleMode: String = "FRIDAY_TO_THURSDAY",
    val openingBalance: Long = 0L,
    val totalIncome: Long = 0L,
    val totalExpense: Long = 0L,
    val closingBalance: Long = 0L,
    val recentTransactions: List<RecentTransactionDto> = emptyList(),
    val computedAt: Long = 0L,
    val ledgerRev: Long = 0L,
)

@Serializable
data class MosquePayloadDto(
    val meta: MosqueMetaDto = MosqueMetaDto(),
    val config: MosqueConfigDto = MosqueConfigDto(),
    val fridayOfficers: FridayOfficersDto? = null,
    val quotes: Map<String, QuoteDto> = emptyMap(),
    val aiQuoteSchedule: Map<String, Map<String, List<AiQuoteEntryDto>>> = emptyMap(),
    val runningTexts: Map<String, RunningTextDto> = emptyMap(),
    val mediaItems: Map<String, MediaItemDto> = emptyMap(),
    val financeSummary: FinanceSummaryDto? = null,
)

@Serializable
data class DeviceHealthPayloadDto(
    val appVersion: String,
    val pssMb: Int,
    val freeStorageMb: Long,
    val lastSyncAt: Long,
    val ts: Long,
)

@Serializable
internal data class PairingCodeRequestDto(
    val uid: String,
    val createdAt: Map<String, String> = mapOf(".sv" to "timestamp"),
)

@Serializable
data class MyQuranDailySlotDto(
    val tanggal: String = "",
    val imsak: String = "",
    val subuh: String = "",
    val terbit: String = "",
    val dhuha: String = "",
    val dzuhur: String = "",
    val ashar: String = "",
    val maghrib: String = "",
    val isya: String = "",
)

@Serializable
data class MyQuranMonthlyDataDto(
    val id: String = "",
    val kabko: String = "",
    val prov: String = "",
    val jadwal: Map<String, MyQuranDailySlotDto> = emptyMap(),
)

@Serializable
data class MyQuranMonthlyResponseDto(
    val status: Boolean = false,
    val data: MyQuranMonthlyDataDto? = null,
)

@Serializable
data class TvAppReleaseManifestDto(
    val versionCode: Int = 0,
    val versionName: String = "",
    val apkUrl: String = "",
    val sha256: String = "",
    val sizeBytes: Long = 0L,
    val releasedAt: String = "",
    val changelog: String = "",
)

data class OtaManifestPollResult(
    val manifest: TvAppReleaseManifestDto?,
    val notModified: Boolean,
    val eTag: String?,
    val httpDateHeader: String?,
)
