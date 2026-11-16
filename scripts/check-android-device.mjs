import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, statfsSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

import { assertBindingFilesUnchanged, verifyNativeBindings } from './consumer/bindings.mjs'
import {
    expectedTests,
    parseInstrumentation,
    runner,
    testClass,
} from './consumer/instrumentation.mjs'
import { hashFile, verifyConsumerPackage } from './consumer-package.mjs'

const host = process.env.CONSUMER_ROOT
const serial = process.env.ANDROID_SERIAL
const tarball = process.env.CONSUMER_TARBALL
const sdk = process.env.ANDROID_HOME
if (!host || !serial || !tarball || !sdk) {
    throw new Error(
        'Set CONSUMER_ROOT, CONSUMER_TARBALL, ANDROID_HOME and ANDROID_SERIAL after reserving the device; see CONTRIBUTING.md.'
    )
}
const adb = join(sdk, 'platform-tools/adb')
const device = (...args) => execFileSync(adb, ['-s', serial, ...args], { encoding: 'utf8' }).trim()
if (device('get-serialno') !== serial || device('get-state') !== 'device')
    throw new Error('Requested Android serial is not an available device')
if (!device('shell', 'getprop', 'ro.product.cpu.abilist').split(',').includes('arm64-v8a'))
    throw new Error('This Sparkling fixture adapter supports arm64-v8a devices only')
const test = join(host, 'android/app/src/androidTest/java/com/probe/e2e/SecureStoreDeviceTest.kt')
const fixtureTests = [...readFileSync(test, 'utf8').matchAll(/@Test\s+fun\s+(\w+)\s*\(/g)]
    .map((match) => match[1])
    .sort()
if (JSON.stringify(fixtureTests) !== JSON.stringify([...expectedTests].sort()))
    throw new Error('Expected the pinned seven-case SecureStoreDeviceTest fixture')
const sha256 = verifyConsumerPackage(host, tarball)
const disk = statfsSync(host)
if (disk.bavail * disk.bsize < 25 * 1024 ** 3)
    throw new Error('Native instrumentation build requires at least 25 GiB free')
mkdirSync('artifacts', { recursive: true })
const evidence = {
    mode: 'direct-android-junit',
    status: 'started',
    sha256,
    serial,
    startedAt: new Date().toISOString(),
}
const save = () =>
    writeFileSync('artifacts/android-device.json', `${JSON.stringify(evidence, null, 4)}\n`)
save()
try {
    const bindings = verifyNativeBindings(host, tarball, ['android'])
    execFileSync(
        './android/gradlew',
        [
            '-p',
            'android',
            ':app:assembleDebug',
            ':app:assembleDebugAndroidTest',
            '--no-daemon',
            '--max-workers=4',
        ],
        { cwd: host, stdio: 'inherit' }
    )
    assertBindingFilesUnchanged(bindings)
    verifyConsumerPackage(host, tarball)
    function apk(relative, applicationId, abi) {
        const metadataPath = join(host, relative, 'output-metadata.json')
        const metadata = JSON.parse(readFileSync(metadataPath, 'utf8'))
        const elements = metadata.elements.filter((element) =>
            abi
                ? element.filters.length === 1 &&
                  element.filters[0].filterType === 'ABI' &&
                  element.filters[0].value === abi
                : element.filters.length === 0
        )
        if (
            metadata.applicationId !== applicationId ||
            elements.length !== 1 ||
            basename(elements[0].outputFile) !== elements[0].outputFile
        )
            throw new Error(`Unexpected APK output metadata: ${metadataPath}`)
        const path = resolve(dirname(metadataPath), elements[0].outputFile)
        return { path, sha256: hashFile(path), metadataSha256: hashFile(metadataPath) }
    }
    const app = apk('android/app/build/outputs/apk/debug', 'com.probe.e2e', 'arm64-v8a')
    const tests = apk('android/app/build/outputs/apk/androidTest/debug', 'com.probe.e2e.test')
    for (const artifact of [app, tests]) {
        const result = device('install', '-r', '-t', artifact.path)
        if (!/^Success$/m.test(result)) throw new Error(`APK installation failed: ${result}`)
    }
    const mapping = `instrumentation:${runner} (target=com.probe.e2e)`
    if (!device('shell', 'pm', 'list', 'instrumentation').split(/\r?\n/).includes(mapping))
        throw new Error('Installed instrumentation runner/target mapping differs')
    const args = [
        '-s',
        serial,
        'shell',
        'am',
        'instrument',
        '-w',
        '-r',
        '-e',
        'class',
        testClass,
        runner,
    ]
    const rawPath = resolve('artifacts', `android-instrumentation-${Date.now()}.txt`)
    const runStartedAt = new Date().toISOString()
    const result = spawnSync(adb, args, {
        encoding: 'utf8',
        timeout: 120_000,
        maxBuffer: 16 * 1024 ** 2,
    })
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
    writeFileSync(rawPath, output)
    Object.assign(evidence, {
        bindings,
        app,
        tests,
        command: [adb, ...args],
        runnerMapping: mapping,
        rawPath,
        rawSha256: hashFile(rawPath),
        runStartedAt,
        finishedAt: new Date().toISOString(),
    })
    if (result.error || result.status !== 0)
        throw new Error(`Instrumentation process failed: ${result.error?.message ?? result.status}`)
    evidence.passedCases = parseInstrumentation(output)
    assertBindingFilesUnchanged(bindings)
    verifyConsumerPackage(host, tarball)
    evidence.status = 'passed'
    save()
} catch (error) {
    evidence.status = 'failed'
    evidence.error = String(error)
    save()
    throw error
}
console.log(
    'Seven direct native storage tests passed. JS/native, iOS and lifecycle QA remain separate.'
)
