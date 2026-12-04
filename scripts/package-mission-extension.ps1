$ErrorActionPreference = 'Stop'

$FrontRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ProjectRoot = (Resolve-Path (Join-Path $FrontRoot '..')).Path
$ExtensionSource = Join-Path $FrontRoot 'extensions\rahyar-mission-crm'
$InstalledExtension = Join-Path $ProjectRoot 'rahyar-extension'
$LegacyInstalledExtension = Join-Path $ProjectRoot 'rahyar-mission-crm-extension (1)'
$DownloadRoot = Join-Path $FrontRoot 'public\downloads'
$ArchivePath = Join-Path $DownloadRoot 'rahcom-rahyar-extension.zip'
$LegacyArchivePath = Join-Path $DownloadRoot 'rahyar-mission-crm-extension.zip'
$TemporaryArchive = Join-Path ([IO.Path]::GetTempPath()) ('rahyar-mission-extension-' + [guid]::NewGuid().ToString('N') + '.zip')

if (-not (Test-Path -LiteralPath (Join-Path $ExtensionSource 'manifest.json'))) {
    throw "Chrome extension source is missing: $ExtensionSource"
}

if (-not (Test-Path -LiteralPath $InstalledExtension)) {
    if (Test-Path -LiteralPath $LegacyInstalledExtension) {
        Move-Item -LiteralPath $LegacyInstalledExtension -Destination $InstalledExtension
    } else {
        New-Item -ItemType Directory -Path $InstalledExtension -Force | Out-Null
    }
}
$installedItem = Get-Item -LiteralPath $InstalledExtension -Force
if (-not $installedItem.PSIsContainer -or ($installedItem.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
    throw "Refusing to sync the Chrome extension into an unexpected path: $InstalledExtension"
}
$expectedExtensionPath = [IO.Path]::GetFullPath((Join-Path $ProjectRoot 'rahyar-extension'))
if (-not [IO.Path]::GetFullPath($InstalledExtension).Equals($expectedExtensionPath, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Refusing to sync the Chrome extension outside its named project folder: $InstalledExtension"
}

$syncArguments = @($ExtensionSource, $InstalledExtension, '/MIR', '/COPY:DAT', '/DCOPY:DAT', '/R:2', '/W:1', '/XJ', '/NFL', '/NDL', '/NP')
& robocopy.exe @syncArguments | Out-Null
if ($LASTEXITCODE -gt 7) { throw "Could not update the installed Chrome extension folder (robocopy exit code $LASTEXITCODE)." }

New-Item -ItemType Directory -Path $DownloadRoot -Force | Out-Null
try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory(
        $InstalledExtension,
        $TemporaryArchive,
        [System.IO.Compression.CompressionLevel]::Optimal,
        $false
    )

    $existingHash = if (Test-Path -LiteralPath $ArchivePath) { (Get-FileHash -LiteralPath $ArchivePath -Algorithm SHA256).Hash } else { '' }
    $newHash = (Get-FileHash -LiteralPath $TemporaryArchive -Algorithm SHA256).Hash
    if ($existingHash -ne $newHash) {
        Move-Item -LiteralPath $TemporaryArchive -Destination $ArchivePath -Force
    }
    if (Test-Path -LiteralPath $LegacyArchivePath) { Remove-Item -LiteralPath $LegacyArchivePath -Force }
} finally {
    if (Test-Path -LiteralPath $TemporaryArchive) { Remove-Item -LiteralPath $TemporaryArchive -Force }
}

Get-Item -LiteralPath $ArchivePath | Select-Object FullName, Length
