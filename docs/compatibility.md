[English](./compatibility.md) · [Русский](./compatibility.ru.md)

# Compatibility and acceptance

This package remains private at 0.0.0-development. Support intent differs from tested
profiles: Sparkling is the initial host, and there is no second verified profile yet.
Changing a host/runtime requires a locked candidate fixture and regression checks on the
previous profile. Do not infer runtime support from compileOnly SDK or TypeScript types.

## Historical evidence

Lynx Lab `b7afc39`, evidence `android-2026-11-16/results.json` and
`ios-2026-11-16/results.json`, records source `6ea2ae6` with probe `3d9bd65`:

| Profile | Evidence |
|---|---|
| Pixel 9 / Android 17, Lynx 3.9.0, Sparkling 2.1.0-rc.36, ReactLynx 0.116.5 | Debug and Release R8; seven native storage tests; 10/10 JS/native scenarios in each build; process restart and Debug→Release persistence |
| iPhone 11 / iOS 18.4.1, Lynx 3.9.0, Sparkling 2.1.0-rc.36, Xcode 27.2 | Debug and Release; 10/10 JS/native scenarios in each build; process restart and in-place Debug→Release persistence |

The historical Android APK SHA256 is
`1fd1b832c33ec99a0cfbda84a098c551b056b81e8cf9f3fdc8ed73507d2d5c2c`.
The historical iOS Podfile.lock SHA256 is
`debe7271bdda7d048c316f0bb46b0729bb620c411de9125bce4a20048d04929c`.
These records do not contain the package tarball hash; they are historical results,
not exact-artifact acceptance of this migration.

## Current candidate

Standard v1 starts from `996ce72` (same runtime code as `6ea2ae6`, later README).
`check:package` emits the candidate source commit, dirty flag, tarball SHA256 and path
in `artifacts/package-evidence.json`. New consumer/device acceptance is pending.
Standalone Android checks use JDK 17, Gradle 8.9, AGP 8.7.0, Kotlin 2.0.21, compile SDK 35,
min SDK 23 and compileOnly Lynx 4.0.1. Standalone iOS uses the actual Lynx 3.9.0 header,
arm64 compile/static analysis, local Xcode 27.2 and target 12.0; CI selects Xcode 16.4.
A successful standalone compile does not prove consumer linking, autolink or device behaviour.
GitHub workflow execution is separate from local checks and is not claimed here.

The historical iOS host required deployment target 15.6 with Xcode 27.2 and old Pods.
Neither that override nor an iOS 18.4.1 run verifies the library's declared iOS 12 minimum.
Android API 23 minimum hardware is also unverified. The old Android host warned about
16 KiB native-library alignment; these checks do not certify the entire host for production.

## Required acceptance

Install the exact tarball, preserve the host lock/toolchain, and record source commit,
package hash, host commit/lock hashes, native runtime/ReactLynx, OS/device, SDK/minimums,
Gradle/AGP/Kotlin/JDK, Xcode/CocoaPods and dated results. Run Debug/Release on both platforms
and Android R8. `check:consumer` verifies installed package bytes and builds; its receipt
is compile-only. `check:android:device` runs the existing seven native tests in the probe,
without editing it, and checks seven fresh results. JS/native UI scenarios remain separate.

Cover Unicode/NUL, limits, absence, CRUD, failed overwrite, corruption, lost Keystore key,
ordering across module instances, autolink/R8, persistence after process restart and
in-place upgrade. Locked-device/reboot, reinstall/backup/restore and callback after
LynxView destruction remain outstanding. These are acceptance gaps, not stable guarantees.
Device access and destructive reinstall/reset must be coordinated with the fixture owner.

No publish or release workflow is added. Removing private:true or changing minimum support
requires a separate decision. Preserve verified profiles while evaluating host upgrades;
record candidate/blocked/unverified honestly rather than broadening version ranges.
