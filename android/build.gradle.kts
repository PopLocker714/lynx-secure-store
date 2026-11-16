plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.kapt")
}

android {
    namespace = "dev.lynxlab.securestore"
    compileSdk = 35
    defaultConfig {
        minSdk = 23
        consumerProguardFiles("consumer-rules.pro")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
    kotlinOptions { jvmTarget = "11" }
}

dependencies {
    compileOnly("org.lynxsdk.lynx:lynx:4.0.1")
    compileOnly("androidx.annotation:annotation:1.9.1")
    kapt("org.lynxsdk.lynx:lynx-processor:4.0.1")
}
