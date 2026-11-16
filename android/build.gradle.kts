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
    kotlinOptions {
        jvmTarget = "11"
        if (project.findProperty("lynxSecureStoreStrictChecks") == "true") {
            // Standalone KGP 2.0.21: kapt uses language 1.9; keep host defaults untouched.
            languageVersion = "1.9"
            allWarningsAsErrors = true
        }
    }
    lint {
        warningsAsErrors = project.findProperty("lynxSecureStoreStrictChecks") == "true"
        abortOnError = true
    }
}

dependencies {
    compileOnly("org.lynxsdk.lynx:lynx:4.0.1")
    // Keep the existing host-compatible dependency profile. Owner: Lynx Lab.
    // Reassess by 2026-12-16 or before a host upgrade; see CONTRIBUTING.md.
    //noinspection GradleDependency
    compileOnly("androidx.annotation:annotation:1.9.1")
    kapt("org.lynxsdk.lynx:lynx-processor:4.0.1")
}
