plugins {
    id("com.android.application")
}

/** The app opens this site full screen. It is the only place the address is written. */
val site = "badda.org"

/** "2026.12.18" in the root package.json becomes 202612018, so a newer version is always a bigger number. */
val release = Regex("\"version\": \"(\\d+)\\.(\\d+)\\.(\\d+)\"").find(rootDir.resolve("../../package.json").readText())!!.destructured
val (year, month, count) = release

android {
    namespace = "org.badda.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "org.badda.app"
        minSdk = 23
        // Google Play has asked for 36 since 31 August 2026.
        targetSdk = 36
        versionCode = year.toInt() * 100_000 + month.toInt() * 1000 + count.toInt()
        versionName = "$year.$month.$count"
        manifestPlaceholders["site"] = site
        resValue("string", "share_target", """{ \"action\": \"https://$site/open\", \"method\": \"POST\", \"enctype\": \"multipart/form-data\", \"params\": { \"files\": [{ \"name\": \"files\", \"accept\": [\"image/*\", \"application/pdf\", \"text/csv\", \"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\"] }] } }""")
        resValue("string", "asset_statements", """[{ \"relation\": [\"delegate_permission/common.handle_all_urls\"], \"target\": { \"namespace\": \"web\", \"site\": \"https://$site\" } }]""")
    }

    // The key never enters the repository. GitHub passes it in from its secret store.
    val key = System.getenv("BADDA_KEY_FILE")
    if (key != null) signingConfigs.create("upload") {
        storeFile = file(key)
        storePassword = System.getenv("BADDA_KEY_PASSWORD")
        keyAlias = System.getenv("BADDA_KEY_ALIAS") ?: "upload"
        keyPassword = System.getenv("BADDA_KEY_PASSWORD")
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            signingConfig = signingConfigs.findByName("upload")
        }
    }
    buildFeatures { resValues = true }
    lint { warningsAsErrors = false; abortOnError = true }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.6.2")
}
