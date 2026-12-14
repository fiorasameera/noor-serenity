package id.masjid.signage.feature.admin

import id.masjid.signage.core.database.EventLogEntity
import id.masjid.signage.core.database.FinanceSummaryEntity
import id.masjid.signage.core.database.FridayOfficersEntity
import id.masjid.signage.core.database.MediaItemEntity
import id.masjid.signage.core.database.QuoteEntity
import id.masjid.signage.core.database.RunningTextEntity
import id.masjid.signage.core.designsystem.SignageDisplayResolution
import id.masjid.signage.core.designsystem.TvDisplayCapability
import id.masjid.signage.core.prayer.PrayerEngineConfig
import id.masjid.signage.core.security.LockoutState
import id.masjid.signage.core.security.Pbkdf2Sha256
import id.masjid.signage.core.security.PinLockoutPolicy
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

enum class AdminModule(val number: Int, val title: String, val shortDesc: String) {
    SYNC(1, "Sinkronisasi Manual", "Tarik pembaruan RTDB & jadwal MyQuran"),
    IDENTITY(2, "Identitas Masjid", "Nama resmi, alamat & status logo"),
    PRAYER(3, "Koreksi Sholat & Hijriyah", "Offset +-30 menit, Hijri +-2 hari & sumber hisab"),
    PHASE_AUDIO(4, "Durasi Fase & Audio", "Durasi fase sholat & sakelar Tarhim/Beep"),
    STANDBY(5, "Mode Siaga Malam", "Jam tidur layar & Wake-Early Guard"),
    FINANCE(6, "Tampilkan Laporan Kas", "Sakelar slide kas mingguan pada TV"),
    FRIDAY_OFFICERS(7, "Petugas Jumat", "Imam & Khatib, Muadzin & aturan tayang"),
    QUOTES(8, "Kata Mutiara", "Kelola daftar kutipan & hadits lokal"),
    RUNNING_TEXTS(9, "Running Text", "Kelola pengumuman berjalan di kaki layar"),
    MEDIA(10, "Daftar Media Lokal", "Status cache SHA-256 & penyimpanan TV"),
    DIAGNOSTICS(11, "Diagnosa Sistem", "RAM, penyimpanan, TrustedClock & log event"),
    TV_SYSTEM(12, "Sistem TV & Aplikasi", "Wi-Fi, Pengaturan OS, Launcher & App Drawer"),
    DEMO(13, "Mode Demo (Gladi Resik)", "Simulasi cepat transisi fase & audio"),
}

enum class DemoScenario(val label: String, val description: String) {
    PRE_ADHAN_TO_ADHAN("Pre-Adhan -> Adhan (10 dtk)", "Uji hitung mundur Tarhim & bunyi beep masuk waktu sholat"),
    ADHAN("Adhan Sekarang", "Uji tampilan Adhan Berkumandang & panggilan sholat"),
    PRE_IQAMAH_TO_PRAYER("Pre-Iqamah -> Sholat (10 dtk)", "Uji lingkaran countdown iqamah & redup sholat khusyuk"),
    FRIDAY_KHUTBAH("Mode Hening Khutbah Jumat", "Uji fase Adhan Jumat langsung menuju Khutbah tenang"),
}

enum class AppUpdateStatus {
    IDLE,
    CHECKING,
    UP_TO_DATE,
    UPDATE_AVAILABLE,
    DOWNLOADING,
    READY_TO_INSTALL,
    ERROR,
}

data class AppUpdateUiSnapshot(
    val currentVersionName: String = "1.0.0",
    val currentVersionCode: Int = 1,
    val status: AppUpdateStatus = AppUpdateStatus.IDLE,
    val availableVersionName: String? = null,
    val availableVersionCode: Int? = null,
    val sizeBytes: Long = 0L,
    val changelog: String? = null,
    val downloadProgressPct: Int = 0,
    val canInstallPackages: Boolean = true,
    val lastCheckedAtEpochMs: Long = 0L,
    val errorMessage: String? = null,
)

