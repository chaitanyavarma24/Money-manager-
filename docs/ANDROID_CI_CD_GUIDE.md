# IntentSpend Android Build, Signing & Release Guide

IntentSpend is packaged for Android using **Capacitor** (`com.intentspend.app`) and automated via **GitHub Actions** (`.github/workflows/android-release.yml`).

---

## 1. Automated CI/CD Workflow

Every time you push changes or create a version tag on GitHub:
1. GitHub Actions checks out the repo and runs `npm ci`, `npm run lint`, `npm run build`, and `npx cap sync android`.
2. Gradle compiles the Android APK using Java 21.
3. If your signing secrets are configured, it builds a **signed release APK** (`IntentSpend-vX.Y.Z.apk`); otherwise it builds an installable **debug APK** (`IntentSpend-vX.Y.Z-debug.apk`).
4. On every `v*` tag push (e.g. `v1.0.0`), the APK is automatically published to **GitHub Releases** while keeping all previous stable releases intact.

---

## 2. One-Time Release Keystore Setup (Recommended)

Signing with your own keystore ensures Android lets you install future updates directly over your existing app without losing your local IndexedDB transaction history.

### Step A: Generate a Keystore Locally
Run this once on your computer (requires Java `keytool`):
```bash
keytool -genkey -v -keystore intentspend-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias intentspend
```
Keep `intentspend-release.jks` safe offline—**never commit it to Git**.

### Step B: Encode the Keystore as Base64
- **macOS / Linux:**
  ```bash
  base64 -i intentspend-release.jks | pbcopy
  ```
- **Windows PowerShell:**
  ```powershell
  [Convert]::ToBase64String([IO.File]::ReadAllBytes("intentspend-release.jks")) | clip
  ```

### Step C: Add GitHub Repository Secrets
In your GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:
- `KEYSTORE_BASE64`: Base64 string from Step B
- `KEYSTORE_PASSWORD`: Your keystore password
- `KEY_ALIAS`: `intentspend` (or the alias you chose)
- `KEY_PASSWORD`: Your key password

---

## 3. How to Trigger a New Android Release

```bash
git add .
git commit -m "feat: improve spending intent analytics"
git push origin main

git tag v1.0.0
git push origin v1.0.0
```

You can also trigger a release manually without git tags from **GitHub → Actions → Build & Release IntentSpend Android APK → Run workflow**.

---

## 4. Installing & Updating on Your Android Phone

1. Open your repository's **Releases** page on your Android phone (or tap **Check Latest APK** inside IntentSpend's **Settings** tab).
2. Download the attached `IntentSpend-vX.Y.Z.apk`.
3. Tap the downloaded APK and allow **Install unknown apps** for your browser/file manager if prompted once.
4. When a newer version is released, download and install the new `.apk` in-place—your `com.intentspend.app` data in IndexedDB stays intact.

---

## 5. Debugging Build Failures

- **TypeScript or Vite errors**: Check the `Run TypeScript Validation` or `Build Production Web Bundle` step logs. Run `npm run lint && npm run build` locally before pushing.
- **Gradle signing error**: Verify `KEYSTORE_BASE64` has no extra whitespace/newlines and that `KEY_ALIAS`, `KEYSTORE_PASSWORD`, and `KEY_PASSWORD` match your `.jks` file.
- **Capacitor sync mismatch**: Always run `npm run android:sync` if you modify Capacitor plugins locally.
