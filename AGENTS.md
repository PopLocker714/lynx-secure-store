# @lynx-lab/secure-store

Read CONTRIBUTING.md and docs/compatibility.md. Package standard v1: Lynx Lab b7afc39.
Keep the small TS API → validated callback bridge → Kotlin/ObjC layout. Preserve API,
error codes, AES-GCM/Keystore/AAD/atomic writes and Keychain SecItemUpdate semantics.

- Baseline/check: `bun run check`; supply chain: `bun audit`, `bun dedupe --check`.
- Format: `bun run format`, `bun run format:native`.
- Native: `bun run check:android`, `LYNX_MODULE_HEADER=/real/header bun run check:ios`.
- Consumer compile: CONSUMER_ROOT + CONSUMER_TARBALL → `bun run check:consumer`.
- Android instrumentation: additionally reserve ANDROID_SERIAL, then `bun run check:android:device`.
- Check disk and serialize native builds; never use an occupied device.
- Test-only Bun type-resolution deviation and exact native exceptions: CONTRIBUTING.md.
- Maintain EN/RU docs together; repeat packaging and compare public declarations.
- Keep publication in the explicitly authorized GitHub Actions OIDC release workflow.
- Keep host SDK versions pinned during checks.
