$ErrorActionPreference = 'Stop'

$FrontRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$ActiveBuild = Join-Path $FrontRoot '.next-server'
$BuildStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$StagingName = ".next-server-staging-$BuildStamp"
$StagingBuild = Join-Path $FrontRoot $StagingName
$BackupRoot = Join-Path $FrontRoot '.next-server-backups'
$LogRoot = Join-Path $FrontRoot '.deploy-logs'
$OutputLog = Join-Path $LogRoot "frontend-$BuildStamp.out.log"
$ErrorLog = Join-Path $LogRoot "frontend-$BuildStamp.err.log"
$BackupBuild = $null
$MovedPreviousBuild = $false
$InstalledNewBuild = $false
$TsconfigPath = Join-Path $FrontRoot 'tsconfig.json'
$NextEnvPath = Join-Path $FrontRoot 'next-env.d.ts'
$OriginalTsconfig = [IO.File]::ReadAllBytes($TsconfigPath)
$OriginalNextEnv = if (Test-Path -LiteralPath $NextEnvPath) { [IO.File]::ReadAllBytes($NextEnvPath) } else { $null }

function Get-TehranBackupName {
    $zone = [TimeZoneInfo]::FindSystemTimeZoneById('Iran Standard Time')
    $now = [TimeZoneInfo]::ConvertTime((Get-Date), $zone)
    $calendar = [Globalization.PersianCalendar]::new()
    $date = '{0:D4}-{1:D2}-{2:D2}' -f $calendar.GetYear($now), $calendar.GetMonth($now), $calendar.GetDayOfMonth($now)
    $time = '{0:D2}-{1:D2}-{2:D2}' -f $now.Hour, $now.Minute, $now.Second
    $persianDigits = [char[]](0x06F0..0x06F9 | ForEach-Object { [char]$_ })
    $toPersianDigits = { param([string]$value) -join ($value.ToCharArray() | ForEach-Object { $digit = [int]$_ - [int][char]'0'; if ($digit -ge 0 -and $digit -le 9) { $persianDigits[$digit] } else { $_ } }) }
    $date = & $toPersianDigits $date
    $time = & $toPersianDigits $time
    $prefix = ConvertFrom-Json '"\u0646\u0633\u062e\u0647-\u0628\u0627\u0632\u06af\u0634\u062a-\u0641\u0631\u0627\u0646\u062a__\u062a\u0627\u0631\u06cc\u062e-"'
    $timeLabel = ConvertFrom-Json '"\u0633\u0627\u0639\u062a-"'
    return $prefix + $date + '__' + $timeLabel + $time
}

function Get-FrontendListenerIds {
    return @(
        Get-NetTCPConnection -State Listen -LocalPort 3115 -ErrorAction SilentlyContinue |
            Select-Object -ExpandProperty OwningProcess -Unique
    )
}

