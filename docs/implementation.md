[English](./implementation.md) · [Русский](./implementation.ru.md)

# Implementation and integration

The flat layout remains TypeScript API → callback bridge → platform storage.
Argument/response validation and Promise errors belong to JS; native owns keys, crypto
and disk/Keychain. Login/refresh/logout orchestration belongs to the application.

Android owns one serial ThreadPoolExecutor per process, shared across Lynx views.
Idle threads expire after 30 seconds. Queued lambdas retain their module/store and callback
until completion; SecureStore holds applicationContext, not an Activity. Callback delivery
occurs outside the operation catch to avoid a second invocation after a callback failure.
iOS uses a serial dispatch queue; blocks retain arguments/callbacks through completion.
There are no UI operations. A destroyed bridge may drop completion. The Android Debug
probe verified that a delayed native read response did not reach the destroyed view,
and that a fresh view received a response. The iOS teardown path awaits verification.
The public API adds neither timeout nor cancellation.

Android uses one non-exportable AES-256-GCM Keystore key per record and a fresh 12-byte
nonce per write. AAD binds the ciphertext to the key name and versioned namespace.
Hashed filenames live in noBackupFilesDir. Hashing does not hide guessable key names.
Writes sync temporary ciphertext, then atomically rename in the same directory. Reads,
failed writes and missing keys do not trigger automatic reset. Deletion removes ciphertext
and then its key; only ENOENT means absent. Decrypted byte arrays are cleared; string
zeroing is not guaranteed. Multi-process access is unsupported.

iOS uses generic-password items scoped by bundle ID/service and account. Synchronization
is disabled; accessibility is AfterFirstUnlockThisDeviceOnly. Existing items use
SecItemUpdate, never delete-before-write. Reinstall may preserve Keychain items; the app
owns first-run/sign-out policy. Android uninstall removes application data. No biometric
prompt, access-group customization, accessibility option or foreign-format migration exists.

Writes cross Lynx/JNI in a JSON `{ value }` envelope to protect raw NUL from truncation.
Native responses are JSON strings containing either `{ status: 'ok', value: null|string }`
or `{ status: 'error', code }`; string values are percent encoded. JS rejects malformed
JSON/status/code/encoding and non-null mutation acknowledgements. This encoding changes
transport only; original strings are stored. Error text never includes native causes.

Autolink uses lynx.lib.json. Android declares kapt and Java 11; host Gradle/Lynx versions
remain host-owned. iOS requires ARC and the LynxNativeModule marker immediately before
@interface. If autolink is unavailable, register the module explicitly:

```kotlin
LynxEnv.inst().registerModule("LynxSecureStoreModule", LynxSecureStoreModule::class.java)
```

```objc
[config registerModule:LynxSecureStoreModule.class];
```

The earlier design research compared Expo SecureStore / react-native-keychain and
published Lynx packages. This implementation retains the small async API and platform
primitives, without Expo/RN bridges, destructive automatic recovery or delete-before-write.
Reference snapshots were reviewed in Lynx Lab on 2026-11-09; this migration copies no
upstream code and preserves those storage decisions. See the platform references:
[Android Keystore](https://developer.android.com/privacy-and-security/keystore),
[Keychain Services](https://developer.apple.com/documentation/security/keychain-services).
