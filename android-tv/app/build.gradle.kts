import java.util.Properties

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.baselineprofile)
}

val versionProps = Properties().apply {
    val f = rootProject.file("version.properties")
    if (f.exists()) {
        f.inputStream().use { load(it) }
    }
}
val appVersionCode = versionProps.getProperty("VERSION_CODE")?.trim()?.toIntOrNull() ?: 1
val appVersionName = versionProps.getProperty("VERSION_NAME")?.trim()?.ifBlank { null } ?: "1.0.0"

val firebaseLocalProps = Properties().apply {
    val f = rootProject.file("local.properties")
    if (f.exists()) {
        f.inputStream().use { load(it) }
    }
}
val firebaseApiKey = providers.gradleProperty("firebaseApiKey").orNull
    ?: providers.environmentVariable("FIREBASE_API_KEY").orNull
    ?: firebaseLocalProps.getProperty("firebaseApiKey")
    ?: "YOUR_FIREBASE_API_KEY"

val keystoreProps = Properties().apply {
    val f = rootProject.file("keystore.properties")
    if (f.exists()) {
        f.inputStream().use { load(it) }
    }
}
val signingStoreFilePath = (keystoreProps.getProperty("storeFile") ?: System.getenv("SIGNING_STORE_FILE"))?.trim().orEmpty()
val signingStorePassword = (keystoreProps.getProperty("storePassword") ?: System.getenv("SIGNING_STORE_PASSWORD")).orEmpty()
val signingKeyAlias = (keystoreProps.getProperty("keyAlias") ?: System.getenv("SIGNING_KEY_ALIAS"))?.trim().orEmpty()
val signingKeyPassword = (keystoreProps.getProperty("keyPassword") ?: System.getenv("SIGNING_KEY_PASSWORD")).orEmpty()
val signingStoreFile = signingStoreFilePath.takeIf { it.isNotEmpty() }?.let { rootProject.file(it) }
val hasReleaseSigning = signingStoreFile != null &&
    signingStoreFile.exists() &&
    signingStorePassword.isNotEmpty() &&
    signingKeyAlias.isNotEmpty() &&
    signingKeyPassword.isNotEmpty()

android {
    namespace = "id.masjid.signage.tv"
    compileSdk = 37

    defaultConfig {
        applicationId = "id.masjid.signage.tv"
        minSdk = 24
        targetSdk = 36
        versionCode = appVersionCode
        versionName = appVersionName

        buildConfigField("String", "DEFAULT_MOSQUE_ID", "\"Masjid-royal-campaka\"")
        buildConfigField("String", "DEFAULT_CITY_ID", "\"38af86134b65d0f10fe33d30dd76442e\"")
        buildConfigField(
            "String",
            "RTDB_BASE_URL",
            "\"https://signage-project-masjid2-default-rtdb.asia-southeast1.firebasedatabase.app\"",
        )
        buildConfigField("String", "SUPABASE_URL", "\"https://kxyytqbuvfwinwiounce.supabase.co\"")
        buildConfigField("String", "FIREBASE_API_KEY", "\"$firebaseApiKey\"")
        buildConfigField(
            "String",
            "SUPABASE_PUBLISHABLE_KEY",
            "\"sb_publishable_zZ3hsOJk7_Oz3FA0tp0dow_VvyG22Wx\"",
        )
        buildConfigField(
            "String",
            "OTA_MANIFEST_URL",
            "\"https://royalcampakamosque.web.app/tv-updates/latest.json\"",
        )
    }

    if (hasReleaseSigning) {
        signingConfigs {
            create("release") {
                storeFile = signingStoreFile
                storePassword = signingStorePassword
                keyAlias = signingKeyAlias
                keyPassword = signingKeyPassword
            }
        }
    }

    buildTypes {
        release {
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
        }
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
        isCoreLibraryDesugaringEnabled = true
    }

    testOptions {
        unitTests.isIncludeAndroidResources = true
    }
}

kotlin {
    jvmToolchain(17)
}

dependencies {
    coreLibraryDesugaring(libs.desugar.jdk.libs)
    implementation(project(":core:time"))
    implementation(project(":core:prayer"))
    implementation(project(":core:security"))
    implementation(project(":core:database"))
    implementation(project(":core:network"))
    implementation(project(":core:media"))
    implementation(project(":core:designsystem"))
    implementation(project(":feature:signage"))
    implementation(project(":feature:standby"))
    implementation(project(":feature:setup"))
    implementation(project(":feature:admin"))

    baselineProfile(project(":baselineprofile"))

    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.process)
    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    implementation(libs.androidx.datastore.preferences)
    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.androidx.profileinstaller)
    implementation(libs.coil.compose)
    implementation(libs.okhttp)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.timber)

    testImplementation(libs.junit4)
    testImplementation(libs.truth)
    testImplementation(libs.robolectric)
    testImplementation(libs.androidx.test.core)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.androidx.work.testing)
    testImplementation(libs.okhttp.mockwebserver3)
}
