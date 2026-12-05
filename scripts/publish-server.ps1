$ErrorActionPreference = 'Stop'

$FrontRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$OpsRoot = Join-Path (Split-Path $FrontRoot -Parent) 'rahyar-ops'
$FrontendOps = Join-Path $OpsRoot 'frontend'
$BuildRoot = Join-Path $FrontendOps 'build'
$ActiveBuild = Join-Path $BuildRoot 'active'
$BuildStamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$StagingBuild = Join-Path (Join-Path $BuildRoot 'staging') $BuildStamp
$BackupRoot = Join-Path $BuildRoot 'backups'
$LogRoot = Join-Path $FrontendOps 'logs'
$OutputLog = Join-Path $LogRoot "frontend-$BuildStamp.out.log"
$ErrorLog = Join-Path $LogRoot "frontend-$BuildStamp.err.log"
$BackupBuild = $null
$MovedPreviousBuild = $false
$InstalledNewBuild = $false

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
        if (-not $processInfo -or ($processInfo.CommandLine.IndexOf($FrontRoot, [StringComparison]::OrdinalIgnoreCase) -lt 0 -and $processInfo.CommandLine.IndexOf($ActiveBuild, [StringComparison]::OrdinalIgnoreCase) -lt 0)) {
            throw "Port 3115 is owned by a process outside this Rahyar deployment (PID $processId)."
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
    $oldSourceRoot = $env:RAHYAR_FRONTEND_SOURCE_ROOT
    try {
        $env:RAHYAR_FRONTEND_SOURCE_ROOT = $FrontRoot
        Start-Process -FilePath $node `
            -ArgumentList 'scripts/next-server.mjs start -p 3115 -H 127.0.0.1' `
            -WorkingDirectory $ActiveBuild `
            -WindowStyle Hidden `
            -RedirectStandardOutput $OutputLog `
            -RedirectStandardError $ErrorLog | Out-Null
    } finally {
        if ($null -eq $oldSourceRoot) { Remove-Item Env:\RAHYAR_FRONTEND_SOURCE_ROOT -ErrorAction SilentlyContinue }
        else { $env:RAHYAR_FRONTEND_SOURCE_ROOT = $oldSourceRoot }
    }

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

function Start-LegacyRahyarFrontend {
    New-Item -ItemType Directory -Path $LogRoot -Force | Out-Null
    $node = (Get-Command node.exe).Source
    $oldBuildDir = $env:RAHYAR_SERVER_BUILD_DIR
    try {
        $env:RAHYAR_SERVER_BUILD_DIR = '.next-server'
        Start-Process -FilePath $node `
            -ArgumentList 'scripts/next-server.mjs start -p 3115 -H 127.0.0.1' `
            -WorkingDirectory $FrontRoot `
            -WindowStyle Hidden `
            -RedirectStandardOutput $OutputLog `
            -RedirectStandardError $ErrorLog | Out-Null
    } finally {
        if ($null -eq $oldBuildDir) { Remove-Item Env:\RAHYAR_SERVER_BUILD_DIR -ErrorAction SilentlyContinue }
        else { $env:RAHYAR_SERVER_BUILD_DIR = $oldBuildDir }
    }

    $deadline = (Get-Date).AddSeconds(45)
    while ((Get-Date) -lt $deadline) {
        if ((Get-FrontendListenerIds).Count -gt 0) {
            try {
                $response = Invoke-WebRequest -Uri 'http://127.0.0.1:3115/login' -UseBasicParsing -TimeoutSec 5
                if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 400) { return }
            } catch { Start-Sleep -Milliseconds 500 }
        } else { Start-Sleep -Milliseconds 500 }
    }
    throw 'The rollback frontend did not become healthy on http://127.0.0.1:3115/login.'
}