data class AdminDashboardSnapshot(
    val mosqueId: String,
    val mosqueName: String,
    val address: String,
    val logoUrl: String,
    val syncVersion: Long,
    val lastSyncAtEpochMs: Long,
    val lastSyncError: String?,
    val isOnline: Boolean,
    val slideIntervalSec: Int,
    val prayerSource: String,
    val myQuranCityId: String,
    val showFinanceOnTv: Boolean,
    val financeCycleMode: String,
    val advanceHijriAtMagrib: Boolean,
    val prayerConfig: PrayerEngineConfig,
    val fridayOfficers: FridayOfficersEntity?,
    val quotes: List<QuoteEntity>,
    val runningTexts: List<RunningTextEntity>,
    val mediaItems: List<MediaItemEntity>,
    val financeSummary: FinanceSummaryEntity?,
    val recentLogs: List<EventLogEntity>,
    val pssMb: Int,
    val freeStorageMb: Long,
    val clockStatusLabel: String,
    val overlayGranted: Boolean,
    val demoActiveLabel: String?,
    val appUpdate: AppUpdateUiSnapshot = AppUpdateUiSnapshot(),
    val displayResolution: SignageDisplayResolution = SignageDisplayResolution.AUTO,
    val displayCapability: TvDisplayCapability = TvDisplayCapability(),
)

interface AdminPanelActions {
    fun onTriggerManualSync()
    fun onCheckAppUpdate()
    fun onDownloadAppUpdate()
    fun onInstallDownloadedUpdate()
    fun onSaveIdentity(name: String, address: String)
    fun onSavePrayerConfig(
        config: PrayerEngineConfig,
        prayerSource: String,
        advanceHijriAtMagrib: Boolean,
    )
    fun onTestBeepAudio()
    fun onTestTarhimAudio()
    fun onSaveFinanceVisibility(showOnTv: Boolean)
    fun onSaveFridayOfficers(date: String, imamKhatib: String, muadzin: String, displayRule: String)
    fun onAddLocalQuote(text: String, source: String)
    fun onToggleQuoteActive(id: String, active: Boolean)
    fun onDeleteQuote(id: String)
    fun onAddLocalRunningText(text: String)
    fun onToggleRunningTextActive(id: String, active: Boolean)
    fun onDeleteRunningText(id: String)
    fun onPurgeMediaCache()
    fun onOpenEmergencyClock()
    fun onReopenSetupWizard()
    fun onStartDemo(scenario: DemoScenario)
    fun onStopDemo()
    fun onUserInteraction()
    fun onExitAdmin()
    fun onSelectDisplayResolution(resolution: SignageDisplayResolution) {}
}

sealed interface PinCheckOutcome {
    data object Verified : PinCheckOutcome
    data class WrongPin(val remainingAttempts: Int) : PinCheckOutcome
    data class LockedOut(val remainingSeconds: Long) : PinCheckOutcome
    data object NoPinConfigured : PinCheckOutcome
}

/**
 * Verifies the 6-digit admin PIN asynchronously on Dispatchers.Default and applies K-05 persistent lockout.
 */
object AdminPinAuthenticator {
    suspend fun attemptVerify(
        pin: String,
        storedHash: String?,
        currentLockout: LockoutState,
        nowEpochMs: Long,
        onPersistLockout: suspend (LockoutState) -> Unit,
    ): PinCheckOutcome {
        if (storedHash.isNullOrBlank()) {
            return PinCheckOutcome.NoPinConfigured
        }
        if (currentLockout.isLocked(nowEpochMs)) {
            return PinCheckOutcome.LockedOut(currentLockout.remainingLockSeconds(nowEpochMs))
        }

        val matches = withContext(Dispatchers.Default) {
            Pbkdf2Sha256.verifyPin(pin.toCharArray(), storedHash)
        }

        return if (matches) {
            val cleared = PinLockoutPolicy.onSuccess()
            onPersistLockout(cleared)
            PinCheckOutcome.Verified
        } else {
            val next = PinLockoutPolicy.onFailedAttempt(currentLockout, nowEpochMs)
            onPersistLockout(next)
            if (next.isLocked(nowEpochMs)) {
                PinCheckOutcome.LockedOut(next.remainingLockSeconds(nowEpochMs))
            } else {
                PinCheckOutcome.WrongPin((PinLockoutPolicy.MAX_FAILED_ATTEMPTS - next.failedAttempts).coerceAtLeast(0))
            }
        }
    }
}
