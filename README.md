> **English** · [Русский](./README.ru.md)

# @lynx-lab/secure-store

**Unreleased. Verified on physical Pixel 9 (Android 17) and iPhone 11 (iOS 18.4.1), 2026-11-16.**
The package stays private pending the remaining lifecycle/recovery checks.

Small asynchronous token storage for ReactLynx/Sparkling: iOS Keychain and
Android Keystore-backed AES-256-GCM. No React Native, Expo or third-party
JavaScript runtime is required.

## API

```ts
import { getItemAsync, setItemAsync, deleteItemAsync, SecureStoreError } from '@lynx-lab/secure-store'

await setItemAsync('refresh_token', token)
const saved = await getItemAsync('refresh_token') // string | null
await deleteItemAsync('refresh_token')
```

Call from the **background thread** (for example a ReactLynx effect or event
handler), never from main-thread code or module scope. Imports perform no native
work. A missing native module rejects; writes never silently succeed.

Keys: 1–256 ASCII letters, digits, `.`, `_`, `-`. Values: well-formed strings,
including empty strings, up to **16 KiB in UTF-8** (`MAX_VALUE_BYTES`). Serialize
objects yourself. This is a token store, not a file/database API.

All three functions return promises. `getItemAsync` returns `null` only for an
absent record. Mutations resolve to `undefined` after a native acknowledgement;
deleting an absent record succeeds. Native operations are serialized within one
app process, including across multiple Lynx views. Multi-process access is unsupported.

## Errors

`SecureStoreError.code` is one of:

- `invalid_argument`: invalid key/value or value exceeds 16 KiB.
- `unavailable`: missing module, wrong JS thread or unavailable native store.
- `locked`: the OS currently denies access while locked; retry after unlocking.
- `key_unavailable`: encryption key missing or invalidated; no automatic reset.
- `corrupt_data`: authentication/decoding of a stored record failed.
- `storage_error`: another native/bridge failure.
- `protocol_error`: an invalid native response.

Do not treat every failure as logout or a missing token. Errors expose no key,
value, raw native exception or cause; the library does not log credentials.
Deleting a damaged Android record explicitly also removes its per-record key,
allowing a subsequent write. A delete failure must be handled before retrying login.

## Storage policy

**Android (API 23+).** One non-exportable Keystore AES key per record; fresh GCM
nonce per write; authenticated additional data binds the ciphertext to the key
name and format namespace. Ciphertext files use hashed names under
`Context.noBackupFilesDir`. Temporary ciphertext is synced and renamed over the
old record in the same directory. Failed reads never erase data. No
`EncryptedSharedPreferences` dependency or host backup-manifest replacement.
Key names are not secrets: hashing filenames is not protection against guessing.

**iOS (12+).** Generic-password items in a service dedicated to this package and
bundle ID, with synchronization disabled and
`kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`. Reads become available after
the first unlock following reboot, including while locked afterwards. Items do
not migrate to another device; this is **not** a claim that all backup copies are
impossible. Updates use `SecItemUpdate`, without delete-before-write.

iOS Keychain records can survive reinstall; this draft does not automatically
clear them on first launch. Android app removal clears its app data. Define your
app's reinstall/sign-out policy explicitly. `deleteItemAsync` removes the local
credential only: server-side session revocation remains the app's responsibility.

No biometric gate, shared access groups, configurable accessibility, synchronous
API, global clear, web fallback or import of another library's encrypted format.
This protects data at rest, not against hostile JS executing inside the app,
a compromised app process or a fully compromised device. Plaintext necessarily
exists in JS/native memory; Java/JS string zeroization is not guaranteed. Hardware
backing is device-dependent and not guaranteed by this package.

## Native integration

`lynx.lib.json` follows the existing `@lynx-lab` packages. The host supplies the
Lynx Gradle/autolink plugins; the library uses kapt and Java 11. Android references
Lynx 4.0.1 as `compileOnly`; the host supplies the actual SDK. iOS uses an
Objective-C autolink marker and an unpinned `Lynx` pod dependency, like our other
packages. No permission or Face ID description is needed for this non-biometric API.

Manual registration if autolink is unavailable:

```kotlin
LynxEnv.inst().registerModule("LynxSecureStoreModule", LynxSecureStoreModule::class.java)
```

```objc
[config registerModule:LynxSecureStoreModule.class];
```

There is no published package, remote repository or release automation. The
podspec remote is a future release location. Local built tarballs are used by
the lab probe; JS and native parts must come from the same build.

The internal bridge sends writes in a JSON `{ value }` envelope and returns
percent-encoded values inside its JSON responses. This preserves NUL across
Lynx/JNI and the probe runtime's JSON parser. Stored values and the public API
remain plain strings; the 16 KiB limit applies before transport encoding.

## Verification

Passed: TypeScript, Biome, 3 Bun regression tests, Android debug/release builds,
7 instrumented tests on Pixel 9, and 10 JS/native scenarios in both builds.
Covered Unicode/NUL, size/key limits, write/read/overwrite/delete, concurrency,
encrypted storage, tampering, missing Keystore keys, failed writes, autolinking,
R8 and persistence across a process restart and an in-place debug→release update.

iOS: Debug and Release device builds each passed 10 JS/native scenarios, including
Unicode/NUL, limits and concurrency. Persistence survived a process restart and
an in-place Debug→Release update. Autolinking worked
with Lynx 3.9.0 / Sparkling 2.1.0-rc.36. The probe was built with Xcode 27.2 and
`IPHONEOS_DEPLOYMENT_TARGET=15.6`; this does not verify the declared iOS 12 floor.

Still unverified: locked-device behavior,
reinstall/backup/restore, and callbacks after destruction of a Lynx view.
The old probe host emits a 16 KiB native-library alignment warning in debug;
this run does not certify its entire dependency stack for production.

## License

MIT. This is an independent implementation using platform APIs; Expo SecureStore,
react-native-keychain and published Lynx packages were research references.
