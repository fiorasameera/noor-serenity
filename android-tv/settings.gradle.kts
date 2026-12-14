pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\.android.*")
                includeGroupByRegex("com\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "mosque-signage-tv"

include(":app")
include(":core:time")
include(":core:prayer")
include(":core:security")
include(":core:database")
include(":core:network")
include(":core:media")
include(":core:designsystem")
include(":feature:signage")
include(":feature:standby")
include(":feature:setup")
include(":feature:admin")
include(":baselineprofile")
