# ============================================================================
# Dragon Glow — local WordPress dev environment
#
# WHY THIS EXISTS
#   The theme was being verified with ~330 Playwright scripts pointing at
#   https://dragonglow.freehosting.dev. 129 of them call page.goto() inside a
#   loop, and every load creates a PHP entry process on the host. Free shared
#   hosting caps concurrent entry processes, so a batch of harness runs read as
#   a traffic burst: requests started failing, and InfinityFree suspended the
#   account ("reaching server limits"). Locally there is no entry-process cap,
#   no CPU-seconds quota, no 50k daily-hit ceiling, and no one to suspend you.
#
# WHAT THIS SCRIPT DOES
#   1. Ensures WooCommerce is present in tmp-local/ (junctioned into WP).
#   2. Points the WP install's dragon-glow theme at THIS workspace via a
#      directory junction, so edits are live with no copy step.
#   3. Activates WooCommerce.
#   4. Starts MySQL + Apache if they are not already listening.
#
# WHAT IT DOES NOT DO
#   - It never deletes the theme. Junctions are removed with `rmdir`, which
#     unlinks the pointer only; the target directory is untouched.
#   - It never writes to, or reads from, the live hosting account.
#
# USAGE
#   powershell -ExecutionPolicy Bypass -File scripts/local-wp-setup.ps1
#   powershell -ExecutionPolicy Bypass -File scripts/local-wp-setup.ps1 -WooCommerce off
#
# OUTPUT
#   Local site: http://localhost/wordpress-6.8.3-vi/wordpress
#   Point harnesses at it with:  $env:DG_BASE = "<that URL>"
# ============================================================================

[CmdletBinding()]
param(
    [ValidateSet('on', 'off')]
    [string]$WooCommerce = 'on',

    [string]$XamppRoot  = 'C:\xampp',
    [string]$WpRoot     = 'C:\xampp\htdocs\wordpress-6.8.3-vi\wordpress',
    [string]$DbName     = 'wordpress_db',
    [string]$DbUser     = 'root',
    [string]$DbPass     = ''
)

$ErrorActionPreference = 'Stop'

$RepoRoot  = Split-Path -Parent $PSScriptRoot
$ThemeDir  = Join-Path $RepoRoot 'wp-content\themes\dragon-glow'
$TmpLocal  = Join-Path $RepoRoot 'tmp-local'
$WcSource  = Join-Path $TmpLocal 'wc\woocommerce'
$WcTarget  = Join-Path $WpRoot  'wp-content\plugins\woocommerce'
$ThemeLink = Join-Path $WpRoot  'wp-content\themes\dragon-glow'

$Mysql = Join-Path $XamppRoot 'mysql\bin\mysql.exe'
$Mysqld = Join-Path $XamppRoot 'mysql\bin\mysqld.exe'
$Httpd  = Join-Path $XamppRoot 'apache\bin\httpd.exe'

function Write-Step($msg) { Write-Host "`n== $msg" -ForegroundColor Cyan }
function Write-Ok($msg)   { Write-Host "   $msg" -ForegroundColor Green }
function Write-Warn2($m)  { Write-Host "   $m"   -ForegroundColor Yellow }

# ---------------------------------------------------------------------------
# 0. Preflight
# ---------------------------------------------------------------------------
Write-Step 'Preflight'
if (-not (Test-Path (Join-Path $ThemeDir 'functions.php'))) { throw "Theme not found at $ThemeDir" }
if (-not (Test-Path (Join-Path $WpRoot 'wp-config.php')))   { throw "WordPress not found at $WpRoot" }
if (-not (Test-Path $Mysql))   { throw "mysql.exe not found at $Mysql" }
if (-not (Test-Path $Mysqld))  { throw "mysqld.exe not found at $Mysqld" }
if (-not (Test-Path $Httpd))   { throw "httpd.exe not found at $Httpd" }
Write-Ok "theme   : $ThemeDir"
Write-Ok "wp root : $WpRoot"

New-Item -ItemType Directory -Force -Path $TmpLocal | Out-Null

