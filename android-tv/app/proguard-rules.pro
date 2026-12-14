# Digital Signage Masjid - R8 / ProGuard Rules

-keep class id.masjid.signage.** { *; }

# Keep kotlinx.serialization serializers & companion metadata
-keepattributes *Annotation*,InnerClasses,Signature
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class * {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class id.masjid.signage.**$$serializer { *; }

# Keep Room database implementations & entities
-keep class * extends androidx.room.RoomDatabase
-dontwarn androidx.room.paging.**

# Suppress optional JVM annotations referenced by OkHttp/Coroutines/Conscrypt
-dontwarn org.codehaus.mojo.animal_sniffer.**
-dontwarn org.conscrypt.**
-dontwarn org.openjsse.**
-dontwarn org.bouncycastle.**
