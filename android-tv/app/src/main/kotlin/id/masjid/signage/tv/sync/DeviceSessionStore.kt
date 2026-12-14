package id.masjid.signage.tv.sync

import android.content.Context
import androidx.datastore.core.DataStore
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.intPreferencesKey
import androidx.datastore.preferences.core.longPreferencesKey
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import id.masjid.signage.core.network.FirebaseAuthSession
import id.masjid.signage.core.network.SignageNetworkDefaults
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.map

private val Context.deviceSessionDataStore: DataStore<Preferences> by preferencesDataStore(name = "device_session")

data class DeviceSessionState(
    val uid: String = "",
    val refreshToken: String = "",
    val idToken: String = "",
    val tokenExpiresAtEpochMs: Long = 0L,
    val pairedMosqueId: String = "",
    val isStandaloneLocal: Boolean = false,
    val lastEtag: String = "",
    val logoLocalPath: String = "",
    val myQuranCityId: String = SignageNetworkDefaults.DEFAULT_CITY_ID,
    val prayerSource: String = "AUTO",
    val advanceHijriAtMagrib: Boolean = false,
    val slideIntervalSec: Int = 18,
    val lastDailyRecreateIso: String = "",
    val displayResolution: String = "AUTO",
) {
    val isOnboardingComplete: Boolean
        get() = pairedMosqueId.isNotBlank() || isStandaloneLocal
}

class DeviceSessionStore(
    context: Context,
    private val dataStore: DataStore<Preferences> = context.deviceSessionDataStore,
) {
    private object Keys {
        val UID = stringPreferencesKey("auth_uid")
        val REFRESH_TOKEN = stringPreferencesKey("auth_refresh_token")
        val ID_TOKEN = stringPreferencesKey("auth_id_token")
        val EXPIRES_AT = longPreferencesKey("auth_expires_at")
        val PAIRED_MOSQUE_ID = stringPreferencesKey("paired_mosque_id")
        val STANDALONE_LOCAL = booleanPreferencesKey("standalone_local")
        val LAST_ETAG = stringPreferencesKey("last_sync_etag")
        val LOGO_LOCAL_PATH = stringPreferencesKey("logo_local_path")
        val MYQURAN_CITY_ID = stringPreferencesKey("myquran_city_id")
        val PRAYER_SOURCE = stringPreferencesKey("prayer_source")
        val ADVANCE_HIJRI_MAGRIB = booleanPreferencesKey("advance_hijri_magrib")
        val SLIDE_INTERVAL_SEC = intPreferencesKey("slide_interval_sec")
        val LAST_DAILY_RECREATE_ISO = stringPreferencesKey("last_daily_recreate_iso")
        val DISPLAY_RESOLUTION = stringPreferencesKey("signage_display_resolution")
    }

    val stateFlow: Flow<DeviceSessionState> = dataStore.data.map { prefs ->
        DeviceSessionState(
            uid = prefs[Keys.UID].orEmpty(),
            refreshToken = prefs[Keys.REFRESH_TOKEN].orEmpty(),
            idToken = prefs[Keys.ID_TOKEN].orEmpty(),
            tokenExpiresAtEpochMs = prefs[Keys.EXPIRES_AT] ?: 0L,
            pairedMosqueId = prefs[Keys.PAIRED_MOSQUE_ID].orEmpty(),
            isStandaloneLocal = prefs[Keys.STANDALONE_LOCAL] ?: false,
            lastEtag = prefs[Keys.LAST_ETAG].orEmpty(),
            logoLocalPath = prefs[Keys.LOGO_LOCAL_PATH].orEmpty(),
            myQuranCityId = prefs[Keys.MYQURAN_CITY_ID] ?: SignageNetworkDefaults.DEFAULT_CITY_ID,
            prayerSource = prefs[Keys.PRAYER_SOURCE] ?: "AUTO",
            advanceHijriAtMagrib = prefs[Keys.ADVANCE_HIJRI_MAGRIB] ?: false,
            slideIntervalSec = prefs[Keys.SLIDE_INTERVAL_SEC] ?: 18,
            lastDailyRecreateIso = prefs[Keys.LAST_DAILY_RECREATE_ISO].orEmpty(),
            displayResolution = prefs[Keys.DISPLAY_RESOLUTION] ?: "AUTO",
        )
    }

    suspend fun current(): DeviceSessionState = stateFlow.first()

    suspend fun saveAuthSession(session: FirebaseAuthSession) {
        if (session.localId.isBlank() || session.idToken.isBlank() || session.refreshToken.isBlank()) {
            return
        }
        dataStore.edit { prefs ->
            prefs[Keys.UID] = session.localId
            prefs[Keys.REFRESH_TOKEN] = session.refreshToken
            prefs[Keys.ID_TOKEN] = session.idToken
            prefs[Keys.EXPIRES_AT] = session.expiresAtEpochMs
        }
    }

    suspend fun setPairedMosque(mosqueId: String) {
        dataStore.edit { prefs ->
            prefs[Keys.PAIRED_MOSQUE_ID] = mosqueId
            prefs[Keys.STANDALONE_LOCAL] = false
        }
    }

    suspend fun setStandaloneMode(cityId: String) {
        dataStore.edit { prefs ->
            prefs[Keys.PAIRED_MOSQUE_ID] = ""
            prefs[Keys.STANDALONE_LOCAL] = true
            prefs[Keys.MYQURAN_CITY_ID] = cityId
        }
    }

    suspend fun reopenOnboarding() {
        dataStore.edit { prefs ->
            prefs[Keys.PAIRED_MOSQUE_ID] = ""
            prefs[Keys.STANDALONE_LOCAL] = false
            prefs[Keys.LAST_ETAG] = ""
        }
    }

    suspend fun updateCloudSyncMeta(
        eTag: String?,
        cityId: String,
        prayerSource: String,
        slideIntervalSec: Int,
    ) {
        dataStore.edit { prefs ->
            if (!eTag.isNullOrBlank()) prefs[Keys.LAST_ETAG] = eTag
            if (cityId.isNotBlank()) prefs[Keys.MYQURAN_CITY_ID] = cityId
            if (prayerSource.isNotBlank()) prefs[Keys.PRAYER_SOURCE] = prayerSource
            prefs[Keys.SLIDE_INTERVAL_SEC] = slideIntervalSec.coerceIn(10, 60)
        }
    }

    suspend fun updatePrayerPreferences(prayerSource: String, advanceHijriAtMagrib: Boolean) {
        dataStore.edit { prefs ->
            prefs[Keys.PRAYER_SOURCE] = prayerSource
            prefs[Keys.ADVANCE_HIJRI_MAGRIB] = advanceHijriAtMagrib
        }
    }

    suspend fun updateLogoLocalPath(path: String) {
        dataStore.edit { prefs ->
            prefs[Keys.LOGO_LOCAL_PATH] = path
        }
    }

    suspend fun markDailyRecreate(dateIso: String) {
        dataStore.edit { prefs ->
            prefs[Keys.LAST_DAILY_RECREATE_ISO] = dateIso
        }
    }

    suspend fun updateDisplayResolution(resolutionKey: String) {
        dataStore.edit { prefs ->
            prefs[Keys.DISPLAY_RESOLUTION] = resolutionKey
        }
    }
}
