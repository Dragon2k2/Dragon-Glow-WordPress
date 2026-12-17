# ============================================================================
# Dragon Glow — import a live database dump into the local WordPress
#
# WHY
#   Verifying layout against a half-empty local DB produces false results:
#   missing products, empty cart, no orders, different menu. Importing the real
#   dump means localhost renders the same pages the live site does, so the
#   Playwright harnesses can be pointed at localhost with confidence.
#
# HOW TO GET THE DUMP (InfinityFree / phpMyAdmin)
#   1. Control Panel -> phpMyAdmin for the account.
#   2. Select the database -> Export.
#   3. Format: SQL.  Output: save to file.  Compression: none.
#   4. Save it to  tmp-local/live.sql  in this repo.
#
# WHAT THIS SCRIPT DOES
#   1. Backs up wp-config.php (once, to wp-config.php.bak).
#   2. Repoints DB_NAME in wp-config.php at the new database.
#   3. Creates the database (utf8mb4).
#   4. Imports the dump.
#   5. Rewrites the live URL to the local URL (dry run first, then real).
#   6. Verifies by reading back `home` / `siteurl` / post count.
#
# SAFETY
#   - Never touches the live server; it reads a file you exported.
#   - Refuses to run while DB_NAME is already wordpress_db *and* the target is
#     wordpress_db (that is the base local DB this environment was built on).
#   - wp search-replace runs with --skip-columns=guid; a dry run prints the
#     change count before anything is written.
#   - wp-config.php.bak is created once and never overwritten, so you can
#     always get back to the pre-import credentials.
#
# USAGE
#   powershell -ExecutionPolicy Bypass -File scripts\import-live-db.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\import-live-db.ps1 `
#       -Dump tmp-local\live.sql -DbName dg_local
# ============================================================================

[CmdletBinding()]
param(
    [string]$Dump      = '',
    [string]$DbName    = 'dg_local',
    [string]$DbUser    = 'root',
    [string]$DbPass    = '',
    [string]$XamppRoot = 'C:\xampp',
    [string]$WpRoot    = 'C:\xampp\htdocs\wordpress-6.8.3-vi\wordpress',
    [string]$LocalUrl  = 'http://localhost/wordpress-6.8.3-vi/wordpress'
)

$ErrorActionPreference = 'Stop'

$RepoRoot = Split-Path -Parent $PSScriptRoot
$TmpLocal = Join-Path $RepoRoot 'tmp-local'
if (-not $Dump) { $Dump = Join-Path $TmpLocal 'live.sql' }

$Php      = Join-Path $XamppRoot 'php\php.exe'
$Mysql    = Join-Path $XamppRoot 'mysql\bin\mysql.exe'
$WpCli    = Join-Path $TmpLocal 'wp-cli.phar'
$WpConfig = Join-Path $WpRoot 'wp-config.php'
$WpBackup = Join-Path $WpRoot 'wp-config.php.bak'

function Write-Step($m) { Write-Host "`n== $m" -ForegroundColor Cyan }
function Write-Ok($m)   { Write-Host "   $m" -ForegroundColor Green }
function Write-Warn2($m){ Write-Host "   $m" -ForegroundColor Yellow }

function Invoke-Wp {
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$WpArgs)
    # Native tools write warnings to stderr. With $ErrorActionPreference='Stop'
    # PowerShell 5.1 turns *any* stderr line into a terminating error, so switch
    # to Continue around the call and judge success by output content instead.
    $prev = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $Php $WpCli "--path=$WpRoot" @WpArgs 2>&1
    } finally {
        $ErrorActionPreference = $prev
    }
}

# ---------------------------------------------------------------------------
Write-Step 'Preflight'

if (-not (Test-Path $Dump)) {
    throw @"
Dump not found: $Dump

Export it first:
  1. InfinityFree Control Panel -> phpMyAdmin
  2. Select the database -> Export -> Format: SQL -> Go
  3. Save the file as  tmp-local\live.sql
  4. Re-run this script
"@
}
if (-not (Test-Path $Php))      { throw "php.exe not found: $Php" }
if (-not (Test-Path $Mysql))    { throw "mysql.exe not found: $Mysql" }
if (-not (Test-Path $WpConfig)) { throw "wp-config.php not found at $WpConfig" }

# Refuse the destructive case: target == the base dev DB that already exists.
$currentDbName = ([regex]::Match((Get-Content $WpConfig -Raw), "define\(\s*'DB_NAME'\s*,\s*'([^']+)'")).Groups[1].Value
if ($DbName -eq 'wordpress_db') {
    throw "Refusing to import over 'wordpress_db' - it is the base dev database. Pick another -DbName."
}
Write-Ok "dump      : $Dump ($([math]::Round((Get-Item $Dump).Length / 1MB, 2)) MB)"
Write-Ok "target DB : $DbName  (wp-config currently points at '$currentDbName')"
Write-Ok "local URL : $LocalUrl"

# A BOM at the top of a .sql file makes MySQL choke on the first statement
# ("syntax error near '\uFEFF'"). Editors on Windows add one silently, so strip
# it here rather than making the failure the user's problem.
$dumpBytes = [System.IO.File]::ReadAllBytes($Dump)
if ($dumpBytes.Length -ge 3 -and $dumpBytes[0] -eq 0xEF -and $dumpBytes[1] -eq 0xBB -and $dumpBytes[2] -eq 0xBF) {
    $clean = [System.IO.File]::ReadAllText($Dump).TrimStart([char]0xFEFF)
    [System.IO.File]::WriteAllText($Dump, $clean, (New-Object System.Text.UTF8Encoding($false)))
    Write-Warn2 'stripped a UTF-8 BOM from the dump (MySQL cannot parse it)'
}

