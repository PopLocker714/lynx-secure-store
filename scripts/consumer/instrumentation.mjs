export const testClass = 'com.probe.e2e.SecureStoreDeviceTest'
export const runner = 'com.probe.e2e.test/androidx.test.runner.AndroidJUnitRunner'
export const expectedTests = [
    'encryptedOutsideBackupWithFreshNonceAndNonExportableKey',
    'unicodeAndNulSurviveNativeJsonAndStorage',
    'authenticationFailurePreservesOtherRecordsAndCiphertext',
    'missingKeystoreKeyFailsWithoutReplacingCiphertext',
    'failedOverwritePreservesAcknowledgedValue',
    'malformedRecordAndNativeInputAreRejected',
    'moduleInstancesShareWriteOrdering',
]

export function parseInstrumentation(output) {
    const fail = (message) => {
        throw new Error(`Instrumentation: ${message}`)
    }
    if (
        /INSTRUMENTATION_FAILED|ABORTED|FAILURES!!!|(?:STATUS|RESULT): (?:stack|Error|error|shortMsg|failure)=/.test(
            output
        )
    )
        fail('runner reported a failure')
    const lines = output.trim().split(/\r?\n/)
    if (
        lines.at(-1) !== 'INSTRUMENTATION_CODE: -1' ||
        lines.filter((line) => line.startsWith('INSTRUMENTATION_CODE:')).length !== 1 ||
        lines.filter((line) => line === 'OK (7 tests)').length !== 1
    )
        fail('missing unique final OK/code')
    const passed = []
    let started
    let fields = {}
    for (const line of lines) {
        const field = /^INSTRUMENTATION_STATUS: (class|test|current|numtests)=(.*)$/.exec(line)
        if (field) {
            if (Object.hasOwn(fields, field[1])) fail('duplicate status field')
            fields[field[1]] = field[2]
        }
        const status = /^INSTRUMENTATION_STATUS_CODE: (.*)$/.exec(line)
        if (!status) continue
        if (
            fields.class !== testClass ||
            fields.numtests !== '7' ||
            fields.current !== String(passed.length + 1) ||
            !expectedTests.includes(fields.test)
        )
            fail('unexpected test identity/count/order')
        if (status[1] === '1') {
            if (started || passed.includes(fields.test)) fail('duplicate test start')
            started = fields.test
        } else if (status[1] === '0') {
            if (started !== fields.test) fail('pass without matching start')
            passed.push(fields.test)
            started = undefined
        } else fail(`non-pass status ${status[1]}`)
        fields = {}
    }
    if (started || Object.keys(fields).length || passed.length !== expectedTests.length)
        fail('incomplete test run')
    return passed
}
