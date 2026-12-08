[English](./CONTRIBUTING.md) · [Русский](./CONTRIBUTING.ru.md)

# Contributing

Package standard v1 is copied from Lynx Lab `b7afc39`. Keep the existing small API →
validated callback bridge → Kotlin/ObjC layout and public exports. Native storage policy
must not change as a side effect of formatting or type checks.

## Local checks

Use Bun 1.4.0, TypeScript 5.9.3 and Biome 2.5.9, pinned in package.json/bun.lock.
Native formatters: ktlint 1.7.1 and clang-format 21.1.8. Own code uses four spaces and
100 columns; YAML uses two spaces. Existing Bun tests are retained.

```sh
bun install --frozen-lockfile
bun run check
bun audit
bun dedupe --check
bun pm licenses
```

`check` runs lint with errors-on-warnings, separate runtime/test typechecks, Bun tests,
JS/declaration build and a real Bun package inspection. `check:package` checks native
source, all exports, autolink and package metadata, EN/RU docs/links, packaged API smoke
and TypeScript README examples. Archives are hash-named; receipts use
`artifacts/package-evidence.json`. Run it twice when changing packaging. Build uses
noEmitOnError; runtime stays ES2022/types:[] and skipLibCheck remains false.
`bun run format` / `bun run format:native` are write commands, never CI checks.

## Test-only type-resolution deviation

@types/bun 1.4.0 matches Bun 1.4.0. Its bun-types 1.4.0 dependency imports undici-types
in bun.d.ts, fetch.d.ts and globals.d.ts, but package.json declares only @types/node: `*`.
Under Bun's isolated GlobalStore, TypeScript resolves the physical package path and
cannot find that undeclared sibling. Explicit dev @types/node 26.6.6 / undici-types 8.9.0
and a test-only paths mapping resolve those existing declarations without skipping them.
Runtime/declarations gain no Bun/Node globals. This is a local workaround, not a shared
package standard. Owner: Lynx Lab; observed 2026-11-16; review by 2026-12-16 or when
bun-types fixes its dependency metadata. Do not change global linker settings.

## Native checks

Check actual free space before installs/builds: at least 15 GiB before dependencies,
25 GiB before native builds, keeping 10 GiB after expected peak. Serialize large jobs
and coordinate ownership of shared devices. Do not update host/SDK to silence warnings.

```sh
python3 -m venv .tools/clang-format
.tools/clang-format/bin/pip install clang-format==21.1.8
# JAVA_HOME points to JDK 17; ANDROID_HOME has platform 35.
bun run check:android
LYNX_MODULE_HEADER=/actual/locked/LynxModule.h bun run check:ios
```

ktlint downloads locally and verifies SHA256. KTLINT_JAR / CLANG_FORMAT may point to
already installed exact versions. Android uses Gradle wrapper 8.9, AGP 8.7.0 and KGP
2.0.21; standalone strict checks select language 1.9 for kapt and fail own Kotlin/Lint
warnings without changing host defaults. iOS compiles arm64 with -Wall -Wextra -Werror
and Clang static analysis against a real Lynx header. This is not a linked consumer build.
CI and local checks pin Xcode 27.2. GitHub provides the xcode-27 runner image;
record the host macOS and SDK versions separately from the compiler version.

Native tooling exceptions (owner Lynx Lab, observed 2026-11-16, review by 2026-12-16
or profile change):

- GradleDependency on the single androidx.annotation:annotation:1.9.1 declaration suggests 1.11.0. A local suppression preserves the existing host profile; an upgrade requires consumer QA.
- AGP 8.7.0 reports SDK XML v4 while its parser supports up to v3. This SDK metadata warning remains visible; no SDK replacement is included.
- Lynx annotation processors wrapped by kapt report supported source RELEASE_8 below Java source 11. This third-party processor diagnostic remains visible; own Kotlin/Lint diagnostics still fail checks.

## Consumer builds and device tests

The supported adapter is the `probe-e2e-android-verification` Sparkling fixture at
source commit `59dc5e9`: Sparkling 2.1.0-rc.36, Lynx/plugin 3.9.0, Android app `:app`,
and iOS `SparklingGo.xcworkspace` with SparklingGoInHouse/Debug and SparklingGo/Release.
Other layouts/schemes are unsupported; extend the adapter with regression tests before
using one. Deployment 15.6 is a host build override, not evidence for minimum iOS 12.

Prepare your own fixture checkout at that commit; never modify a shared QA checkout.
After the disk checks above, install the exact generated tarball with
`bun add /absolute/archive.tgz`. Keep the fixture's Gemfile.lock and run
`bundle exec pod install` from `ios`. Re-run pod install after every tarball replacement:
a matching node_modules alone does not update cached Pod source paths.

