# ParkinToday Android app

This is `parkintoday_app.html`, unchanged, packaged as an Android app.
The one added line loads `ble-shim.js`, a bridge that gives the page native Android Bluetooth
(Android's in-app browser has no Web Bluetooth). Works with the existing ESP32 firmware
`parkintoday_app_control.ino`; no firmware change needed. PIN: whatever APP_PIN is in the firmware.

## Get the APK (GitHub builds it for you, free)
1. Create a new repository on github.com (e.g. `parkintoday-app`), Public or Private.
2. Upload ALL files and folders from this zip, keeping the folders
   (including `.github/workflows/build-apk.yml`). "Add file -> Upload files" works; drag the whole folder in.
   If the Actions tab shows nothing, GitHub skipped the hidden `.github` folder: click
   "Add file -> Create new file", name it `.github/workflows/build-apk.yml`, paste the contents of
   `build-apk.yml` (copy in the main folder of this zip) and commit.
3. Open the **Actions** tab. The "Build ParkinToday APK" run starts by itself (or click "Run workflow").
4. Wait about 5 minutes for the green tick. Open the run, scroll to **Artifacts**,
   download **ParkinToday-APK** (a zip with `ParkinToday.apk` inside).

## Install on the phone
1. Copy `ParkinToday.apk` to the phone and tap it.
2. Allow "Install unknown apps" for your file manager/browser when Android asks.
3. Open ParkinToday, tap Connect to bot, allow Bluetooth (and Location) permissions,
   pick ParkinToday-01, enter the PIN.

## Change the page later
Edit `www/index.html` in the repository (keep the `ble-shim.js` line); GitHub rebuilds the APK.
