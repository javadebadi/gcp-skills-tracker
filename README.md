# GCP Skills Tracker

A Chrome extension for tracking your progress through [Google Cloud Skills Boost](https://www.cloudskillsboost.google) and [skills.google](https://skills.google) courses. Since these platforms don't always persist your completion state the way you'd like, this extension lets you manually mark any course or path URL as completed and keeps your own local record.

> Not published on the Chrome Web Store — install directly from source (takes about 30 seconds).

## What it does

- Injects a sidebar widget on every skills.google / cloudskillsboost.google page showing whether you've marked that page complete
- Shows a "You completed this!" banner when you land on a page you've already marked
- Popup lets you mark the current page, add any URL manually, and manage your full list
- Syncs across Chrome sessions via `chrome.storage.sync`

## Installation

**Requirements:** Google Chrome (or any Chromium-based browser)

1. Clone or download this repository:
   ```bash
   git clone https://github.com/javadebadi/gcp-skills-tracker.git
   ```

2. Open Chrome and go to `chrome://extensions`

3. Enable **Developer mode** (toggle in the top-right corner)

4. Click **Load unpacked** and select the cloned folder

5. The extension icon will appear in your toolbar. Pin it for easy access.

To update after pulling new changes, go back to `chrome://extensions` and click the reload button on the extension card.

## Usage

**Mark the current page:** Open the popup from the toolbar and click "Mark as completed."

**Mark any URL:** Paste a course URL into the "Add any URL manually" field in the popup and click Add.

**Remove a course:** Open the popup and click the × next to any entry in the completed list.

**Export your list:** Click **Export .txt** in the popup to download a plain text file (`gcp-completed-courses.txt`) with one URL per line. Useful for backups or sharing your list between machines.

**Import a list:** Click **Import .txt** and select a plain text file with one URL per line. The extension skips blank lines, duplicates, and lines that are already in your list, then shows how many were added.

The sidebar widget (right edge of the page) gives you a quick glance — blue circle means not yet marked, green checkmark means completed.

## Browser compatibility

Tested on Chrome. Should work on any Chromium-based browser (Edge, Brave, Arc) that supports Manifest V3 extensions.

## Contributing

Pull requests welcome. The extension has no build step — edit the files directly and reload the extension in `chrome://extensions` to test.
