<#
.SYNOPSIS
  安装 Firefox「双击标签分离窗口 / 双击合并回原窗口」脚本及其 userChrome.js 加载器（fx-autoconfig）。

.DESCRIPTION
  1. 把 chrome 目录（脚本 + 加载器工具）复制到默认配置文件夹，不需要管理员。
  2. 把 config.js 和 defaults/pref/config-prefs.js 复制到 Firefox 安装目录，需要管理员，会自动请求 UAC。
  3. 完成后完全退出并重启 Firefox。

.PARAMETER ProfileDir
  指定配置文件夹路径；默认从 profiles.ini 的默认配置推断。

.PARAMETER FirefoxDir
  指定 Firefox 安装目录；默认从注册表和常见路径探测。

.PARAMETER ProgramOnly
  只安装 Firefox 安装目录部分（内部用于 UAC 提权后的第二次调用，一般不用手动指定）。
#>
[CmdletBinding()]
param(
    [string]$ProfileDir,
    [string]$FirefoxDir,
    [switch]$ProgramOnly
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

function Get-FirefoxDir {
    if ($FirefoxDir) { return $FirefoxDir }
    $candidates = @(
        'C:\Program Files\Mozilla Firefox',
        'C:\Program Files (x86)\Mozilla Firefox'
    )
    $reg = 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\firefox.exe'
    if (Test-Path $reg) {
        $p = (Get-ItemProperty $reg -ErrorAction SilentlyContinue).'(default)'
        if ($p) { $candidates = @((Split-Path -Parent $p)) + $candidates }
    }
    foreach ($c in $candidates) {
        if (Test-Path (Join-Path $c 'firefox.exe')) { return $c }
    }
    throw '找不到 Firefox 安装目录，请用 -FirefoxDir 指定。'
}

function Get-DefaultProfile {
    if ($ProfileDir) { return $ProfileDir }
    $ini = Join-Path $env:APPDATA 'Mozilla\Firefox\profiles.ini'
    if (!(Test-Path $ini)) { throw "找不到 $ini，请用 -ProfileDir 指定配置文件夹。" }
    $default = $null
    $section = ''
    $sections = @{}
    foreach ($raw in Get-Content $ini) {
        $line = $raw.Trim()
        if ($line -match '^\[(.+)\]$') {
            $section = $matches[1]
            $sections[$section] = @()
        } elseif ($section) {
            $sections[$section] += $line
        }
    }
    foreach ($name in $sections.Keys) {
        if ($name -like 'Install*') {
            foreach ($l in $sections[$name]) {
                if ($l -match '^Default=(.*)$') { $default = $matches[1] }
            }
        }
    }
    if ($default) {
        $abs = Join-Path (Join-Path $env:APPDATA 'Mozilla\Firefox') ($default -replace '/', '\')
        if (Test-Path $abs) { return $abs }
    }
    $profiles = Join-Path $env:APPDATA 'Mozilla\Firefox\Profiles'
    $p = Get-ChildItem $profiles -Directory -Filter '*default-release*' -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($p) { return $p.FullName }
    throw '找不到默认配置文件夹，请用 -ProfileDir 指定。'
}

function Copy-ProgramFiles([string]$dir) {
    $src = Join-Path $root 'program\config.js'
    $dest = Join-Path $dir 'config.js'
    if (Test-Path $dest) {
        $old = Get-Content -LiteralPath $dest -Raw
        $new = Get-Content -LiteralPath $src -Raw
        if ($old -ne $new) {
            Copy-Item -LiteralPath $dest -Destination "$dest.bak" -Force
            Write-Host "已备份原有 config.js -> config.js.bak" -ForegroundColor Yellow
        }
    }
    Copy-Item -LiteralPath $src -Destination $dest -Force
    $prefDir = Join-Path $dir 'defaults\pref'
    New-Item -ItemType Directory -Force -Path $prefDir | Out-Null
    Copy-Item -LiteralPath (Join-Path $root 'program\defaults\pref\config-prefs.js') -Destination (Join-Path $prefDir 'config-prefs.js') -Force
}

$firefox = Get-FirefoxDir

if (-not $ProgramOnly) {
    $profile = Get-DefaultProfile
    Write-Host "配置文件夹: $profile"
    $chrome = Join-Path $profile 'chrome'
    New-Item -ItemType Directory -Force -Path (Join-Path $chrome 'JS'), (Join-Path $chrome 'utils') | Out-Null
    Copy-Item -LiteralPath (Join-Path $root 'chrome\JS\double-click-tab-detach.uc.js') -Destination (Join-Path $chrome 'JS') -Force
    Copy-Item -Path (Join-Path $root 'chrome\utils\*') -Destination (Join-Path $chrome 'utils') -Force
    Write-Host '配置文件夹部分完成。' -ForegroundColor Green
}

Write-Host "Firefox 安装目录: $firefox"
$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if ($isAdmin) {
    Copy-ProgramFiles $firefox
    Write-Host '安装目录部分完成。' -ForegroundColor Green
} elseif ($ProgramOnly) {
    throw '需要管理员权限；请以管理员身份重新运行。'
} else {
    Write-Host '安装目录需要管理员权限，正在请求 UAC 提权…'
    $argList = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$PSCommandPath`"",
                 '-ProgramOnly', '-FirefoxDir', "`"$firefox`"")
    $p = Start-Process -FilePath (Get-Process -Id $PID).Path -Verb RunAs -ArgumentList $argList -Wait -PassThru
    if ($p.ExitCode -ne 0) { throw "提权安装失败（退出码 $($p.ExitCode)）。" }
    Write-Host '安装目录部分完成。' -ForegroundColor Green
}

Write-Host ''
Write-Host '安装完成。请完全退出 Firefox 后重新启动，然后双击标签页测试。' -ForegroundColor Cyan
