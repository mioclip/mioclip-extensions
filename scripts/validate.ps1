<#
.SYNOPSIS
    Validate all extensions in `extensions/` using MioClip's parser and compiler.
#>
param()

$extRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\extensions")).Path
$mioclipRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..\mioclip")).Path

Write-Host "Validating extensions in $extRoot using MioClip engine..." -ForegroundColor Cyan

cargo run --manifest-path "$mioclipRoot\Cargo.toml" -p mioclip-ext --example corpus $extRoot