function Remove-ProjectJunction {
    param([string]$Name, [string]$ExpectedTarget)
    $linkPath = Join-Path $FrontRoot $Name
    if (-not (Test-Path -LiteralPath $linkPath)) { return }
    $item = Get-Item -LiteralPath $linkPath -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -eq 0 -or $item.LinkType -ne 'Junction') {
        # Older checkouts can still contain ordinary local build/cache folders.
        # Preserve them; only remove verified compatibility junctions.
        return
    }
    $target = [IO.Path]::GetFullPath(($item.Target -join ''))
    if (-not $target.Equals([IO.Path]::GetFullPath($ExpectedTarget), [StringComparison]::OrdinalIgnoreCase)) {
        throw "Refusing to remove a junction with an unexpected target: $linkPath -> $target"
    }
    [IO.Directory]::Delete([IO.Path]::GetFullPath($linkPath), $false)
}

function Remove-ProjectCompatibilityJunctions {
    Remove-ProjectJunction '.next-server' $ActiveBuild
    Remove-ProjectJunction '.next-server-backups' $BackupRoot
    Remove-ProjectJunction '.deploy-logs' $LogRoot
    Remove-ProjectJunction '.tmp' (Join-Path $FrontendOps 'temp')
    Remove-ProjectJunction '.next' (Join-Path $BuildRoot 'local')
}

function Move-LegacyProjectBuildFolders {
    # Older publishers left Next server release output in the source checkout.
    # Preserve it under ops instead of deleting it or letting it enter a new release.
    $legacyFolders = @(
        Get-ChildItem -LiteralPath $FrontRoot -Force -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match '^\.next-server-(backups|staging(?:-.+)?|backup(?:-.+)?|previous(?:-.+)?)$' }
    )
    if ($legacyFolders.Count -eq 0) { return }

    $archiveRoot = Join-Path $FrontendOps 'archive\project-local-builds'
    $archiveBatch = Join-Path $archiveRoot (Get-Date -Format 'yyyyMMdd-HHmmss')
    New-Item -ItemType Directory -Path $archiveBatch -Force | Out-Null
    $frontRootPath = [IO.Path]::GetFullPath($FrontRoot).TrimEnd([IO.Path]::DirectorySeparatorChar) + [IO.Path]::DirectorySeparatorChar
    foreach ($folder in $legacyFolders) {
        $folderPath = [IO.Path]::GetFullPath($folder.FullName)
        if (-not $folderPath.StartsWith($frontRootPath, [StringComparison]::OrdinalIgnoreCase)) {
            throw "Refusing to move a generated folder outside the frontend checkout: $folderPath"
        }
        if (($folder.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
            throw "Refusing to move a reparse point as a legacy build folder: $folderPath"
        }
        Move-Item -LiteralPath $folderPath -Destination (Join-Path $archiveBatch $folder.Name)
    }
    Write-Output "Archived legacy project-local frontend build folders under $archiveBatch"
}

