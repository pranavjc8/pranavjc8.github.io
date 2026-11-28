/**
 * JC AEROSPACE — Centralized Media CDN & Azure Backend Configuration
 *
 * ZERO-LAG CLOUD SWITCHOVER:
 * 1. Currently defaults to relative paths ("") so local preview & GitHub Pages work immediately.
 * 2. After running azure-setup/deploy-azure-media.ps1, paste your Azure Blob / Azure Front Door
 *    CDN endpoint into MEDIA_BASE_URL (e.g., "https://jcaerospace-cdn.azureedge.net/media")
 *    so all HD videos, 3D GLB models, and HDRI maps stream from global Microsoft Azure edge nodes
 *    with HTTP byte-range seeking and zero lag!
 * 3. Paste your Azure Functions API endpoint into API_BASE_URL to persist inquiries in
 *    Azure Cosmos DB / Table Storage and verify Telemetry Vault codes server-side.
 */
window.JC_CONFIG = {
  MEDIA_BASE_URL: '', // Set to Azure Front Door / Blob CDN URL when provisioned (no trailing slash)
  API_BASE_URL: '',   // Set to Azure Functions URL for Cosmos DB inquiries & server-side Vault auth

  media(relativePath) {
    const clean = relativePath.replace(/^\/+/, '');
    if (!this.MEDIA_BASE_URL) return clean;
    return `${this.MEDIA_BASE_URL.replace(/\/+$/, '')}/${clean}`;
  },
};