function Remove-OldFrontendBackups {
    $rollbackPrefix = ConvertFrom-Json '"\u0646\u0633\u062e\u0647-\u0628\u0627\u0632\u06af\u0634\u062a-\u0641\u0631\u0627\u0646\u062a__"'
    $retained = @(
        Get-ChildItem -LiteralPath $BackupRoot -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name.StartsWith($rollbackPrefix, [StringComparison]::Ordinal) } |
            Sort-Object LastWriteTime -Descending |
            Select-Object -First 3
    )
    $retainedPaths = @($retained | ForEach-Object { [IO.Path]::GetFullPath($_.FullName) })
    $backupRootPath = [IO.Path]::GetFullPath($BackupRoot)
    foreach ($candidate in (Get-ChildItem -LiteralPath $BackupRoot -Force -ErrorAction SilentlyContinue)) {
        $candidatePath = [IO.Path]::GetFullPath($candidate.FullName)
        if ($retainedPaths -notcontains $candidatePath) {
            if (-not $candidatePath.StartsWith($backupRootPath + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
                throw "Refusing to prune a path outside the frontend backup root: $candidatePath"
            }
            if (($candidate.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
                throw "Refusing to prune a reparse point in the frontend backup root: $candidatePath"
            }
            $extendedPath = '\\?\' + $candidatePath
            if ($candidate.PSIsContainer) {
                # Standalone builds may include top-level package junctions in node_modules.
                # Enumerate only that shallow directory; recursive PowerShell traversal can fail on long Next route-cache paths.
                $nodeModulesPath = Join-Path $candidatePath 'node_modules'
                $nestedLinks = @()
                if (Test-Path -LiteralPath $nodeModulesPath -PathType Container) {
                    $nestedLinks = @(
                        Get-ChildItem -LiteralPath $nodeModulesPath -Force -ErrorAction Stop |
                            Where-Object { ($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0 } |
                        Sort-Object { $_.FullName.Length } -Descending
                    )
                }
                foreach ($link in $nestedLinks) {
                    $linkPath = [IO.Path]::GetFullPath($link.FullName)
                    if (-not $linkPath.StartsWith($candidatePath + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
                        throw "Refusing to remove a reparse point outside the retired frontend backup: $linkPath"
                    }
                    $extendedLinkPath = '\\?\' + $linkPath
                    if ($link.PSIsContainer) {
                        [IO.Directory]::Delete($extendedLinkPath, $false)
                    } else {
                        [IO.File]::Delete($extendedLinkPath)
                    }
                }
                [IO.Directory]::Delete($extendedPath, $true)
            } else {
                [IO.File]::Delete($extendedPath)
            }
        }
    }
}

function Stop-RahyarFrontend {
    foreach ($processId in (Get-FrontendListenerIds)) {
        $processInfo = Get-CimInstance Win32_Process -Filter "ProcessId = $processId"
        if (-not $processInfo -or $processInfo.CommandLine.IndexOf($FrontRoot, [StringComparison]::OrdinalIgnoreCase) -lt 0) {
            throw "Port 3115 is owned by a process outside this Rahyar checkout (PID $processId)."
        }
        Stop-Process -Id $processId -Force
    }

    $deadline = (Get-Date).AddSeconds(20)
    while ((Get-FrontendListenerIds).Count -gt 0 -and (Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 250
    }
    if ((Get-FrontendListenerIds).Count -gt 0) {
        throw 'The Rahyar frontend did not release port 3115.'
    }
}

function Start-RahyarFrontend {
    New-Item -ItemType Directory -Path $LogRoot -Force | Out-Null
    $node = (Get-Command node.exe).Source
    Start-Process -FilePath $node `
        -ArgumentList 'scripts/next-server.mjs start -p 3115 -H 127.0.0.1' `
        -WorkingDirectory $FrontRoot `
        -WindowStyle Hidden `
        -RedirectStandardOutput $OutputLog `
        -RedirectStandardError $ErrorLog | Out-Null

    $deadline = (Get-Date).AddSeconds(45)
    while ((Get-Date) -lt $deadline) {
        if ((Get-FrontendListenerIds).Count -gt 0) {
            try {
                $response = Invoke-WebRequest -Uri 'http://127.0.0.1:3115/login' -UseBasicParsing -TimeoutSec 5
                if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return }
            } catch {
                Start-Sleep -Milliseconds 500
            }
        } else {
            Start-Sleep -Milliseconds 500
        }
    }
    throw 'The frontend did not become healthy on http://127.0.0.1:3115/login.'
}

try {
    if (-not (Test-Path -LiteralPath (Join-Path $FrontRoot 'node_modules\next\dist\bin\next'))) {
        throw 'Frontend dependencies are missing; install the existing project dependencies before publishing.'
    }

    & (Join-Path $PSScriptRoot 'package-mission-extension.ps1')
    if (-not $?) { throw 'Could not package the Rahyar Chrome mission extension.' }

    Push-Location $FrontRoot
    try {
        $env:RAHYAR_SERVER_BUILD_DIR = $StagingName
        & npm.cmd run build:server
        if ($LASTEXITCODE -ne 0) { throw "Staged frontend build failed with exit code $LASTEXITCODE." }
    } finally {
        Remove-Item Env:\RAHYAR_SERVER_BUILD_DIR -ErrorAction SilentlyContinue
        try {
            $tsconfig = Get-Content -LiteralPath $TsconfigPath -Raw | ConvertFrom-Json
            $tsconfig.include = @($tsconfig.include | Where-Object { $_ -notmatch '^\.next-server-staging[^/]*(/dev)?/types/' })
            $json = ConvertTo-Json -InputObject $tsconfig -Depth 50
            [IO.File]::WriteAllText($TsconfigPath, $json + [Environment]::NewLine, [Text.UTF8Encoding]::new($false))
            if (Test-Path -LiteralPath $NextEnvPath) {
                $nextEnv = Get-Content -LiteralPath $NextEnvPath -Raw
                $nextEnv = [regex]::Replace($nextEnv, '(?m)^import "\./\.next-server-staging-[^"]*/types/routes\.d\.ts";', 'import "./.next/types/routes.d.ts";')
                [IO.File]::WriteAllText($NextEnvPath, $nextEnv, [Text.UTF8Encoding]::new($false))
            }
        } finally {
            # Next writes the selected distDir into generated TypeScript references.
            # Restore exact bytes so a release build never leaves config edits behind.
            [IO.File]::WriteAllBytes($TsconfigPath, $OriginalTsconfig)
            if ($null -ne $OriginalNextEnv) {
                [IO.File]::WriteAllBytes($NextEnvPath, $OriginalNextEnv)
            } elseif (Test-Path -LiteralPath $NextEnvPath) {
                Remove-Item -LiteralPath $NextEnvPath -Force
            }
        }
        Pop-Location
    }

    $manifestPath = Join-Path $StagingBuild 'server\app-paths-manifest.json'
    $buildIdPath = Join-Path $StagingBuild 'BUILD_ID'
    if (-not (Test-Path -LiteralPath $manifestPath) -or -not (Test-Path -LiteralPath $buildIdPath)) {
        throw 'The staged build is incomplete; the route manifest or build ID is missing.'
    }
    $routeNames = @((Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json).PSObject.Properties.Name)
    foreach ($routeSuffix in @('development/site-visits/page', 'development/design-specs/page', 'development/backups/page', 'development/extensions/page')) {
        if (-not ($routeNames | Where-Object { $_.EndsWith($routeSuffix, [StringComparison]::OrdinalIgnoreCase) })) {
            throw "The staged build is missing the required Development route: $routeSuffix"
        }
    }

    if (-not (Test-Path -LiteralPath $ActiveBuild)) { throw 'The current .next-server build is missing; refusing to publish without a rollback copy.' }
    New-Item -ItemType Directory -Path $BackupRoot -Force | Out-Null
    $BackupBuild = Join-Path $BackupRoot (Get-TehranBackupName)
    if (Test-Path -LiteralPath $BackupBuild) { throw "Rollback folder already exists: $BackupBuild" }

    Stop-RahyarFrontend
    Move-Item -LiteralPath $ActiveBuild -Destination $BackupBuild
    $MovedPreviousBuild = $true
    Move-Item -LiteralPath $StagingBuild -Destination $ActiveBuild
    $InstalledNewBuild = $true

    Start-RahyarFrontend
    try {
        Remove-OldFrontendBackups
    } catch {
        Write-Warning "Could not prune old frontend release backups: $($_.Exception.Message)"
    }
    [pscustomobject]@{
        PublishedBuild = (Get-Content -LiteralPath (Join-Path $ActiveBuild 'BUILD_ID') -Raw).Trim()
        RollbackBuild = $BackupBuild
        VerifiedUrl = 'http://127.0.0.1:3115/login'
        StartupLog = $OutputLog
    } | Format-List
} catch {
    if ($MovedPreviousBuild) {
        try {
            Stop-RahyarFrontend
            if ($InstalledNewBuild -and (Test-Path -LiteralPath $ActiveBuild)) {
                $failedPrefix = ConvertFrom-Json '"\u0646\u0633\u062e\u0647-\u0646\u0627\u0645\u0648\u0641\u0642-\u0641\u0631\u0627\u0646\u062a-"'
                $failedBuild = Join-Path $BackupRoot ($failedPrefix + $BuildStamp)
                Move-Item -LiteralPath $ActiveBuild -Destination $failedBuild
            }
            if ($BackupBuild -and (Test-Path -LiteralPath $BackupBuild) -and -not (Test-Path -LiteralPath $ActiveBuild)) {
                Move-Item -LiteralPath $BackupBuild -Destination $ActiveBuild
                Start-RahyarFrontend
            }
        } catch {
            Write-Error "Automatic rollback could not restart the previous frontend: $($_.Exception.Message)"
        }
    }
    throw
}
