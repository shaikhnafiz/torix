# ToriX Build & Release Guide

This guide explains how to keep the landing website and desktop app (`source/`) organized, test changes safely, build the Windows installer, and prepare final release artifacts in `release_ready/`.

---

## 1. Repository Layout

```text
torix/
├── index.html                  # Official ToriX landing page (GitHub Pages)
├── css/                        # Website stylesheets
├── js/main.js                  # Website scripts
├── torix-branding/             # Shared brand logos & wordmarks
├── torix-images/               # Website & README screenshots
├── README.md                   # Public GitHub repository README
├── LICENSE.txt                 # Freeware license
├── BUILD_GUIDE.md              # This build & release guide
├── .gitignore                  # Excludes node_modules, build outputs, installers, release_ready/
├── release_ready/              # ONLY release artifact staging folder (at repo root, ignored by Git)
└── source/                     # Electron + React + TypeScript desktop app
    ├── electron/               # Electron main process (main.ts, binaries.ts, downloader.ts, media.ts, preload.ts, updater.ts)
    ├── src/                    # React + Vite frontend UI (App.tsx, components/, types/)
    ├── bin/                    # Bundled yt-dlp.exe and ffmpeg.exe (packaged into resources/bin)
    ├── build/                  # Windows installer icons (icon.ico, icon.png, icon.svg)
    ├── public/                 # Static app SVG assets
    ├── scripts/                # Dev launcher & icon build scripts
    ├── dist/                   # Vite build output (generated, ignored)
    ├── dist-electron/          # Compiled Electron JS output (generated, ignored)
    ├── dist-release/           # electron-builder output folder (generated)
    ├── GITHUB_RELEASE_README.md# Release notes / checksum template for GitHub Releases
    ├── LICENSE.txt             # License bundled with release artifacts
    ├── package-lock.json       # Intentionally tracked for reproducible builds & CI/CD
    └── package.json            # App version, npm scripts, and electron-builder config
```

---

## 2. Keeping Website + `source/` Organized

1. **Separate website vs. app concerns:**
   - Put landing page updates in root (`index.html`, `css/`, `js/`, `torix-images/`, `README.md`).
   - Put desktop app updates exclusively inside `source/`.
2. **Use `release_ready/` at the repo root only:**
   - The **only** release artifact folder is `release_ready/` (with an underscore) at the repository root.
   - **Do not** create or use `source/release-ready/` (with a hyphen) or `source/release_ready/`.
3. **`.gitignore` checklist (keep binaries & build outputs untracked):**
   Verify the root `.gitignore` covers all generated/release artifacts while keeping `package-lock.json` tracked:
   - [x] `source/node_modules/` (and `node_modules/`)
   - [x] `source/dist/` (and `dist/`)
   - [x] `source/dist-electron/` (and `dist-electron/`)
   - [x] `source/release/` (and `release/`, `releases/`)
   - [x] `release_ready/` (plus legacy `source/release_ready/` and `source/release-ready/`)
   - [ ] source/dist-release/
   - [x] `*.exe`, `*.msi`, `*.zip`, `*.tar.gz`
   - [x] `*.blockmap`
   - [x] `latest.yml`
   - [x] `package-lock.json` is **intentionally kept tracked** (not in `.gitignore`) for reproducible builds and future CI/CD.
4. **Keep version numbers & checksums synchronized:**
   - When bumping a release version (e.g., `1.0.1` → `1.0.2`), update:
     - `source/package.json` (`"version"`)
     - `source/src/App.tsx` (footer version badge / fallback)
     - `source/GITHUB_RELEASE_README.md` (release badge, installer filename, size, SHA-256)
     - `README.md` and `index.html` (download links, version badges, SHA-256 checksum)

---

## 3. Running Changes Safely in Development

All desktop app commands run from inside `source/`:

```powershell
cd source
```

1. **Install dependencies (first time or after `package.json` changes):**

   ```powershell
   npm install
   ```

2. **Type-check both frontend and Electron TypeScript before running or building:**

   ```powershell
   npm run typecheck
   ```

