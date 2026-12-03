[English](./README.md) · [Русский](./README.ru.md)

# @lynx-lab/secure-store

MIT-licensed, open-source asynchronous token storage for Lynx (not yet released on npm): iOS Keychain and Android
Keystore-backed AES-256-GCM. No React Native, Expo or third-party JS runtime dependency.

## Platform and feature support

| Capability | Android | iOS |
|---|---|---|
| Async read / write / delete | Implemented | Implemented |
| Empty strings, Unicode and NUL; up to 16 KiB UTF-8 | Implemented | Implemented |
| Serialized operations across Lynx views in one process | Implemented | Implemented |
| Storage policy | Per-record Keystore key; ciphertext in noBackupFilesDir | Keychain AfterFirstUnlockThisDeviceOnly; no synchronization |
| Biometric prompt, global clear, web fallback, multi-process access | Not provided | Not provided |

The standard-v1 runtime passed consumer Debug/Release on physical Android and iOS,
including Android R8. Release tests covered process restart and reinstall on both
platforms. On iOS the record was still readable after reboot and the first unlock.
Android Debug covered delivery of a late response after `LynxView.destroy()`.
Reads while iOS is locked, backup/restore and iOS callback delivery after view destruction
remain unverified. npm publication remains disabled with `private: true`.
Exact artifacts and limits are in [compatibility](./docs/compatibility.md).

## Requirements

Call native operations from the Lynx background thread (BTS), for example an effect or
event handler. ReactLynx module scope also executes on the main thread. Imports perform
no native work. Sparkling is the first host; other hosts need their own integration checks.

Declared minimums are Android API 23 and iOS 12.0. The host can require newer versions.
Testing at these minimums is pending. See [verified profiles](./docs/compatibility.md#verified-profile-and-os-minimums).

## Local installation

The [source repository](https://github.com/PopLocker714/lynx-secure-store) is public.
There is no published npm release yet. Build and inspect a local tarball:

```sh
bun install --frozen-lockfile
bun run check
# In the consumer, use the exact archive path printed by check:package:
bun add /absolute/path/to/secure-store-<sha256>.tgz
```

Run `bundle exec pod install` in the consumer's iOS directory. Android uses Lynx
Autolink. Both JS and native code must come from the same archive. No permission,
Face ID usage description or backup-manifest replacement is needed. Manual registration
and bridge details are in [implementation](./docs/implementation.md).

## Usage

```ts
import { getItemAsync, setItemAsync, deleteItemAsync } from '@lynx-lab/secure-store'

// Invoke from a BTS handler/effect, not ReactLynx module scope.
export async function saveToken(token: string) {
    await setItemAsync('refresh_token', token)
    return getItemAsync('refresh_token')
}

export async function clearLocalToken() {
    await deleteItemAsync('refresh_token')
}
```

## API and errors

| Export | Contract |
|---|---|
| `getItemAsync(key): Promise<string \| null>` | `null` only when absent; storage failures reject |
| `setItemAsync(key, value): Promise<void>` | Resolves after native acknowledgement; failed overwrite does not intentionally delete the previous record |
| `deleteItemAsync(key): Promise<void>` | Idempotent local removal; does not revoke the server session |
| `MAX_VALUE_BYTES` | 16,384 bytes of UTF-8 before transport encoding |
| `SecureStoreError` / `SecureStoreErrorCode` | Stable sanitized errors, no key/value/raw native cause |

Keys contain 1–256 ASCII letters, digits, `.`, `_`, `-`. Values are well-formed strings,
including empty strings. Serialize objects yourself. Lone surrogates and oversized
values reject before native access. First callback settles a promise; there is no timeout
or cancellation API. Mutations require a null native acknowledgement.

Error codes: `invalid_argument`, `unavailable`, `locked`, `key_unavailable`, `corrupt_data`,
`storage_error`, `protocol_error`. Do not treat every failure as logout or a missing token.
Damaged records are not automatically erased. Explicit deletion of a damaged Android
record also removes its per-record key; handle deletion failure before retrying login.

## Storage limits

iOS records can survive reinstall. AfterFirstUnlock permits access after the first
unlock following reboot, including while locked afterwards; it is not a biometric gate.
ThisDeviceOnly prevents migration to another device, not all possible backup copies.
The app owns sign-out/reinstall and server revocation policy. Hardware-backed keys and
zeroing JS/Java strings are not guaranteed. Hostile JS in the app or a compromised
process/device is outside this data-at-rest protection. See [implementation](./docs/implementation.md).

[Contributing and checks](./CONTRIBUTING.md) · [Compatibility](./docs/compatibility.md) · [MIT](./LICENSE)
