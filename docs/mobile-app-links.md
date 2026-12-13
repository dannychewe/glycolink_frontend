# Mobile app links

The patient app opens reset, verification, and sign-in links from `najehealth.com` and `www.najehealth.com`.

## Android

`public/.well-known/assetlinks.json` binds both website hosts to the Android package and the EAS production signing certificate. If the Google Play app-signing certificate is different from the EAS certificate, add its SHA-256 fingerprint to the same list before distributing the Play build.

## iOS

The Apple App Site Association route is served at `/.well-known/apple-app-site-association` on both hosts. Configure these production environment variables before deploying:

- `IOS_APPLE_TEAM_ID`: the 10-character Apple Developer Team ID used to sign the app.
- `IOS_BUNDLE_IDENTIFIER`: optional; defaults to `com.najehealth.app`.

The route intentionally returns `503` until the Team ID is configured, so it does not publish an invalid association file.

## Verify the deployment

After deploying, check that both hosts return the association files without redirects:

- `https://najehealth.com/.well-known/assetlinks.json`
- `https://www.najehealth.com/.well-known/assetlinks.json`
- `https://najehealth.com/.well-known/apple-app-site-association`
- `https://www.najehealth.com/.well-known/apple-app-site-association`

The app must be rebuilt after adding Android intent filters or iOS associated domains. App links cannot be enabled for a previously built binary through a website deployment alone.