try {
    if (-not (Test-Path -LiteralPath (Join-Path $FrontRoot 'node_modules\next\dist\bin\next'))) {
        throw 'Frontend dependencies are missing; install the existing project dependencies before publishing.'
    }

    Move-LegacyProjectBuildFolders

    & (Join-Path $PSScriptRoot 'package-mission-extension.ps1')
    if (-not $?) { throw 'Could not package the Rahyar Chrome mission extension.' }

    New-Item -ItemType Directory -Path (Split-Path $StagingBuild -Parent) -Force | Out-Null
    New-Item -ItemType Directory -Path $StagingBuild -Force | Out-Null
    $excludedDirectories = @('.git', '.worktrees', 'node_modules', '.next', '.next-server', '.next-server-backups', '.next-server-staging-*', '.next-server-backup-*', '.next-server-previous*', '.next-production', '.tmp', '.deploy-logs', '.vercel')
    $copyArguments = @($FrontRoot, $StagingBuild, '/E', '/COPY:DAT', '/DCOPY:DAT', '/R:2', '/W:1', '/XJ', '/NFL', '/NDL', '/NP', '/XD') + $excludedDirectories
    & robocopy.exe @copyArguments | Out-Null
    if ($LASTEXITCODE -gt 7) { throw "Could not copy the frontend source into the centralized release workspace (robocopy exit code $LASTEXITCODE)." }
    New-Item -ItemType Junction -Path (Join-Path $StagingBuild 'node_modules') -Target (Join-Path $FrontRoot 'node_modules') | Out-Null

    Push-Location $StagingBuild
    try {
        $env:RAHYAR_SERVER_BUILD_DIR = '.next'
        & npm.cmd run build:server
        if ($LASTEXITCODE -ne 0) { throw "Staged frontend build failed with exit code $LASTEXITCODE." }
    } finally {
        Remove-Item Env:\RAHYAR_SERVER_BUILD_DIR -ErrorAction SilentlyContinue
        Pop-Location
    }

    $NextBuild = Join-Path $StagingBuild '.next'
    $manifestPath = Join-Path $NextBuild 'server\app-paths-manifest.json'
    $buildIdPath = Join-Path $NextBuild 'BUILD_ID'
    if (-not (Test-Path -LiteralPath $manifestPath) -or -not (Test-Path -LiteralPath $buildIdPath)) {
        throw 'The staged build is incomplete; the route manifest or build ID is missing.'
    }
    $routeNames = @((Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json).PSObject.Properties.Name)
    foreach ($routeSuffix in @('development/site-visits/page', 'development/design-specs/page', 'development/backups/page', 'development/extensions/page')) {
        if (-not ($routeNames | Where-Object { $_.EndsWith($routeSuffix, [StringComparison]::OrdinalIgnoreCase) })) {
            throw "The staged build is missing the required Development route: $routeSuffix"
        }
    }

    if (-not (Test-Path -LiteralPath $ActiveBuild)) { throw 'The current centralized frontend build is missing; refusing to publish without a rollback copy.' }
    New-Item -ItemType Directory -Path $BackupRoot -Force | Out-Null
    $BackupBuild = Join-Path $BackupRoot (Get-TehranBackupName)
    if (Test-Path -LiteralPath $BackupBuild) { throw "Rollback folder already exists: $BackupBuild" }

    Stop-RahyarFrontend
    Remove-ProjectJunction '.next-server' $ActiveBuild
    Move-Item -LiteralPath $ActiveBuild -Destination $BackupBuild
    $MovedPreviousBuild = $true
    Move-Item -LiteralPath $StagingBuild -Destination $ActiveBuild
    $InstalledNewBuild = $true

    Start-RahyarFrontend
    $localDevListeners = @(Get-NetTCPConnection -State Listen -LocalPort 3015 -ErrorAction SilentlyContinue)
    if ($localDevListeners.Count -eq 0) {
        Remove-ProjectCompatibilityJunctions
    } else {
        Write-Warning 'The local frontend still owns port 3015, so its .next junction was left in place to avoid interrupting development.'
        Remove-ProjectJunction '.next-server-backups' $BackupRoot
        Remove-ProjectJunction '.deploy-logs' $LogRoot
        Remove-ProjectJunction '.tmp' (Join-Path $FrontendOps 'temp')
    }
    try {
        Remove-OldFrontendBackups
    } catch {
        Write-Warning "Could not prune old frontend release backups: $($_.Exception.Message)"
    }
    [pscustomobject]@{
        PublishedBuild = (Get-Content -LiteralPath (Join-Path $ActiveBuild '.next\BUILD_ID') -Raw).Trim()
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
                if (-not (Test-Path -LiteralPath (Join-Path $ActiveBuild '.next\BUILD_ID'))) {
                    New-Item -ItemType Junction -Path (Join-Path $FrontRoot '.next-server') -Target $ActiveBuild | Out-Null
                    Start-LegacyRahyarFrontend
                } else {
                    Start-RahyarFrontend
                }
            }
        } catch {
            Write-Error "Automatic rollback could not restart the previous frontend: $($_.Exception.Message)"
        }
    }
    throw
}
