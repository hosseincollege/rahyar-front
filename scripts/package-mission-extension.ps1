$ErrorActionPreference = 'Stop'

$FrontRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ExtensionSource = Join-Path $FrontRoot 'extensions\rahyar-mission-crm'
$DownloadRoot = Join-Path $FrontRoot 'public\downloads'
$ArchivePath = Join-Path $DownloadRoot 'rahyar-mission-crm-extension.zip'
$TemporaryArchive = Join-Path ([IO.Path]::GetTempPath()) ('rahyar-mission-extension-' + [guid]::NewGuid().ToString('N') + '.zip')

if (-not (Test-Path -LiteralPath (Join-Path $ExtensionSource 'manifest.json'))) {
    throw "Chrome extension source is missing: $ExtensionSource"
}

New-Item -ItemType Directory -Path $DownloadRoot -Force | Out-Null
try {
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory(
        $ExtensionSource,
        $TemporaryArchive,
        [System.IO.Compression.CompressionLevel]::Optimal,
        $false
    )

    $existingHash = if (Test-Path -LiteralPath $ArchivePath) { (Get-FileHash -LiteralPath $ArchivePath -Algorithm SHA256).Hash } else { '' }
    $newHash = (Get-FileHash -LiteralPath $TemporaryArchive -Algorithm SHA256).Hash
    if ($existingHash -ne $newHash) {
        Move-Item -LiteralPath $TemporaryArchive -Destination $ArchivePath -Force
    }
} finally {
    if (Test-Path -LiteralPath $TemporaryArchive) { Remove-Item -LiteralPath $TemporaryArchive -Force }
}

Get-Item -LiteralPath $ArchivePath | Select-Object FullName, Length
