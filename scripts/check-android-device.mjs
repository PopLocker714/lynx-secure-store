import { execFileSync } from 'node:child_process'
import {
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    statfsSync,
    statSync,
    writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { assertBindingFilesUnchanged, verifyNativeBindings } from './consumer/bindings.mjs'
import { verifyConsumerPackage } from './consumer-package.mjs'

const host = process.env.CONSUMER_ROOT
const serial = process.env.ANDROID_SERIAL
const tarball = process.env.CONSUMER_TARBALL
if (!host || !serial || !tarball) {
    throw new Error(
        'Set CONSUMER_ROOT, CONSUMER_TARBALL and ANDROID_SERIAL after reserving the device; see CONTRIBUTING.md. No device is selected automatically.'
    )
}
const test = join(host, 'android/app/src/androidTest/java/com/probe/e2e/SecureStoreDeviceTest.kt')
if (!existsSync(test) || !readFileSync(test, 'utf8').includes('class SecureStoreDeviceTest')) {
    throw new Error(
        'Expected the existing SecureStoreDeviceTest fixture; this command does not create or edit the consumer'
    )
}
const sha256 = verifyConsumerPackage(host, tarball)
const disk = statfsSync(host)
if (disk.bavail * disk.bsize < 25 * 1024 ** 3)
    throw new Error('Native instrumentation build requires at least 25 GiB free')
const started = Date.now()
const bindings = verifyNativeBindings(host, tarball, ['android'])
execFileSync(
    './android/gradlew',
    [
        '-p',
        'android',
        ':app:connectedDebugAndroidTest',
        '-Pandroid.testInstrumentationRunnerArguments.class=com.probe.e2e.SecureStoreDeviceTest',
        '--no-daemon',
    ],
    { cwd: host, stdio: 'inherit' }
)
const results = join(host, 'android/app/build/outputs/androidTest-results/connected')
let passed = 0
for (const file of readdirSync(results, { recursive: true })) {
    if (!file.endsWith('.xml')) continue
    const path = join(results, file)
    if (statSync(path).mtimeMs < started) continue
    const xml = readFileSync(path, 'utf8')
    if (/<(?:failure|error|skipped)\b/.test(xml))
        throw new Error(`Instrumentation did not fully pass: ${path}`)
    passed += [
        ...xml.matchAll(
            /<testcase\b[^>]*classname="com\.probe\.e2e\.SecureStoreDeviceTest"[^>]*>/g
        ),
    ].length
}
if (passed !== 7)
    throw new Error(`Expected seven fresh SecureStoreDeviceTest results; found ${passed}`)
assertBindingFilesUnchanged(bindings)
verifyConsumerPackage(host, tarball)
mkdirSync('artifacts', { recursive: true })
writeFileSync(
    'artifacts/android-device.json',
    `${JSON.stringify({ sha256, bindings, serial, passed, results, date: new Date().toISOString() }, null, 4)}\n`
)
console.log(
    'Seven native storage tests passed. JS/native, iOS, recovery and lifecycle scenarios remain separate.'
)
