# Wordwitch Store Submission Answers

_Last updated: 2026-07-07._

This is a submission aid, not legal advice. App Store Connect, Play Console, and formal trademark clearance remain authoritative at submission time.

## App Identity

- App name: `Wordwitch`
- Chinese display name: `字灵`
- Bundle ID / applicationId: `com.geoclaw.wordwitch`
- Version: `0.1.0`
- iOS build: `1`
- Android versionCode: `1`
- Category: Games / Word / Puzzle / Roguelike
- Contact: `meng.caltech@gmail.com`

## Privacy Summary

Use `docs/privacy-policy.md` as the public privacy policy text/link target.

- Accounts: No accounts.
- Ads: No ads.
- Analytics: No analytics.
- Third-party SDKs for tracking: None.
- Network calls controlled by us: None.
- Personal data collected: None.
- Personal data shared: None.
- Device permissions requested by app gameplay: None.
- Local data only: current run, meta progress, settings, generated share image before the user shares/saves it.
- User-generated content upload: None.
- In-app purchases: None currently.

## Apple App Privacy

Recommended answers for the current build:

- Data collection: `No, we do not collect data from this app.`
- Tracking: `No.`
- Third-party advertising: `No.`
- Analytics: `No.`
- User accounts: `No.`
- Privacy manifest: `ios/App/App/PrivacyInfo.xcprivacy` declares no tracking, no collected data types, and no accessed API types.

Before submission, re-check whether any future SDK, analytics, crash reporter, cloud save, payment, or account feature changes these answers.

## Google Play Data Safety

Recommended answers for the current build:

- Does the app collect or share any required user data types? `No.`
- Is all user data collected by the app encrypted in transit? `Not applicable; no user data is collected or transmitted.`
- Can users request data deletion? `Not applicable; there is no account or server-side data.`
- Does the app share user data with third parties? `No.`
- App functionality requiring device data: local-only game progress and settings, not transmitted off device.
- Privacy policy URL: publish `docs/privacy-policy.md` and paste that URL in Play Console.

## Android Signing

The repo includes `android/release-signing.properties.template`.

1. Generate or obtain a release keystore outside the repo.
2. Copy `android/release-signing.properties.template` to `android/release-signing.properties`.
3. Fill `storeFile`, `storePassword`, `keyAlias`, and `keyPassword`.
4. Build release:

```bash
JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home" \
ANDROID_HOME="/opt/homebrew/share/android-commandlinetools" \
ANDROID_SDK_ROOT="/opt/homebrew/share/android-commandlinetools" \
./gradlew assembleRelease
```

Alternatively set environment variables instead of using the local properties file:

- `WORDWITCH_ANDROID_STORE_FILE`
- `WORDWITCH_ANDROID_STORE_PASSWORD`
- `WORDWITCH_ANDROID_KEY_ALIAS`
- `WORDWITCH_ANDROID_KEY_PASSWORD`

Never commit `release-signing.properties`, `.jks`, or `.keystore` files.

## iOS Signing

Xcode project settings currently use:

- Bundle ID: `com.geoclaw.wordwitch`
- Marketing version: `0.1.0`
- Build number: `1`
- Signing style: Automatic

Before archive:

1. Open `ios/App/App.xcodeproj`.
2. Select the App target.
3. Choose the Apple Developer Team.
4. Confirm Bundle ID availability in App Store Connect.
5. Archive with a real device or generic iOS destination.

## Name Clearance

See `docs/name-clearance-notes.md`.

Current risk: Google Play already has near matches named `WordWitch` / `Word Witch`. Use a distinctive store title or complete formal clearance before public release.
