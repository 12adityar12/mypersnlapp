# MyLife Premium UI Prototype

A redesigned, mobile-first personal health and lifestyle app prototype.

## Features in this build
- Premium forest-green dashboard and responsive mobile layout
- Daily goal ring and habit checklist
- Health, fitness, nutrition, routine, mindfulness and growth sections
- Water-intake counter
- Health, activity, food and mood entry forms
- Insights page, AI assistant placeholder and profile
- Local browser storage and JSON data export
- PWA manifest and offline service worker

## Try it
For installability, publish the contents of this folder to an HTTPS static host (for example GitHub Pages). Open the HTTPS URL in Chrome on Android, then choose Chrome menu → Install app / Add to Home screen.

## Current limitations
This is a polished interactive web prototype, not yet a native Android APK. The AI assistant, Health Connect, account login, secure cloud sync, medical document storage and encrypted backup are not connected. Entries are stored locally in this browser. Export your data before clearing browser storage. The sample dashboard metrics and chart bars are illustrative, not live measurements.

## Files
- `index.html` — app layout
- `styles.css` — premium visual system
- `app.js` — interactions and local data
- `manifest.webmanifest` — PWA metadata
- `sw.js` — offline cache


## PWA installability update
This version includes 192×192 and 512×512 PNG app icons in `icons/`, plus an updated manifest and service worker cache. Upload/replace all files and the `icons` folder in the GitHub repository. Then wait for GitHub Pages to redeploy, reload the site in Chrome, and try Install again.


## GitHub Pages subpath configuration
This build sets the manifest `id`, `start_url`, `scope`, and icon URLs explicitly to `/mypersnlapp/` for the published repository URL `https://12adityar12.github.io/mypersnlapp/`. It also increments the service-worker cache version. If you use a different repository name, update these paths accordingly.
