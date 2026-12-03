[English](./compatibility.md) · [Русский](./compatibility.ru.md)

# Compatibility and acceptance

The source is public under MIT. Candidate 0.1.0 is prepared with `private: true`. Support intent differs from tested
profiles: Sparkling is the initial host, and there is no second verified profile yet.
Changing a host/runtime requires a locked candidate fixture and regression checks on the
previous profile. Do not infer runtime support from compileOnly SDK or TypeScript types.

## Verified profile and OS minimums

| Scope | Android | iOS |
|---|---|---|
| Declared module minimum | API 23 | iOS 12.0 |
| Minimum in the tested consumer build | API 24 | iOS 15.6 |
| Release tested on hardware | Pixel 9 / Android 17 (R8) | iPhone 11 / iOS 18.4.1 |

On 2026-12-01, probe `6ac54fe` with Sparkling 2.1.0-rc.36 and Lynx 3.9.0
passed Secure Store 10/10 on both phones, including leading U+FEFF, NUL, concurrent
operations and persistence after a process restart. The tested Secure Store source
was `964478f`, tarball SHA256 `6f9e2fa553e1f4858fcff030682707a94279327242d357b645645268b6c23645`.
Testing at the declared minimums is pending.

Results from other devices and OS versions are welcome. In an
[issue](https://github.com/PopLocker714/lynx-secure-store/issues), include the device model,
OS, package and host/runtime versions, build variant, steps and result. Use synthetic values.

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
in `artifacts/package-evidence.json`. Recorded consumer/device acceptance follows below.
Standalone Android checks use JDK 17 (Java/Kotlin target 11), Gradle 8.9, AGP 8.7.0, Kotlin 2.0.21, compile SDK 35,
min SDK 23 and compileOnly Lynx 4.0.1. Standalone iOS uses the actual Lynx 3.9.0 header,
arm64 compile/static analysis, local Xcode 27.2 and target 12.0. On 2026-11-18, all CI
jobs passed on `0ac0db7`, including iOS (Xcode 27.2 on `xcode-27`). See the [CI receipt](https://github.com/PopLocker714/lynx-lab/blob/docs/package-standards/docs/evidence/local-ci-2026-11-18/results.json).
Update native and JavaScript together for the framing change. The new native code also
accepts the previous write envelope, and existing stored records use the same format.
A successful standalone compile does not prove consumer linking, autolink or device behaviour.
The CI receipt above applies to its recorded commit.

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
in-place upgrade. Confirm reinstall, reboot, locked-device access, backup/restore
and callback delivery after LynxView destruction in the relevant platform profiles.
Device access and destructive reinstall/reset must be coordinated with the fixture owner.

The release workflow currently prepares an archive and its manifest. Removing `private: true`
or changing minimum support requires a separate decision. Preserve verified profiles while evaluating host upgrades;
record candidate/blocked/unverified honestly rather than broadening version ranges.

## Recorded consumer acceptance (2026-11-17)

Source `c350fce`, tarball `35c107ef060160b9559f5065734d790b9c46bdf0d292090c7b9014dc86877acd`: 65 package tests; direct Android instrumentation 7/7. Pixel 9 / Android 17 and iPhone 11 / iOS 18.4.1 Debug/Release passed 10/10 JS/native scenarios, process restart and in-place Debug→Release persistence, Android R8. The four builds used archive `3f3aff3429d0aae225d2348e57f9d2743ea4f08a54ed2a4e16666977762fb7d2`; the final archive changes only CONTRIBUTING EN/RU, with 25 other files identical. Profile: Sparkling 2.1.0-rc.36 / Lynx 3.9.0 / ReactLynx 0.116.5. Evidence: probe `855fdde` / `8dffb04`, `docs/evidence/secure-store-2026-11-17/results.json`.

Release 10/10 and actual native source bindings also passed on both devices with ReactLynx 0.125.0 / Rsbuild 2.1.10 and the same native host (probe `616c66a`, evidence `51ae596`). Old AGP UTP aborted before tests; direct instrumentation passed. An extra Debug test APK on Release failed and is not claimed passing.

## Recorded consumer acceptance (2026-12-03)

Archive `ed21e74acb6c14d694ccf4f04cd86fbb44672de68782f48bdcbee28cbceb690d`
from source `a79ae15` passed 10/10 in Release before and after reinstall
on Pixel 9 / Android 17 (R8) and iPhone 11 / iOS 18.4.1 (probe `f18cbe8`).
The prior record was readable after process restart on both devices. After
reinstall the record was absent on Android and readable on the same iPhone
with the same app identity. On iPhone the record was readable after a lock/unlock
cycle and after the first unlock following reboot.

On Pixel 9 in Debug, probe `4b9e0d5` passed 8/8 instrumentation tests. The
teardown test held a real native read result until after `LynxView.destroy()`
returned. A fresh view received the control response. The destroyed view
reported no JS callback during the one-second observation window after the
control response.

On the iPhone 18 Pro simulator with iOS 27.0, probe `2d52180` passed all three
repetitions of the Debug teardown XCTest with the same archive. The test released
the native result after `clearForDestroy()` and the `LynxModule.destroy` signal.
A fresh view received the control response. The destroyed view reported no
callback during the one-second observation window after the control response.
Teardown on a physical iPhone, reads while iOS is locked, backup/restore, and the
minimum OS versions remain unverified.

The archive hashes above identify the historical artifacts. New candidates require their own source and artifact verification. npm publishing remains disabled; the source repository is public under MIT.

The source-binding gate targets the pinned Sparkling 2.1.0-rc.36 / Lynx 3.9.0
profile. For a new host, verify resolved versions in its separate candidate fixture.