if (-not (Test-Path $WpCli)) {
    Write-Warn2 'wp-cli.phar missing - downloading ...'
    $ProgressPreference = 'SilentlyContinue'
    Invoke-WebRequest -Uri 'https://raw.githubusercontent.com/wp-cli/builds/gh-pages/phar/wp-cli.phar' `
        -OutFile $WpCli -UseBasicParsing -TimeoutSec 300
}

# ---------------------------------------------------------------------------
Write-Step 'MySQL'
if (-not (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
    Write-Warn2 'starting mysqld ...'
    Start-Process -FilePath (Join-Path $XamppRoot 'mysql\bin\mysqld.exe') -ArgumentList '--standalone' -WindowStyle Hidden
    for ($i = 0; $i -lt 40; $i++) {
        Start-Sleep -Milliseconds 500
        if (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue) { break }
    }
}
if (-not (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
    throw 'MySQL did not start on port 3306.'
}
Write-Ok 'listening on 3306'

$mysqlArgs = @('-u', $DbUser)
if ($DbPass) { $mysqlArgs += "-p$DbPass" }

# ---------------------------------------------------------------------------
Write-Step "Repoint wp-config.php at '$DbName'"

if (-not (Test-Path $WpBackup)) {
    Copy-Item $WpConfig $WpBackup
    Write-Ok 'backup written: wp-config.php.bak'
} else {
    Write-Warn2 'wp-config.php.bak already exists - keeping the original backup'
}

$cfg = Get-Content $WpConfig -Raw
$cfg = [regex]::Replace($cfg, "(define\(\s*'DB_NAME'\s*,\s*')[^']*(')", "`${1}$DbName`${2}")
# NOTE: Set-Content -Encoding UTF8 writes a BOM on PowerShell 5.1, and a BOM at
# the very top of wp-config.php makes PHP emit a warning on every request.
# Write UTF-8 without BOM explicitly.
[System.IO.File]::WriteAllText($WpConfig, $cfg, (New-Object System.Text.UTF8Encoding($false)))
Write-Ok "DB_NAME = $DbName"

# ---------------------------------------------------------------------------
Write-Step 'Create + import'

& $Mysql @mysqlArgs -e "CREATE DATABASE IF NOT EXISTS ``$DbName`` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'CREATE DATABASE failed.' }
Write-Ok "$DbName created"

$importOut = Invoke-Wp 'db' 'import' $Dump
$importOut | ForEach-Object { Write-Host "   $_" }
if ($importOut -notmatch 'Success') { throw 'Database import did not report success. See output above.' }
$tables = (& $Mysql @mysqlArgs -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DbName';" 2>&1).Trim()
Write-Ok "$tables tables imported"

# ---------------------------------------------------------------------------
Write-Step 'Rewrite URLs'

$liveUrl = (& $Mysql @mysqlArgs -N -B -e "SELECT option_value FROM ``$DbName``.wp_options WHERE option_name='home' LIMIT 1;" 2>&1).Trim()
Write-Ok "home in dump: $liveUrl"

if ($liveUrl -and $liveUrl -ne $LocalUrl) {
    Write-Warn2 'dry run:'
    Invoke-Wp 'search-replace' $liveUrl $LocalUrl '--all-tables' '--skip-columns=guid' '--dry-run' |
        ForEach-Object { Write-Host "   $_" }

    Write-Warn2 'applying:'
    Invoke-Wp 'search-replace' $liveUrl $LocalUrl '--all-tables' '--skip-columns=guid' |
        ForEach-Object { Write-Host "   $_" }
} else {
    Write-Ok 'URLs already local - no search-replace needed'
}

# ---------------------------------------------------------------------------
Write-Step 'Verify'

$homeOpt    = (Invoke-Wp 'option' 'get' 'home')
$siteurlOpt = (Invoke-Wp 'option' 'get' 'siteurl')
$pageCount  = (Invoke-Wp 'post' 'list' '--post_type=page' '--format=count')
$activeTheme = (Invoke-Wp 'theme' 'list' '--status=active' '--field=name')

Write-Ok "home    = $homeOpt"
Write-Ok "siteurl = $siteurlOpt"
Write-Ok "pages   = $pageCount"
Write-Ok "theme   = $activeTheme"

if ($homeOpt -ne $LocalUrl) {
    Write-Warn2 "home is '$homeOpt', expected '$LocalUrl' - rerun the search-replace manually."
}

# WooCommerce option may not exist in a dump taken before WC was installed.
$wc = (& $Mysql @mysqlArgs -N -B -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$DbName' AND table_name LIKE 'wp_woocommerce%';" 2>&1).Trim()
Write-Ok "WooCommerce tables: $wc"

Write-Host @"

--------------------------------------------------------------------------
Import finished.

  Site      : $LocalUrl
  Database  : $DbName
  Backup    : wp-config.php.bak  (restore with: Copy-Item wp-config.php.bak wp-config.php)

If pages 404 or redirect to the live host, the site URL did not rewrite fully:

  & "$Php" "$WpCli" --path="$WpRoot" search-replace '$liveUrl' '$LocalUrl' --all-tables --skip-columns=guid

Then point the harnesses at it:

  `$env:DG_BASE = '$LocalUrl'
  node tmp-resp/lib/smoke.cjs
--------------------------------------------------------------------------
"@ -ForegroundColor Cyan
