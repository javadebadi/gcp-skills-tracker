# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A Chrome extension (Manifest V3) that lets users manually mark GCP Skills courses as completed. It injects UI into `skills.google` and `cloudskillsboost.google` pages and provides a popup for managing the list.

There is no build step, no npm, no bundler. All files are plain JS/HTML loaded directly by Chrome.

## Loading the extension

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked** and select this directory

After any code change, click the **↺ Reload** button on the extension card, then refresh the target tab.

## Architecture

**Data layer** — `chrome.storage.sync` stores a single key `completedUrls` (string array). URL comparison always goes through `normalizeForCompare` (trim + strip trailing slash + lowercase) to avoid duplicates from minor formatting differences.

**content.js** — Injected at `document_end` into matching host pages. Reads `completedUrls` from storage, injects a fixed sidebar widget and (if the current URL is completed) a toast banner. Listens for SPA navigation via `MutationObserver` and re-runs `checkAndRender` on URL change. Also listens for `{ type: 'REFRESH' }` messages from the popup.

**popup.html / popup.js** — The extension popup. Reads the active tab's URL, shows current completion status, and lets the user mark/unmark the current page or add any URL manually. After any write to storage, calls `notifyContentScript()` which sends `{ type: 'REFRESH' }` to the active tab so the sidebar updates without a page reload.

**Message flow:**
```
popup.js  →  chrome.tabs.sendMessage({ type: 'REFRESH' })  →  content.js listener  →  checkAndRender()
```

## Host permissions

The extension targets three URL patterns (with and without `www.`):
- `https://www.skills.google/*`
- `https://skills.google/*`
- `https://www.cloudskillsboost.google/*`

Both `manifest.json` (`host_permissions` and `content_scripts.matches`) and any new URL domains must be updated together if coverage is extended.
