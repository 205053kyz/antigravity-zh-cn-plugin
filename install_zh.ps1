<#
.SYNOPSIS
    安装 Antigravity 简体中文（zh-CN）插件与壳层汉化桥接
.DESCRIPTION
    1. 自动检测本机安装的 Antigravity 版本并按版本号备份原版 app.asar 至本地 backup/
    2. 在本机现场构建并通过 V8 语法与 Electron 44 沙箱合规校验
    3. 安装标准 Antigravity 插件至 %USERPROFILE%\.gemini\config\plugins\zh-cn-localization\
    4. 部署汉化版 app.asar 并校验 SHA-256 哈希
#>
param(
    [switch]$ForceClose,
    [switch]$Relaunch,
    [switch]$SkipRebuild
)

$ErrorActionPreference = 'Stop'
$WorkDir       = $PSScriptRoot
$InstallRoot   = Join-Path $env:LOCALAPPDATA 'Programs\Antigravity'
$TargetAsar    = Join-Path $InstallRoot 'resources\app.asar'
$ExePath       = Join-Path $InstallRoot 'Antigravity.exe'
$SourceAsar    = Join-Path $WorkDir 'dist_output\app.asar'
$BuildScript   = Join-Path $WorkDir 'scripts\build_asar.js'
$PluginSrcDir  = Join-Path $WorkDir 'plugin\zh-cn-localization'
$PluginDstDir  = Join-Path $env:USERPROFILE '.gemini\config\plugins\zh-cn-localization'

Write-Host '============================================================' -ForegroundColor Cyan
Write-Host '  Antigravity 简体中文（zh-CN）插件与壳层汉化 安装程序      ' -ForegroundColor Cyan
Write-Host '============================================================' -ForegroundColor Cyan

if (-not (Test-Path $TargetAsar)) {
    throw "未找到 Antigravity 安装目录中的 app.asar：$TargetAsar"
}

if (-not $SkipRebuild -and (Test-Path $BuildScript)) {
    Write-Host '[1/5] 正在检测本机 Antigravity 版本并本地构建汉化包……' -ForegroundColor Yellow
    $prevRunAsNode = $env:ELECTRON_RUN_AS_NODE
    $env:ELECTRON_RUN_AS_NODE = '1'
    try {
        $p = Start-Process -FilePath $ExePath -ArgumentList "`"$BuildScript`"" -Wait -PassThru -NoNewWindow
        if ($p.ExitCode -ne 0) {
            throw "build_asar.js 构建失败（ExitCode=$($p.ExitCode)）"
        }
    } finally {
        $env:ELECTRON_RUN_AS_NODE = $prevRunAsNode
    }
    $reportPath = Join-Path $WorkDir 'dist_output\build_report.json'
    if (Test-Path $reportPath) {
        $rep = Get-Content $reportPath -Raw -Encoding UTF8 | ConvertFrom-Json
        Write-Host "      已构建适配 Antigravity v$($rep.targetVersion)（$($rep.exactTranslations) 条词条 + $($rep.templateRules) 条模板）" -ForegroundColor Green
    }
} else {
    Write-Host '[1/5] 跳过重新构建，直接使用现有构建产物。' -ForegroundColor Yellow
}

if (-not (Test-Path $SourceAsar)) {
    throw "未找到构建产物：$SourceAsar"
}

Write-Host "[2/5] 正在安装 Antigravity 简体中文插件 -> $PluginDstDir" -ForegroundColor Yellow
New-Item -ItemType Directory -Force -Path (Split-Path -Parent $PluginDstDir) | Out-Null
if (Test-Path $PluginDstDir) {
    Remove-Item -Recurse -Force $PluginDstDir
}
Copy-Item -Recurse -Force -LiteralPath $PluginSrcDir -Destination $PluginDstDir
Write-Host '      插件已安装（可在 Antigravity Plugins 界面直接查看与切换开关）。' -ForegroundColor Green

$procs = Get-Process -Name 'Antigravity' -ErrorAction SilentlyContinue
if ($procs) {
    if ($ForceClose) {
        Write-Host "[3/5] 正在关闭运行中的 Antigravity 进程（共 $($procs.Count) 个）……" -ForegroundColor Yellow
        $procs | Stop-Process -Force
        Start-Sleep -Seconds 2
    } else {
        Write-Host '[3/5] 检测到 Antigravity 正在运行。' -ForegroundColor Yellow
        Write-Host '      请先手动退出 Antigravity，或使用 -ForceClose 参数自动关闭后安装：' -ForegroundColor Yellow
        Write-Host "      powershell -ExecutionPolicy Bypass -File `"$PSCommandPath`" -ForceClose -Relaunch" -ForegroundColor White
        exit 2
    }
} else {
    Write-Host '[3/5] 未检测到运行中的 Antigravity 进程，准备部署。' -ForegroundColor Green
}

Write-Host '[4/5] 正在部署沙箱安全汉化版 app.asar ……' -ForegroundColor Yellow
Copy-Item -LiteralPath $SourceAsar -Destination $TargetAsar -Force

$srcHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $SourceAsar).Hash
$dstHash = (Get-FileHash -Algorithm SHA256 -LiteralPath $TargetAsar).Hash
if ($srcHash -ne $dstHash) {
    throw "SHA-256 校验失败！源=$srcHash，目标=$dstHash"
}
Write-Host "[5/5] 部署完成！SHA-256 校验通过：$dstHash" -ForegroundColor Green

if ($Relaunch -and (Test-Path $ExePath)) {
    Write-Host '正在重新启动 Antigravity……' -ForegroundColor Cyan
    Start-Process -FilePath $ExePath
} else {
    Write-Host '现在可以启动 Antigravity 体验简体中文界面！可在 Plugins 页面随时启停本插件。' -ForegroundColor Cyan
}
