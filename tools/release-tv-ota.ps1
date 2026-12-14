[CmdletBinding()]
param(
    [int]$VersionCode = 0,
    [string]$VersionName = "",
    [string]$Notes = "Pembaruan aplikasi Android TV",
    [switch]$InitKeystore,
    [switch]$SkipBuild,
    [switch]$SkipUpload,
    [switch]$SkipDeploy,
    [string]$ApkUrl = "",
    [string]$SupabaseUrl = "https://kxyytqbuvfwinwiounce.supabase.co",
    [string]$SupabaseBucket = "tv-updates",
    [string]$OtaUploadToken = "",
    [string]$SupabaseServiceRoleKey = "",
    [string]$KeyAlias = "signage_release",
    [string]$StorePassword = "",
    [string]$KeyPassword = ""
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$AndroidDir = Join-Path $RepoRoot "android-tv"
$FirebaseDir = Join-Path $RepoRoot "firebase"
$VersionPropsPath = Join-Path $AndroidDir "version.properties"
$KeystorePropsPath = Join-Path $AndroidDir "keystore.properties"
$KeystoreDir = Join-Path $AndroidDir "keystore"
$DefaultKeystorePath = Join-Path $KeystoreDir "signage-release.jks"
$ReleasesDir = Join-Path $AndroidDir "releases"
$TvUpdatesDir = Join-Path $FirebaseDir "tv-updates"
$DotEnvPath = Join-Path $RepoRoot ".env"

function Convert-SecureStringToPlain([System.Security.SecureString]$Secure) {
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try {
        return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    } finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}

function Find-KeytoolPath {
    if ($env:JAVA_HOME) {
        $candidate = Join-Path $env:JAVA_HOME "bin\keytool.exe"
        if (Test-Path $candidate) { return $candidate }
    }
    $cmd = Get-Command keytool -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    throw "keytool tidak ditemukan. Pastikan JDK 17 terpasang atau JAVA_HOME sudah disetel."
}

function Write-Utf8NoBom([string]$Path, [string]$Content) {
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($Path, $Content, $utf8NoBom)
}

function Invoke-NativeCommand([scriptblock]$Command, [string]$ErrorMessage) {
    $prevErrorAction = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    try {
        & $Command
        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $prevErrorAction
    }
    if ($exitCode -ne 0) {
        throw "$ErrorMessage (exit code $exitCode)."
    }
}

function Read-DotEnvValue([string]$FilePath, [string]$Key) {
    if (-not (Test-Path $FilePath)) { return "" }
    foreach ($rawLine in Get-Content -Path $FilePath -Encoding UTF8) {
        $line = $rawLine.Trim()
        if ([string]::IsNullOrWhiteSpace($line) -or $line.StartsWith("#")) { continue }
        $idx = $line.IndexOf("=")
        if ($idx -le 0) { continue }
        $k = $line.Substring(0, $idx).Trim()
        if ($k -ne $Key) { continue }
        $v = $line.Substring($idx + 1).Trim()
        if (($v.StartsWith('"') -and $v.EndsWith('"') -and $v.Length -ge 2) -or
            ($v.StartsWith("'") -and $v.EndsWith("'") -and $v.Length -ge 2)) {
            $v = $v.Substring(1, $v.Length - 2)
        }
        return $v
    }
    return ""
}

if ($InitKeystore) {
    if ((Test-Path $DefaultKeystorePath) -and (Test-Path $KeystorePropsPath)) {
        Write-Host "Keystore sudah ada di: $DefaultKeystorePath" -ForegroundColor Yellow
    } else {
        New-Item -ItemType Directory -Force -Path $KeystoreDir | Out-Null
        if ([string]::IsNullOrWhiteSpace($StorePassword)) {
            $secStore = Read-Host "Masukkan password keystore baru (minimal 6 karakter)" -AsSecureString
            $StorePassword = Convert-SecureStringToPlain $secStore
        }
        if ([string]::IsNullOrWhiteSpace($KeyPassword)) {
            $secKey = Read-Host "Masukkan password key '$KeyAlias' (Enter untuk samakan dengan keystore)" -AsSecureString
            $enteredKey = Convert-SecureStringToPlain $secKey
            $KeyPassword = if ([string]::IsNullOrWhiteSpace($enteredKey)) { $StorePassword } else { $enteredKey }
        }
        if ($StorePassword.Length -lt 6 -or $KeyPassword.Length -lt 6) {
            throw "Password keystore/key minimal 6 karakter."
        }

        if (-not (Test-Path $DefaultKeystorePath)) {
            $keytool = Find-KeytoolPath
            Write-Host "Membuat keystore rilis permanen di $DefaultKeystorePath ..." -ForegroundColor Cyan
            Invoke-NativeCommand -ErrorMessage "Pembuatan keystore gagal" -Command {
                & $keytool -genkeypair `
                    -v `
                    -keystore $DefaultKeystorePath `
                    -storetype JKS `
                    -keyalg RSA `
                    -keysize 2048 `
                    -validity 10000 `
                    -alias $KeyAlias `
                    -storepass $StorePassword `
                    -keypass $KeyPassword `
                    -dname "CN=Masjid Digital Signage, OU=DKM, O=Masjid, L=Purwakarta, ST=Jawa Barat, C=ID"
            }
        }

        $propsContent = @"
storeFile=keystore/signage-release.jks
storePassword=$StorePassword
keyAlias=$KeyAlias
keyPassword=$KeyPassword
"@
        Write-Utf8NoBom -Path $KeystorePropsPath -Content $propsContent
        Write-Host ""
        Write-Host "Keystore rilis berhasil dibuat!" -ForegroundColor Green
        Write-Host "PENTING: Segera backup file berikut ke lokasi aman (Google Drive / flashdisk):" -ForegroundColor Yellow
        Write-Host "  1. $DefaultKeystorePath"
        Write-Host "  2. $KeystorePropsPath"
    }

    if ($VersionCode -le 0 -and [string]::IsNullOrWhiteSpace($VersionName)) {
        exit 0
    }
}

$hasEnvSigning = (-not [string]::IsNullOrWhiteSpace($env:SIGNING_STORE_FILE)) -and
    (-not [string]::IsNullOrWhiteSpace($env:SIGNING_STORE_PASSWORD)) -and
    (-not [string]::IsNullOrWhiteSpace($env:SIGNING_KEY_ALIAS)) -and
    (-not [string]::IsNullOrWhiteSpace($env:SIGNING_KEY_PASSWORD))

if (-not (Test-Path $KeystorePropsPath) -and -not $hasEnvSigning) {
    throw "Konfigurasi release keystore belum ada. Jalankan dulu: .\tools\release-tv-ota.ps1 -InitKeystore"
}

$currentCode = 1
$currentName = "1.0.0"
if (Test-Path $VersionPropsPath) {
    Get-Content $VersionPropsPath | ForEach-Object {
        if ($_ -match '^VERSION_CODE\s*=\s*(\d+)$') { $currentCode = [int]$Matches[1] }
        elseif ($_ -match '^VERSION_NAME\s*=\s*(.+)$') { $currentName = $Matches[1].Trim() }
    }
}

if ($VersionCode -gt 0 -or -not [string]::IsNullOrWhiteSpace($VersionName)) {
    if ($VersionCode -le 0 -or [string]::IsNullOrWhiteSpace($VersionName)) {
        throw "Jika menentukan versi baru, wajib sertakan -VersionCode dan -VersionName sekaligus."
    }
    $targetCode = $VersionCode
    $targetName = $VersionName.Trim()
    $versionBody = "VERSION_CODE=$targetCode`r`nVERSION_NAME=$targetName`r`n"
    Write-Utf8NoBom -Path $VersionPropsPath -Content $versionBody
} else {
    $targetCode = $currentCode
    $targetName = $currentName
}

$apkFileName = "masjid-signage-v$targetName.apk"
$localReleaseApkPath = Join-Path $ReleasesDir $apkFileName
$signedApkPath = Join-Path $AndroidDir "app\build\outputs\apk\release\app-release.apk"

if ($SkipBuild) {
    if (Test-Path $localReleaseApkPath) {
        $sourceApkPath = $localReleaseApkPath
    } elseif (Test-Path $signedApkPath) {
        $sourceApkPath = $signedApkPath
    } else {
        throw "SkipBuild aktif tetapi APK rilis v$targetName belum ada di $localReleaseApkPath atau $signedApkPath."
    }
    Write-Host "SkipBuild aktif — memakai APK rilis yang sudah ada: $sourceApkPath" -ForegroundColor Yellow
} else {
    Write-Host "Membangun APK rilis v$targetName (versionCode=$targetCode)..." -ForegroundColor Cyan
    Push-Location $AndroidDir
    try {
        Invoke-NativeCommand -ErrorMessage "Gradle :app:assembleRelease gagal" -Command {
            & .\gradlew.bat :app:assembleRelease
        }
    } finally {
        Pop-Location
    }

    if (-not (Test-Path $signedApkPath)) {
        throw "APK rilis bertanda tangan tidak ditemukan di $signedApkPath. Periksa keystore.properties."
    }
    $sourceApkPath = $signedApkPath
}

$sha256 = (Get-FileHash -Path $sourceApkPath -Algorithm SHA256).Hash.ToLowerInvariant()
$sizeBytes = (Get-Item $sourceApkPath).Length
$localLatestJsonPath = Join-Path $ReleasesDir "latest.json"
$hostingLatestJsonPath = Join-Path $TvUpdatesDir "latest.json"

New-Item -ItemType Directory -Force -Path $ReleasesDir | Out-Null
if ($sourceApkPath -ne $localReleaseApkPath) {
    Copy-Item -Path $sourceApkPath -Destination $localReleaseApkPath -Force
}
if (Test-Path $TvUpdatesDir) {
    Get-ChildItem -Path $TvUpdatesDir -Filter "*.apk" -File -ErrorAction SilentlyContinue | Remove-Item -Force
}

$cleanSupabaseUrl = $SupabaseUrl.TrimEnd("/")
$finalApkUrl = if (-not [string]::IsNullOrWhiteSpace($ApkUrl)) {
    $ApkUrl.Trim()
} else {
    "$cleanSupabaseUrl/storage/v1/object/public/$SupabaseBucket/$apkFileName"
}

$shouldUploadToSupabase = (-not $SkipUpload) -and [string]::IsNullOrWhiteSpace($ApkUrl)
if ($shouldUploadToSupabase) {
    $resolvedOtaToken = $OtaUploadToken.Trim()
    if ([string]::IsNullOrWhiteSpace($resolvedOtaToken) -and -not [string]::IsNullOrWhiteSpace($env:OTA_UPLOAD_TOKEN)) {
        $resolvedOtaToken = $env:OTA_UPLOAD_TOKEN.Trim()
    }
    if ([string]::IsNullOrWhiteSpace($resolvedOtaToken)) {
        $resolvedOtaToken = (Read-DotEnvValue -FilePath $DotEnvPath -Key "OTA_UPLOAD_TOKEN").Trim()
    }

    if (-not [string]::IsNullOrWhiteSpace($resolvedOtaToken)) {
        Write-Host "Meminta Signed Upload URL dari Edge Function tv-ota-publisher..." -ForegroundColor Cyan
        $publisherUrl = "$cleanSupabaseUrl/functions/v1/tv-ota-publisher"
        $signReqBody = (@{
            fileName  = $apkFileName
            sizeBytes = $sizeBytes
        } | ConvertTo-Json)
        $signResp = Invoke-RestMethod -Uri $publisherUrl -Method Post -Headers @{
            "X-OTA-Upload-Token" = $resolvedOtaToken
        } -ContentType "application/json" -Body $signReqBody

        if ([string]::IsNullOrWhiteSpace($signResp.signedUrl) -or [string]::IsNullOrWhiteSpace($signResp.publicUrl)) {
            throw "Respons tv-ota-publisher tidak menyertakan signedUrl/publicUrl yang valid."
        }

        Write-Host "Mengunggah APK ($sizeBytes byte) ke Supabase Storage ($SupabaseBucket/$apkFileName)..." -ForegroundColor Cyan
        Invoke-RestMethod -Uri $signResp.signedUrl -Method Put -Headers @{
            "x-upsert"      = "true"
            "cache-control" = "31536000"
        } -ContentType "application/vnd.android.package-archive" -InFile $localReleaseApkPath | Out-Null

        $finalApkUrl = $signResp.publicUrl.Trim()
    } else {
        $resolvedServiceKey = $SupabaseServiceRoleKey.Trim()
        if ([string]::IsNullOrWhiteSpace($resolvedServiceKey) -and -not [string]::IsNullOrWhiteSpace($env:SUPABASE_SERVICE_ROLE_KEY)) {
            $resolvedServiceKey = $env:SUPABASE_SERVICE_ROLE_KEY.Trim()
        }
        if ([string]::IsNullOrWhiteSpace($resolvedServiceKey)) {
            $resolvedServiceKey = (Read-DotEnvValue -FilePath $DotEnvPath -Key "SUPABASE_SERVICE_ROLE_KEY").Trim()
        }
        if ([string]::IsNullOrWhiteSpace($resolvedServiceKey)) {
            throw "OTA_UPLOAD_TOKEN atau SUPABASE_SERVICE_ROLE_KEY belum diatur di .env. Jalankan setup token OTA atau unggah manual ke bucket '$SupabaseBucket' lalu pakai -SkipUpload."
        }

        $uploadEndpoint = "$cleanSupabaseUrl/storage/v1/object/$SupabaseBucket/$apkFileName"
        Write-Host "Mengunggah APK ke Supabase Storage ($SupabaseBucket/$apkFileName)..." -ForegroundColor Cyan
        $uploadHeaders = @{
            "Authorization" = "Bearer $resolvedServiceKey"
            "apikey"        = $resolvedServiceKey
            "x-upsert"      = "true"
        }
        Invoke-RestMethod -Uri $uploadEndpoint -Method Post -Headers $uploadHeaders -ContentType "application/vnd.android.package-archive" -InFile $localReleaseApkPath | Out-Null
    }

    $headResp = Invoke-WebRequest -Uri $finalApkUrl -Method Head -UseBasicParsing
    if ($headResp.StatusCode -ne 200) {
        throw "Verifikasi URL publik APK gagal (HTTP $($headResp.StatusCode)) di $finalApkUrl"
    }
    $remoteLength = [long](@($headResp.Headers["Content-Length"])[0])
    if ($remoteLength -ne $sizeBytes) {
        throw "Ukuran APK di Supabase Storage ($remoteLength byte) tidak cocok dengan file lokal ($sizeBytes byte)."
    }
    Write-Host "APK terverifikasi di Supabase Storage ($remoteLength byte): $finalApkUrl" -ForegroundColor Green
}

$manifestObj = [ordered]@{
    versionCode = $targetCode
    versionName = $targetName
    apkUrl      = $finalApkUrl
    sha256      = $sha256
    sizeBytes   = $sizeBytes
    releasedAt  = (Get-Date).ToString("o")
    changelog   = $Notes
}
$manifestJson = $manifestObj | ConvertTo-Json -Depth 4
Write-Utf8NoBom -Path $localLatestJsonPath -Content ($manifestJson + "`n")

$localOnlyMode = $SkipUpload -and $SkipDeploy -and [string]::IsNullOrWhiteSpace($ApkUrl)
if (-not $localOnlyMode) {
    New-Item -ItemType Directory -Force -Path $TvUpdatesDir | Out-Null
    Write-Utf8NoBom -Path $hostingLatestJsonPath -Content ($manifestJson + "`n")
    Write-Host "Manifest OTA dibuat untuk Firebase Hosting: $hostingLatestJsonPath" -ForegroundColor Green
} else {
    Write-Host "Draft manifest OTA dibuat lokal: $localLatestJsonPath (firebase/tv-updates tidak disentuh karena -SkipUpload & -SkipDeploy)" -ForegroundColor Yellow
}

Write-Host "APK siap distribusi: $localReleaseApkPath ($([math]::Round($sizeBytes / 1MB, 2)) MB, SHA-256: $sha256)"

if (-not $SkipDeploy) {
    Write-Host "Mengunggah manifest latest.json ke Firebase Hosting..." -ForegroundColor Cyan
    Push-Location $FirebaseDir
    try {
        Invoke-NativeCommand -ErrorMessage "Deploy Firebase Hosting gagal" -Command {
            & npm run deploy:hosting
        }
    } finally {
        Pop-Location
    }
    Write-Host "OTA Update v$targetName (build $targetCode) aktif di https://royalcampakamosque.web.app/tv-updates/latest.json" -ForegroundColor Green
} else {
    Write-Host "SkipDeploy aktif — deploy Firebase Hosting dilewati. File lokal tersedia di $ReleasesDir" -ForegroundColor Yellow
}
