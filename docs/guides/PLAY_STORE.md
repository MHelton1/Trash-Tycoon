# Publishing Idle Roundsman on Google Play

Everything in the app is already set up for Google Play's current rules:

<!-- contents: made by tools/mdtoc.js, run it again after changing headings -->
## Contents

- [1. Add your upload key to GitHub (once)](#1-add-your-upload-key-to-github-once)
- [2. Build the release](#2-build-the-release)
- [3. Create the app in Play Console](#3-create-the-app-in-play-console)
- [4. App content answers](#4-app-content-answers)
- [5. Store listing](#5-store-listing)
- [6. Testing, then production](#6-testing-then-production)
- [Updating the game later](#updating-the-game-later)
- [Version 1.1: optional reward ads and the Supporter Pack](#version-11-optional-reward-ads-and-the-supporter-pack)
  - [Set up once](#set-up-once)
  - [Play Console answers that change for 1.1](#play-console-answers-that-change-for-11)

<!-- /contents -->

| Rule | How this app meets it |
|---|---|
| Package name (fixed forever after the first upload) | `app.roundsman.idle` |
| New apps must target Android 16 (API 36) from August 31, 2026 | Targets API 36, compiles against API 36, runs on Android 7.0 and newer |
| Uploads must be an Android App Bundle (.aab), signed | The build workflow makes a signed `.aab` with your upload key |
| Every update needs a higher version code | The workflow uses the run number, so it goes up on every build |
| Privacy policy for every app | https://mhelton1.github.io/Trash-Tycoon/privacy-policy.html, also inside the game (Company > Settings > Privacy). It already covers the 1.1 ads and purchases |
| Data safety must match what the app does | Version 1.0.0 collects nothing and has no third-party code. Version 1.1 adds AdMob and Play Billing; its answers are in the version 1.1 section below |
| Edge-to-edge screens on Android 15 and 16 | The header and tab bar stay clear of the status and navigation bars |
| No 32-bit-only native code, 16 KB page support | The app has no native code, so neither applies |
| Original name, icon and art | All drawn for this game; no other app found using the name Idle Roundsman |

## 1. Add your upload key to GitHub (once)

Your upload key is in the project files, in `idle-roundsman-signing/`. It is **not** in the GitHub repo, because the repo is public.

1. Open `idle-roundsman-signing/github-secrets.txt`.
2. On GitHub, open the repo > **Settings** > **Secrets and variables** > **Actions** > **New repository secret**.
3. Add the four secrets from the file (`TT_KEY_ALIAS`, `TT_KEYSTORE_PASSWORD`, `TT_KEY_PASSWORD`, `TT_KEYSTORE_BASE64`), copying each name and value exactly.
4. Save `upload-key.jks` and `github-secrets.txt` somewhere private, like a password manager. Every update must be signed with this key. If it is ever lost, Google can reset it (Play Console > Test and release > App integrity > Upload key reset).

<sub>[Back to contents](#contents)</sub>

## 2. Build the release

1. GitHub repo > **Actions** > **Build Android app** > **Run workflow**. Type the version (1.0.0 the first time) and run it.
2. When it finishes (about 5 minutes), scroll to **Artifacts** at the bottom of the run:
   - `Idle-Roundsman-google-play-…` holds `app-release.aab`, which is the file for Google Play.
   - `Idle-Roundsman-test-apk-…` holds `app-debug.apk`, which you can install straight onto your own phone to try it.

Each push to the repo also runs the tests and builds both files.

<sub>[Back to contents](#contents)</sub>

## 3. Create the app in Play Console

Play Console (play.google.com/console, $25 one-time developer fee) > **Create app**:
- App name: **Idle Roundsman**
- Default language: English (United States)
- App or game: **Game**. Free or paid: **Free**
- Tick the two declarations.

<sub>[Back to contents](#contents)</sub>

## 4. App content answers

Play Console > **Policy and programs** > **App content**. Answer each section like this:

| Section | Answer |
|---|---|
| Privacy policy | `https://mhelton1.github.io/Trash-Tycoon/privacy-policy.html` |
| App access | All functionality is available without any access restrictions |
| Ads | No, my app does not contain ads |
| Content rating | Fill in the questionnaire with category **Game**. Answer **No** to violence, fear, sexual content, language, drugs, alcohol, tobacco, gambling and simulated gambling, users interacting or sharing content, sharing location, and digital purchases. The expected rating is Everyone / PEGI 3. |
| Target audience | **13–15, 16–17 and 18 and over**. "Could your app unintentionally appeal to children?" **No**. (Including under-13 ages is allowed because the game collects nothing, but it adds the Families policy review.) |
| Data safety | "Does your app collect or share any of the required user data types?" **No**. That completes the form. |
| Advertising ID | No, the app does not use an advertising ID |
| Government apps | No |
| Financial features | My app doesn't provide any financial features |
| Health | My app does not have any health features |
| News apps | No |

<sub>[Back to contents](#contents)</sub>

## 5. Store listing

Fill in **Main store listing** from `STORE-LISTING.md` (in this folder) and upload the images in `store/` (icon, feature graphic, six phone screenshots). Google also requires a contact email shown on the listing; use one you are happy to make public.

<sub>[Back to contents](#contents)</sub>

## 6. Testing, then production

- **Personal developer account (created after November 2023):** Google requires a **closed test** first. Create a closed testing track, upload the `.aab`, and add at least **12 testers** (their Google account emails). At least 12 must opt in and stay opted in for **14 days in a row**. After that, **Apply for production** appears on the Dashboard.
- **Organization account:** you can go straight to **Production** > **Create new release**.

On the first upload, accept **Play App Signing** (Google keeps the final signing key; your upload key only proves an update came from you).

Google's review of a new app usually takes a few days, sometimes longer.

<sub>[Back to contents](#contents)</sub>

## Updating the game later

Change the code, run the workflow with a higher version (1.0.1, 1.1.0 …), and upload the new `.aab` to the same track. The version code rises on its own.

<sub>[Back to contents](#contents)</sub>

## Version 1.1: optional reward ads and the Supporter Pack

What players get:
- **Double income**: a button on the Route tab plays one rewarded ad for 30 minutes of 2x income. Players can bank up to 2 hours, so nobody can binge ads.
- **Double what the crews made while away**: one optional ad on the Welcome back screen.
- **Supporter Pack** (`supporter_pack`, one-time): every reward with no ad, gold truck cabs, a thank-you on the Company tab. It belongs to the player's Google account and is restored automatically (and with a Restore button) after a reinstall or on a new phone.
- **Built on Roundsman**: a card on the Company tab that opens https://roundsman.app.

No ad ever plays unless the player taps for it. There are no banners and no interstitials.

### Set up once

1. **AdMob**: sign in at admob.google.com with your Play Console Google account. Apps > Add app > Android > "Is the app listed on a supported app store?" No for now (link it after it is live) > name Idle Roundsman. Then Ad units > Add > **Rewarded**, name it "Double income". Copy the **App ID** (has a `~`) and the **ad unit ID** (has a `/`) and send both to Claude. They go in `web/money.js` (ad unit, and `testing: false`) and `apps/mobile/android/app/src/main/res/values/strings.xml` (app ID). Add payment and tax details under Payments.
2. **Consent message**: in AdMob open Privacy & messaging > European regulations > Create message, pick the app, and publish it. That is the consent form the game shows in Europe and the UK.
3. **app-ads.txt**: AdMob gives you one line under Apps > View all apps > app-ads.txt. It must sit at the root of the website on your Play listing. The easiest is https://roundsman.app/app-ads.txt, with the listing website set to https://roundsman.app.
4. **Play payments profile**: Play Console > Settings > Payments profile, then finish the merchant (bank and tax) setup.
5. **The product**: upload a 1.1 build to the closed test first (Play only lets you create products once the app has the billing permission). Then Monetize with Play > Products > One-time products > Create: product ID **supporter_pack**, name "Supporter Pack", description "Every reward with no ads, gold trucks, and you help fund Roundsman.", price around $3.99. Activate it.

Builds made before step 1 use Google's test IDs: test ads work but earn nothing, and the workflow prints a warning.

### Play Console answers that change for 1.1

| Section | New answer |
|---|---|
| Ads | **Yes, my app contains ads** |
| Content rating | Start a new questionnaire: same answers as before, except "Does the app allow users to purchase digital goods?" **Yes**. The rating stays Everyone |
| Advertising ID | **Yes**. Uses: **Advertising or marketing** |
| Target audience | Unchanged: 13 and over only. Keep under-13 ages off, because ads for children fall under the stricter Families rules |
| Data safety | See below |

**Data safety for 1.1** (the AdMob SDK collects these; check against Google's own page, developers.google.com/admob/android/privacy/play-data-disclosure, in case it has changed):
- Does your app collect or share any of the required user data types? **Yes**
- Is all of the user data collected by your app encrypted in transit? **Yes**
- Do you provide a way for users to request that their data is deleted? **No** (the game holds none; players control the advertising ID in Android settings)
- Data types, each **Collected and Shared**, not optional, for **Advertising or marketing, Analytics, Fraud prevention, security and compliance**:
  - Location > **Approximate location** (from the IP address)
  - App activity > **App interactions**
  - App info and performance > **Crash logs** and **Diagnostics**
  - Device or other IDs > **Device or other IDs**
- Purchases go through Google Play Billing; the game itself stores no purchase history, so nothing else is declared.

Then update the full description from `STORE-LISTING.md` (it now has the No forced ads paragraph).

## Version 1.2: reminder notification

1.2 adds an optional "Remind me when routes stop" switch (Company > Settings). It uses the POST_NOTIFICATIONS permission, which Android asks the player for only when they turn the switch on. Google Play needs no special declaration for it, and nothing changes in Data safety: the reminder is scheduled on the phone and sends no data. The exact-alarm permission is removed from the build on purpose, so there is no exact alarm declaration to fill in either.

