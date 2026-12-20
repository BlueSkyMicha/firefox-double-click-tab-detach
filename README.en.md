English | [简体中文](README.md)

# Firefox Double-click Tab Detach (with merge back)

A [userChrome.js](https://github.com/MrOtherGuy/fx-autoconfig) script: double-click a tab to detach it into its own **normal (non-maximized) window**; inside a detached window, double-click any tab (even if it is the only tab) to **merge the whole window back** into the window it came from — tab order and the selected tab are preserved.

- Double-clicking in a normal window with only one tab does nothing
- Double-clicking while multiple tabs are selected detaches all selected tabs together
- If the source window has already been closed, merging does nothing
- This repo bundles the complete fx-autoconfig files, so no separate loader installation is needed

Developed and tested on Firefox 161.0.1 (Windows); in theory it works on any desktop Firefox that supports fx-autoconfig.

## How it works

- Captures `dblclick` on the tab strip and locates the double-clicked `.tabbrowser-tab`
- In a normal window with more than one tab, calls `gBrowser.replaceTabsWithWindow(tab, options)` to detach. Firefox's native tab detaching makes the new window inherit the opener's maximized state, so when the opener is maximized the script passes centered `left`/`top`/`width`/`height` as window features; the new window opens normal-sized from the very first frame (restoring afterwards is always at least one frame late, which is why it used to flash maximized and then shrink back)
- Double-clicking again inside the detached window moves every tab back with `Tabbrowser.adoptTab()`, then closes the detached window

## Install (Windows)

1. Download or clone this repository
2. In the repo directory, run (triggers UAC once):

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\install-windows.ps1
   ```

   The script will:
   - find the Firefox install directory (registry → `C:\Program Files\Mozilla Firefox`)
   - find the default profile (the default profile in `profiles.ini`)
   - copy `chrome/` into the profile folder (no administrator rights needed)
   - copy `config.js` and `defaults/pref/config-prefs.js` into the install directory (requests UAC automatically)

3. **Fully quit Firefox** (including the tray icon), then start it again.

### Manual install

| Copy to | From |
| --- | --- |
| `Firefox install dir\config.js` | `program/config.js` |
| `Firefox install dir\defaults\pref\config-prefs.js` | `program/defaults/pref/config-prefs.js` |
| `<profile>\chrome\JS\double-click-tab-detach.uc.js` | `chrome/JS/double-click-tab-detach.uc.js` |
| `<profile>\chrome\utils\*` | `chrome/utils/*` (6 files) |

Profile folder path: open `about:support` in Firefox and look at the "Profile Folder" entry.

Other platforms:

- macOS: `Firefox.app/Contents/Resources/config.js`, `Firefox.app/Contents/Resources/defaults/pref/config-prefs.js`
- Linux: usually `/usr/lib/firefox/` (depends on the distribution), everything else is the same; the profile is still under `~/.mozilla/firefox/<profile>/`

## Verify

1. After starting Firefox, open `about:config` and search for `userChromeJS`; you should see `userChromeJS.enabled = true` (written automatically by the loader on first start)
2. Double-click a tab: you should get a new, non-maximized window
3. Double-click any tab inside the new window: the new window closes and the tabs return to the original window

If nothing happens, check these in order:

- Is `chrome/utils` placed under `<profile>/chrome` (not `chrome/utils/utils`)?
- Are both files in the Firefox install directory in place?
- Were the old processes fully quit (confirm in Windows Task Manager that no firefox.exe is left)?
- Open the Browser Toolbox (Ctrl+Alt+Shift+I; set `devtools.chrome.enabled` to true first) and check the console for `[double-click-tab-detach]` errors

## Uninstall

Deleting any one of the following disables the script:

- `<profile>\chrome\JS\double-click-tab-detach.uc.js`

To remove the loader as well, delete:

- `<profile>\chrome\utils\`
- `Firefox install dir\config.js`
- `Firefox install dir\defaults\pref\config-prefs.js`

## Notes

- Writing to the Firefox install directory requires administrator rights, and major Firefox updates may overwrite those files; re-run the install script after an update
- `config-prefs.js` disables the autoconfig sandbox (`general.config.sandbox_enabled = false`), which this loader requires; it also means code in `config.js` runs with full privileges. Only use loader files from trusted sources
- This script may overlap in behavior with tab-management extensions (such as Tree Style Tab); if something misbehaves, disable such extensions first to isolate the issue

## License & Credits

- This repository's own content (`chrome/JS/double-click-tab-detach.uc.js`, `install-windows.ps1`, the README files, etc.) is licensed under **MIT**; see [`LICENSE`](LICENSE) at the repository root for the full text
- `chrome/utils/` and `program/` come from [fx-autoconfig](https://github.com/MrOtherGuy/fx-autoconfig) (by MrOtherGuy, version 0.10.16) and remain under **MPL-2.0**; they are not covered by the MIT license. The full license text is in `third-party/fx-autoconfig/LICENSE`, and the file list and fetch date are in `SOURCE.md` in the same directory
