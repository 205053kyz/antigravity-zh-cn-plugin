<#
.SYNOPSIS
    一键还原 Antigravity 原版英文界面（可选移除简体中文插件）
#>
param(
    [switch]$ForceClose,
    [switch]$Relaunch,
    [switch]$RemovePlugin
)

$ErrorActionPreference = 'Stop'
$WorkDir      = $PSScriptRoot
$InstallRoot  = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity'
$TargetAsar   = Join-Path $InstallRoot 'resources\app.asar'
$ExePath      = Join-Path $InstallRoot 'Antigravity.exe'
$BackupAsar   = Join-Path $WorkDir 'backup\app.asar.orig'
$PluginDstDir = Join-Path $env:USERPROFILE '.gemini\config\plugins\zh-cn-localization'

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '          Antigravity 原版英文界面 一键还原程序             ' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

if (-not (Test-Path $BackupAsar)) {
    throw "未找到原版备份文件：$BackupAsar"
}

$procs = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
if ($procs) {
    if ($ForceClose) {
        Write-Host "正在关闭运行中的 Antigravity 进程（共 $($procs.Count) 个）……" -ForegroundColor Yellow
        $procs | Stop-Process -Force
        Start-Sleep -Seconds 2
    } else {
        Write-Host '检测到 Antigravity 正在运行。请先退出 Antigravity，或使用 -ForceClose 参数自动关闭后还原：' -ForegroundColor Yellow
        Write-Host "powershell -ExecutionPolicy Bypass -File `"$PSCommandPath`" -ForceClose -Relaunch" -ForegroundColor White
        exit 2
    }
}

Copy-Item -LiteralPath $BackupAsar -Destination $TargetAsar -Force
$srcHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $BackupAsar).Hash
$dstHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $TargetAsar).Hash
if ($srcHash -ne $dstHash) {
    throw "SHA-256 校验失败！"
}
Write-Host "已成功还原原版英文 app.asar！SHA-256：$dstHash" -ForegroundColor Green

if ($RemovePlugin -and (Test-Path $PluginDstDir)) {
    Remove-Item -Recurse -Force $PluginDstDir
    Write-Host "已移除插件目录：$PluginDstDir" -ForegroundColor Green
}

if ($Relaunch -and (Test-Path $ExePath)) {
    Start-Process -FilePath $ExePath
}