3. **Launch the live dev environment:**

   ```powershell
   $env:NODE_ENV="development"; npm run dev
   ```

   This starts Vite (`dev:vite`), watches Electron TypeScript compilation (`build:electron:watch`), and launches Electron (`dev:electron`). Setting `NODE_ENV=development` ensures `source/electron/main.ts` loads the live Vite server (`http://localhost:5173`) instead of the pre-built `source/dist/index.html` (`npm run start` serves the pre-built `dist/` and `dist-electron/` folders).

4. **Verifying runtime binaries & `yt-dlp` auto-updater safely:**

   - On startup, the app copies `yt-dlp.exe` and `ffmpeg.exe` into `path.join(app.getPath('userData'), 'bin')` if they are not already present there.
   - All `yt-dlp` / `ffmpeg` execution uses `userData/bin` (not the read-only install resources folder).
   - ~10 seconds after startup, if no downloads are active and at least 24 hours have passed since `lastChecked` in `userData/bin/engine-state.json`, `yt-dlp.exe -U` runs silently in the background.
   - To test binary initialization or the 24-hour update check locally, inspect `%APPDATA%\torix\bin\` (and `engine-state.json`).

---

## 4. Building the Production Release

From inside `source/`:

1. **Ensure a clean type-check:**

   ```powershell
   npm run typecheck
   ```

2. **Compile frontend + Electron main process and package the Windows NSIS installer:**

   ```powershell
   npm run dist
   ```

   - Runs `npm run build` (`vite build` + `tsc -p tsconfig.electron.json`).
   - Runs `electron-builder --win --x64`.
   - Outputs installer and auto-updater files into `source/dist-release/`:
     - `ToriX-Setup-<version>.exe`
     - `ToriX-Setup-<version>.exe.blockmap`
     - `latest.yml`
     - `win-unpacked/` (unpacked app for quick local smoke testing)

3. **Smoke-test the unpacked build (recommended before publishing):**
   Run `source\dist-release\win-unpacked\ToriX.exe` and verify:

   - App opens cleanly and copies `yt-dlp.exe` and `ffmpeg.exe` into `%APPDATA%\torix\bin\`.
   - Fetching video info shows short duration units (`hr`, `min`, `sec`).
   - Downloading video/audio/subtitles/thumbnails completes cleanly.
   - Quitting the app exits cleanly without lingering processes.

---

## 5. Placing Final Files in Root `release_ready/`

Once the build is verified, copy the final release artifacts (`ToriX-Setup-<version>.exe`, `ToriX-Setup-<version>.exe.blockmap`, and `latest.yml`) from `source/dist-release/` (or `source/dist/` if configured) into the **root `release_ready/`** folder (never `source/release-ready/`):

```powershell
# From repository root (torix/)
New-Item -ItemType Directory -Force -Path release_ready | Out-Null

$version = (Get-Content source/package.json | ConvertFrom-Json).version
Copy-Item "source/dist-release/ToriX-Setup-$version.exe" "release_ready/" -Force
Copy-Item "source/dist-release/ToriX-Setup-$version.exe.blockmap" "release_ready/" -Force
Copy-Item "source/dist-release/latest.yml" "release_ready/" -Force
```

*(Optionally copy `source/LICENSE.txt` and `source/GITHUB_RELEASE_README.md` if you also want them handy alongside the installer when uploading.)*

Compute the installer SHA-256 checksum for `README.md`, `source/GITHUB_RELEASE_README.md`, and `index.html`:

```powershell
Get-FileHash "release_ready/ToriX-Setup-$version.exe" -Algorithm SHA256
```

### Final Release Checklist

- [ ] `npm run typecheck` passes with zero errors
- [ ] `npm run dist` completes cleanly
- [ ] Smoke test on `win-unpacked\ToriX.exe` (or the NSIS installer) passes
- [ ] Root `release_ready/` (and **not** `source/release-ready/`) contains:
  - `ToriX-Setup-<version>.exe`
  - `ToriX-Setup-<version>.exe.blockmap`
  - `latest.yml`
- [ ] SHA-256 checksum & version updated in `README.md`, `source/GITHUB_RELEASE_README.md`, and `index.html`
- [ ] Commit and push source/website changes (`source/package-lock.json` stays tracked; confirm `git status` shows no `release_ready/`, `*.exe`, `*.blockmap`, `latest.yml`, or `dist-release/` artifacts), then upload the root `release_ready/` files to the GitHub Release