# ---------------------------------------------------------------------------
# 1. WooCommerce source
# ---------------------------------------------------------------------------
Write-Step 'WooCommerce source'
if (Test-Path (Join-Path $WcSource 'woocommerce.php')) {
    Write-Ok 'already staged in tmp-local/wc'
} else {
    if (-not (Test-Path (Join-Path $TmpLocal 'woocommerce.zip'))) {
        Write-Warn2 'downloading woocommerce.latest-stable.zip ...'
        $ProgressPreference = 'SilentlyContinue'
        Invoke-WebRequest -Uri 'https://downloads.wordpress.org/plugin/woocommerce.latest-stable.zip' `
            -OutFile (Join-Path $TmpLocal 'woocommerce.zip') -UseBasicParsing -TimeoutSec 300
    }
    Write-Warn2 'extracting (takes ~1 min, 5.4k files) ...'
    Expand-Archive -Path (Join-Path $TmpLocal 'woocommerce.zip') -DestinationPath (Join-Path $TmpLocal 'wc') -Force
    Write-Ok 'staged in tmp-local/wc'
}

# ---------------------------------------------------------------------------
# 2. Enable plugins dir + theme junction
#    NOTE: rmdir / non-recursive. Never -Recurse: that would delete the theme
#    contents through the junction (and this theme dir is the repo itself).
# ---------------------------------------------------------------------------
Write-Step 'Junctions'

if (Test-Path $WcTarget) {
    $item = Get-Item $WcTarget -Force
    if ($item.LinkType -eq 'Junction') { cmd /c rmdir "$WcTarget" }
    else { throw "$WcTarget exists and is NOT a junction - refusing to touch it." }
}
New-Item -ItemType Junction -Path $WcTarget -Target $WcSource | Out-Null
Write-Ok "plugins/woocommerce -> tmp-local/wc/woocommerce"

if (Test-Path $ThemeLink) {
    $item = Get-Item $ThemeLink -Force
    if ($item.LinkType -eq 'Junction') {
        $current = @($item.Target)[0]
        if ($current -ne $ThemeDir) {
            Write-Warn2 "repointing (was: $current)"
            cmd /c rmdir "$ThemeLink"
        }
    } else {
        throw "$ThemeLink exists and is NOT a junction - refusing to touch it (would risk the repo)."
    }
}
if (-not (Test-Path $ThemeLink)) {
    New-Item -ItemType Junction -Path $ThemeLink -Target $ThemeDir | Out-Null
}
Write-Ok "themes/dragon-glow -> $ThemeDir"
Write-Ok ('DG_VERSION: ' + ((Select-String -Path (Join-Path $ThemeDir 'functions.php') -Pattern "DG_VERSION',\s*'([0-9.]+)" | Select-Object -First 1).Matches.Groups[1].Value))

# ---------------------------------------------------------------------------
# 3. Database — activate WooCommerce on/off
# ---------------------------------------------------------------------------
Write-Step "Database (WooCommerce = $WooCommerce)"

$serverUp = [bool](Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)
if (-not $serverUp) {
    Write-Warn2 'starting mysqld ...'
    # Use an isolated local data directory when this installation provides one.
    $localIni = Join-Path $XamppRoot 'mysql\dg-local.ini'
    $serverArgs = @('--standalone')
    if (Test-Path -LiteralPath $localIni -PathType Leaf) {
        # MariaDB requires --defaults-file to be the first argument.
        $serverArgs = @('--defaults-file=' + $localIni, '--standalone')
    }
    Start-Process -FilePath $Mysqld -ArgumentList $serverArgs -WorkingDirectory (Join-Path $XamppRoot 'mysql') -WindowStyle Hidden
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue) { break }
    }
}
if (-not (Get-NetTCPConnection -LocalPort 3306 -State Listen -ErrorAction SilentlyContinue)) {
    throw 'MySQL did not start on port 3306.'
}
Write-Ok 'mysqld listening on 3306'

# The DB that actually matters is the one wp-config.php points at — after
# scripts/import-live-db.ps1 ran, that is the imported database (dg_local),
# NOT the $DbName default. Reading it here keeps this script and the site in
# agreement instead of silently toggling a database nobody is serving.
$WpConfig = Join-Path $WpRoot 'wp-config.php'
$cfgMatch = [regex]::Match((Get-Content $WpConfig -Raw), "define\(\s*'DB_NAME'\s*,\s*'([^']+)'")
if (-not $cfgMatch.Success) { throw "Could not read DB_NAME from $WpConfig" }
$ConfiguredDb = $cfgMatch.Groups[1].Value
if ($ConfiguredDb -ne $DbName) {
    Write-Warn2 "wp-config.php points at '$ConfiguredDb' - using that instead of '$DbName'"
    $DbName = $ConfiguredDb
}
Write-Ok "database: $DbName"

$onList  = 'a:2:{i:0;s:37:"wordpress-mcp-trunk/wordpress-mcp.php";i:1;s:27:"woocommerce/woocommerce.php";}'
$offList = 'a:1:{i:0;s:37:"wordpress-mcp-trunk/wordpress-mcp.php";}'
$newList = if ($WooCommerce -eq 'on') { $onList } else { $offList }

# Write the SQL to a file: passing serialized PHP arrays through PowerShell
# quoting is a reliable way to corrupt them.
$sqlFile = Join-Path $TmpLocal 'set-active-plugins.sql'
# Write without BOM — MariaDB rejects a BOM at the start of a script.
[System.IO.File]::WriteAllText(
    $sqlFile,
    "UPDATE ``$DbName``.wp_options SET option_value = '$newList' WHERE option_name = 'active_plugins';`n",
    (New-Object System.Text.UTF8Encoding($false))
)

$mysqlArgs = @('-u', $DbUser)
if ($DbPass) { $mysqlArgs += "-p$DbPass" }
& $Mysql @mysqlArgs --default-character-set=utf8mb4 -e "source $($sqlFile -replace '\\','/')" 2>&1 | Out-Null
if ($LASTEXITCODE -ne 0) { throw "Failed to update active_plugins (exit $LASTEXITCODE)" }

$active = & $Mysql @mysqlArgs -N -B -e "SELECT option_value FROM $DbName.wp_options WHERE option_name='active_plugins';" 2>&1
Write-Ok "active_plugins = $active"

# ---------------------------------------------------------------------------
# 4. Apache
# ---------------------------------------------------------------------------
Write-Step 'Apache'

if (-not (Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue)) {
    Write-Warn2 'starting httpd ...'
    Start-Process -FilePath $Httpd -WindowStyle Hidden
    for ($i = 0; $i -lt 30; $i++) {
        Start-Sleep -Milliseconds 500
        if (Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue) { break }
    }
}
if (-not (Get-NetTCPConnection -LocalPort 80 -State Listen -ErrorAction SilentlyContinue)) {
    throw 'Apache did not start on port 80.'
}

$siteUrl = (& $Mysql @mysqlArgs -N -B -e "SELECT option_value FROM $DbName.wp_options WHERE option_name='home';" 2>&1)

Write-Step 'Probe'
$probeUri = [uri]$siteUrl
if ($probeUri.Scheme -notin 'http','https' -or -not $probeUri.IsLoopback) {
    throw 'Refusing to probe a non-local WordPress URL.'
}
try {
    $r = Invoke-WebRequest -Uri $siteUrl -UseBasicParsing -TimeoutSec 90 -MaximumRedirection 0
    Write-Ok "HTTP $($r.StatusCode) - $($r.Content.Length) bytes"
} catch {
    $code = $_.Exception.Response.StatusCode.value__
    throw "Local site returned HTTP $code. Check C:\xampp\apache\logs\error.log`n$($_.Exception.Message)"
}

Write-Host @"

--------------------------------------------------------------------------
Local environment ready.

  Site      : $siteUrl
  Harnesses : `$env:DG_BASE = '$siteUrl'
  Logs      : C:\xampp\apache\logs\error.log

Run a harness against it:
  node tmp-resp/lib/smoke.cjs

Switch WooCommerce state without re-running this script:
  powershell -ExecutionPolicy Bypass -File scripts/local-wp-setup.ps1 -WooCommerce off
--------------------------------------------------------------------------
"@ -ForegroundColor Cyan
