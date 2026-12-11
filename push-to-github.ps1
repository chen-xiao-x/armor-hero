#Requires -Version 5.1
$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
Set-Location -LiteralPath $root

# 1. Verify Git is installed
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    Write-Host "[ERROR] Git is not installed on this computer." -ForegroundColor Red
    Write-Host "Please install Git for Windows first: https://git-scm.com/download/win" -ForegroundColor Yellow
    Write-Host "Or simply drag the 'release' folder contents onto https://github.com/new in your browser." -ForegroundColor Cyan
    exit 1
}

# 2. Initialize repo on 'main' branch if first time
if (-not (Test-Path -LiteralPath (Join-Path $root '.git'))) {
    Write-Host "[INIT] Initializing local Git repository on branch 'main'..." -ForegroundColor Cyan
    git init -b main
}

# Ensure git user.name and user.email exist locally
$uName = git config user.name
if (-not $uName) {
    $inputName = Read-Host "Enter your Git display name (e.g. your GitHub username)"
    if (-not $inputName) { $inputName = 'ArmorHeroDev' }
    git config user.name $inputName
}
$uEmail = git config user.email
if (-not $uEmail) {
    $inputEmail = Read-Host "Enter your GitHub email address"
    if (-not $inputEmail) { $inputEmail = 'dev@users.noreply.github.com' }
    git config user.email $inputEmail
}

# 3. Configure remote 'origin' if not already set
$originUrl = ''
try { $originUrl = (git remote get-url origin 2>$null) } catch {}
if (-not $originUrl) {
    Write-Host ""
    Write-Host "First-time setup: create an empty PUBLIC repo at https://github.com/new (e.g. armor-hero)." -ForegroundColor Yellow
    $repoUrl = Read-Host "Paste your GitHub repo HTTPS URL (e.g. https://github.com/YOUR_NAME/armor-hero.git)"
    $repoUrl = $repoUrl.Trim()
    if (-not $repoUrl) {
        Write-Host "[ABORT] No repository URL provided." -ForegroundColor Red
        exit 1
    }
    git remote add origin $repoUrl
    $originUrl = $repoUrl
}

Write-Host "Remote origin: $originUrl" -ForegroundColor Cyan

# 4. Stage files (respecting .gitignore) and commit if anything changed
git add -A
$status = git status --porcelain
if ($status) {
    $defaultMsg = "Update game " + (Get-Date -Format 'yyyy-MM-dd HH:mm')
    $msg = Read-Host "Commit note (press Enter for '$defaultMsg')"
    if (-not $msg.Trim()) { $msg = $defaultMsg }
    git commit -m $msg
} else {
    Write-Host "[INFO] No new local changes to commit. Pushing current branch..." -ForegroundColor Yellow
}

# 5. Push to GitHub main branch (Git Credential Manager will open browser sign-in if needed)
Write-Host "[PUSH] Pushing to origin/main..." -ForegroundColor Green
git branch -M main
git push -u origin main

Write-Host ""
Write-Host "[DONE] Successfully pushed to GitHub!" -ForegroundColor Green
Write-Host "Next: open your repo Settings -> Pages -> Branch: main / (root) -> Save." -ForegroundColor Cyan
Write-Host "Future updates: just double-click push-to-github.bat again!" -ForegroundColor Cyan
