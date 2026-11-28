# Microsoft Azure Zero-Lag Media & Database Setup (`jcaerospace.in`)

To eliminate video buffering and 3D `.glb` load lag globally — and store inquiry leads or Telemetry Vault credentials securely in a real database — wire the website to Microsoft Azure in two clean layers:

## 1. Zero-Lag Media Delivery (Azure Blob Storage + Azure Front Door CDN)
Databases (SQL / Cosmos DB) are **not** meant to stream `.mp4` videos or `.glb` 3D files — doing that actually adds lag. Instead, put static media in **Azure Blob Storage (`centralindia` region near Bengaluru)** fronted by **Azure Front Door CDN**, which supports HTTP byte-range video scrubbing and global edge caching:

1. Install Azure CLI on Windows (`winget install Microsoft.AzureCLI`) and sign in with `az login`.
2. Run:
   ```powershell
   .\azure-setup\deploy-azure-media.ps1
   ```
3. Copy the printed Blob/Front Door URL into `assets/js/media-config.js`:
   ```js
   MEDIA_BASE_URL: 'https://jcaerospacemedia01.blob.core.windows.net/media',
   ```
4. Push to GitHub — `index.html`, `main.js`, and `jetayu-3d.js` will automatically stream both Blender videos, `jetayu-mk5.glb`, and `hangar-studio.hdr` from Azure with zero lag!

## 2. Database & Secure Telemetry Backend (Azure Static Web Apps + Cosmos DB / Table Storage)
For **dynamic data** (contact form submissions, partner/investor briefs, and genuinely hiding Telemetry Vault schematics behind server-side auth instead of client-side JS):
- Host the frontend on **Azure Static Web Apps (Free Tier)** linked to your `pranavjc8/pranavjc8.github.io` GitHub repo (supports custom domain `jcaerospace.in` + free SSL from GoDaddy DNS).
- Add two tiny **Azure Functions** (`/api/inquiry` → saves leads to **Azure Cosmos DB Free Tier** or **Azure Table Storage** and emails `pranav@jcaerospace.in`; `/api/telemetry` → checks clearance code server-side and returns time-limited Azure Blob **SAS URLs** for classified schematics so Google can never index them).
- Set `API_BASE_URL` in `assets/js/media-config.js` to activate it automatically.
