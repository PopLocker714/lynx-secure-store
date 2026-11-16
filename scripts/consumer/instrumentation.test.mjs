import { expect, test } from 'bun:test'

import { expectedTests, parseInstrumentation, testClass } from './instrumentation.mjs'

const blocks = expectedTests.flatMap((name, index) =>
    [1, 0].map(
        (status) =>
            `INSTRUMENTATION_STATUS: class=${testClass}\n` +
            `INSTRUMENTATION_STATUS: current=${index + 1}\n` +
            'INSTRUMENTATION_STATUS: numtests=7\n' +
            `INSTRUMENTATION_STATUS: test=${name}\n` +
            `INSTRUMENTATION_STATUS_CODE: ${status}\n`
    )
)
const ending = 'INSTRUMENTATION_RESULT: stream=\n\nOK (7 tests)\n\nINSTRUMENTATION_CODE: -1\n'
const valid = blocks.join('') + ending

test('accepts exactly seven unique cases with paired start/pass and final runner success', () => {
    expect(parseInstrumentation(valid)).toEqual(expectedTests)
    expect(parseInstrumentation(valid.replaceAll('\n', '\r\n'))).toEqual(expectedTests)
})

for (const [name, output] of [
    [
        'failed case',
        valid.replace('INSTRUMENTATION_STATUS_CODE: 0', 'INSTRUMENTATION_STATUS_CODE: -2'),
    ],
    [
        'skipped case',
        valid.replace('INSTRUMENTATION_STATUS_CODE: 0', 'INSTRUMENTATION_STATUS_CODE: -3'),
    ],
    ['wrong class', valid.replace(testClass, 'com.other.Test')],
    ['unknown case', valid.replace(expectedTests[0], 'unknownCase')],
    ['wrong count', valid.replace('numtests=7', 'numtests=8')],
    ['duplicate case', valid.replaceAll(expectedTests[1], expectedTests[0])],
    ['pass without start', blocks.slice(1).join('') + ending],
    ['unfinished case', blocks.slice(0, -1).join('') + ending],
    ['incomplete run', blocks.slice(0, -2).join('') + ending],
    ['missing final OK', valid.replace('OK (7 tests)', '')],
    ['wrong final code', valid.replace('INSTRUMENTATION_CODE: -1', 'INSTRUMENTATION_CODE: 0')],
    ['duplicate final code', `${valid}INSTRUMENTATION_CODE: -1\n`],
    ['abort even after successful cases', valid.replace(ending, `ABORTED\n${ending}`)],
    ['runner stack', valid.replace(ending, `INSTRUMENTATION_STATUS: stack=crashed\n${ending}`)],
    [
        'runner short message',
        valid.replace(ending, `INSTRUMENTATION_RESULT: shortMsg=crashed\n${ending}`),
    ],
    [
        'duplicate status field',
        valid.replace('numtests=7', 'numtests=7\nINSTRUMENTATION_STATUS: numtests=7'),
    ],
]) {
    test(`rejects ${name}`, () =>
        expect(() => parseInstrumentation(output)).toThrow('Instrumentation:'))
}