The pinned fixture already contains SecureStoreDeviceTest.kt under
`android/app/src/androidTest/java/com/probe/e2e`, AndroidJUnitRunner and AndroidX test
dependencies. Preserve app `kotlin.kapt`, `kapt(libs.lynx.processor)` (3.9.0), settings
`org.lynxsdk.library-settings` and app `org.lynxsdk.library-build`; Sparkling's separate
navigation autolink does not replace Lynx library registration. After installation,
generate both registry compiler inputs from the fixture root:

```sh
./android/gradlew -p android :app:generateDebugLynxLibraryRegistry \
    :app:generateReleaseLynxLibraryRegistry --no-daemon
```

Use JDK 17 and the fixture's existing Android SDK. Do not transplant only the test file
into a stock Sparkling template without the kapt, plugin and runner configuration above.
The iOS Podfile uses cocoapods-lynx-library 3.9.0 and multiple Pod projects; pod install
generates the registry source and links its target into both app targets.

```sh
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz bun run check:consumer:bindings
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz bun run check:consumer
```

The first command records binding-only evidence. It verifies every installed archive
byte, then reads actual Gradle Kotlin compiler sources, app runtime project dependencies
and Java compiler registry inputs for Debug/Release. It also checks Podfile.lock against
Manifest.lock, actual PBX source/header phases, scheme target UUIDs, linked Pods targets
and inherited linker configurations. Canonical native roots must match the installed
archive; compiled registries must register the package. Stale Pod paths, source sets and
registries fail before native compilation. Missing registry inputs require the explicit
preparation commands above; the gate does not repair the fixture silently.

The second command builds host JS, Android Debug/Release plus R8, and unsigned iOS
Debug/Release after those checks. It rechecks source hashes after the build. Outputs stay
in fixture Android build and ios/build-secure-store-consumer; receipts are
artifacts/consumer-bindings.json (binding-only) and artifacts/consumer-build.json
(compile-only), including exact paths and SHA256 of native/build inputs. Set
IOS_DEPLOYMENT_TARGET only for an explicitly locked host profile. Device QA is separate.

The existing probe contains com.probe.e2e.SecureStoreDeviceTest with seven tests for
Keystore/non-backup ciphertext/fresh nonce, Unicode/NUL, corruption, missing key,
failed overwrite, malformed native input and ordering across module instances.
After reserving the Android device, this command runs it without editing probe files:

```sh
CONSUMER_ROOT=/fixture CONSUMER_TARBALL=/archive.tgz ANDROID_SERIAL=<owned-device> \
    bun run check:android:device
```

The default runner is explicit direct AndroidJUnitRunner for this arm64-v8a Sparkling
profile. It verifies the named serial, source bindings and the seven-case fixture,
builds `:app:assembleDebug :app:assembleDebugAndroidTest`, selects the app/test APKs
from output-metadata.json and installs both with `adb -s SERIAL install -r -t APK`.
This replaces the app while retaining its data; it never uninstalls or clears data.
It verifies the installed runner targets com.probe.e2e, then executes:

```sh
adb -s SERIAL shell am instrument -w -r -e class com.probe.e2e.SecureStoreDeviceTest \
    com.probe.e2e.test/androidx.test.runner.AndroidJUnitRunner
```

The gate captures fresh raw output and requires all seven unique expected test names,
each with start/pass status, `OK (7 tests)` and final instrumentation code -1. Skips,
failures, incomplete output and nonzero process exit fail. The receipt
artifacts/android-device.json records mode `direct-android-junit`, archive/APK/source
hashes, command, timestamps, raw path/hash and passed cases; failures are recorded too.
The runner has a two-minute timeout. This is Debug native-storage coverage; it does not
establish Release R8, JS/native, iOS, recovery or lifecycle coverage.

On the checked AGP 7.4.2 / Pixel 9 Android 17 profile, connectedDebugAndroidTest's UTP
path aborted before tests with IllegalAccessError between GeneratedMessageV3 and
CodedInputStream.shouldDiscardUnknownFields across class loaders. Direct instrumentation
ran the same seven tests successfully without upgrading host tooling. There is no silent
fallback. The original `:app:connectedDebugAndroidTest` remains an optional manual
UTP diagnostic, not a required passing gate on this profile; preserve its failure log.
Instrumentation uses synthetic test keys and replaces the installed Debug app, so reserve
the device before running. Remaining scenarios are in [compatibility](./docs/compatibility.md).

## Documentation and publication

Update English/Russian pairs together; linked documents ship in the tarball. Save
public declaration comparisons and exact artifact hashes. Use local archives to inspect
unpublished changes.

Run `bun run release:prepare` from a clean commit with the candidate version and
changelog. It writes the inspected `package.tgz` and its commit and SHA-256 manifest
under `artifacts/release-candidate/<sha256>/`. In the manual GitHub **Release** workflow,
`prepare` runs the same command after CI succeeds on `main`. `publish` verifies the
prepare run, the exact archive SHA-256, and the checked-in QA receipt before using npm
Trusted Publishing from the `npm-release` environment.
