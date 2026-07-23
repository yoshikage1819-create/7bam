[CmdletBinding(DefaultParameterSetName = 'Create')]
param(
    [string]$RepositoryRoot,

    [Parameter(ParameterSetName = 'Create')]
    [string]$Reason = 'Long-running project checkpoint',

    [Parameter(ParameterSetName = 'Create')]
    [switch]$Preview,

    [Parameter(Mandatory, ParameterSetName = 'Latest')]
    [switch]$Latest
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$skillRoot = Split-Path -Parent $PSScriptRoot
$defaultRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $skillRoot))
$root = if ($RepositoryRoot) {
    (Resolve-Path -LiteralPath $RepositoryRoot).Path
} else {
    (Resolve-Path -LiteralPath $defaultRoot).Path
}

$handoffDirectory = Join-Path $root 'docs\handoffs'

if ($Latest) {
    if (-not (Test-Path -LiteralPath $handoffDirectory -PathType Container)) {
        throw "Handoff directory does not exist: $handoffDirectory"
    }

    $latestFile = Get-ChildItem -LiteralPath $handoffDirectory -File |
        Where-Object { $_.Name -match '^\d{4}-\d{2}-\d{2}-\d{4}-project-handoff\.md$' } |
        Sort-Object -Property Name -Descending |
        Select-Object -First 1

    if (-not $latestFile) {
        throw "No timestamped project handoff exists in: $handoffDirectory"
    }

    $latestFile.FullName
    exit 0
}

$templatePath = Join-Path $skillRoot 'references\handoff-template.md'
if (-not (Test-Path -LiteralPath $templatePath -PathType Leaf)) {
    throw "Handoff template does not exist: $templatePath"
}

$timestamp = Get-Date -Format 'yyyy-MM-dd-HHmm'
$targetPath = Join-Path $handoffDirectory "$timestamp-project-handoff.md"

if (Test-Path -LiteralPath $targetPath) {
    throw "Refusing to overwrite an existing handoff: $targetPath"
}

if ($Preview) {
    $targetPath
    exit 0
}

[System.IO.Directory]::CreateDirectory($handoffDirectory) | Out-Null
$createdAt = Get-Date -Format 'yyyy-MM-dd HH:mm:ss zzz'
$template = [System.IO.File]::ReadAllText($templatePath, [System.Text.Encoding]::UTF8)
$content = $template.Replace('{{CREATED_AT}}', $createdAt)
$content = $content.Replace('{{REPOSITORY_ROOT}}', $root)
$content = $content.Replace('{{HANDOFF_REASON}}', $Reason)
[System.IO.File]::WriteAllText($targetPath, $content, [System.Text.UTF8Encoding]::new($false))

$targetPath
