<#
.SYNOPSIS
  Provision Microsoft Azure Blob Storage (with Static/CDN streaming & CORS) for jcaerospace.in
  and upload all heavy media assets (videos, 3D GLB, HDRI, high-res images) for zero-lag delivery.

.NOTES
  Prerequisites:
    1. Install Azure CLI (https://aka.ms/installazurecliwindows) and restart terminal
    2. Run: az login
    3. Run this script: .\azure-setup\deploy-azure-media.ps1
#>

param(
  [string]$ResourceGroup = "rg-jcaerospace-web",
  [string]$Location      = "centralindia",       # Closest Azure region to Bengaluru!
  [string]$StorageAcct   = "jcaerospacemedia01", # Must be globally unique lowercase alphanumeric (3-24 chars)
  [string]$ContainerName = "media"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot

Write-Host "1. Creating Resource Group ($ResourceGroup in $Location)..." -ForegroundColor Cyan
az group create --name $ResourceGroup --location $Location | Out-Null

Write-Host "2. Creating Storage Account ($StorageAcct)..." -ForegroundColor Cyan
az storage account create `
  --name $StorageAcct `
  --resource-group $ResourceGroup `
  --location $Location `
  --sku Standard_LRS `
  --kind StorageV2 `
  --allow-blob-public-access true | Out-Null

Write-Host "3. Enabling CORS for jcaerospace.in (required for Three.js GLB & HDRI streaming)..." -ForegroundColor Cyan
az storage cors add `
  --services b `
  --methods GET HEAD OPTIONS `
  --origins "https://jcaerospace.in" "https://www.jcaerospace.in" "http://127.0.0.1:8765" `
  --allowed-headers "*" `
  --exposed-headers "*" `
  --max-age 86400 `
  --account-name $StorageAcct | Out-Null

Write-Host "4. Creating public read container '$ContainerName'..." -ForegroundColor Cyan
az storage container create `
  --name $ContainerName `
  --account-name $StorageAcct `
  --public-access blob | Out-Null

Write-Host "5. Uploading videos, 3D GLB model, HDRI & images with aggressive edge caching..." -ForegroundColor Cyan
az storage blob upload-batch `
  --account-name $StorageAcct `
  --destination $ContainerName `
  --destination-path "assets" `
  --source (Join-Path $RepoRoot "assets") `
  --overwrite `
  --content-cache-control "public, max-age=2592000, immutable"

$blobBase = "https://$StorageAcct.blob.core.windows.net/$ContainerName"
Write-Host ""
Write-Host "DONE! Paste this into assets/js/media-config.js -> MEDIA_BASE_URL:" -ForegroundColor Green
Write-Host "  $blobBase" -ForegroundColor Yellow
Write-Host "(Tip: For global <30ms edge speed, attach an Azure Front Door Standard endpoint in front of $StorageAcct.)"
