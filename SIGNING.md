# Persistent APK signing — owner setup

Do not commit a keystore, passwords, private key or base64 data. The owner creates and retains the key offline. Store encrypted backups of the keystore and recovery passwords in separate secure locations. Losing this key prevents updates with the same application ID.

1. On a trusted local machine with JDK, create a private keystore (interactive prompts):
   ```bash
   keytool -genkeypair -v -keystore move-release.p12 -storetype PKCS12 -alias move -keyalg RSA -keysize 3072 -validity 10000
   keytool -list -v -keystore move-release.p12 -alias move
   ```
2. In repository Settings → Secrets and variables → Actions, set repository secrets:
   - MOVE_KEYSTORE_B64: base64 of the keystore (encode locally, never post it in chat).
   - MOVE_KS_PASS: keystore password.
   - MOVE_KEY_PASS: key password (normally same for PKCS12).
   - MOVE_KEY_ALIAS: move.
3. Set repository **variable** MOVE_CERT_SHA256 to the certificate SHA-256 shown by keytool (with or without colons).
4. Run Android APK workflow manually with require_stable_signing enabled. It must build an unsigned release, sign it with the key, check the pinned fingerprint, and upload the verified artifact. SIGNING-MODE.txt must say stable. Do not treat successful debug builds as stable-signed.
5. For later builds retain the same key and increment versionCode. Android requires the same signing identity for in-place updates. Existing debug APKs generally use different keys: back up profiles before any uninstall. RC7 and earlier lack the backup feature, so a safe migration from a differently signed installed version cannot be guaranteed.

No production distribution is authorized by this setup. Verify model redistribution terms and device acceptance first.
