import { afterEach, expect, test } from 'bun:test'
import {
    deleteItemAsync,
    getItemAsync,
    MAX_VALUE_BYTES,
    SecureStoreError,
    type SecureStoreErrorCode,
    setItemAsync,
} from '../src/index.js'

type Callback = (response: unknown) => void
type Store = {
    getItem(key: string, callback: Callback): void
    setItem(key: string, wire: string, callback: Callback): void
    deleteItem(key: string, callback: Callback): void
}
const ok = (value: string | null) => JSON.stringify({ status: 'ok', value })
function install(overrides: Partial<Store> = {}) {
    const store: Store = {
        getItem: (_key, callback) => callback(ok(null)),
        setItem: (_key, _wire, callback) => callback(ok(null)),
        deleteItem: (_key, callback) => callback(ok(null)),
        ...overrides,
    }
    Reflect.set(globalThis, 'NativeModules', { LynxSecureStoreModule: store })
    return store
}
afterEach(() => Reflect.deleteProperty(globalThis, 'NativeModules'))

const invalidReplies: readonly (readonly [string, unknown])[] = [
    ['undefined', undefined],
    ['null', null],
    ['object', { status: 'ok', value: null }],
    ['number', 42],
    ['invalid JSON', '{'],
    ['JSON null', 'null'],
    ['array', '[]'],
    ['missing status', '{}'],
    ['unknown status', '{"status":"success","value":null}'],
    ['missing value', '{"status":"ok"}'],
    ['boolean value', '{"status":"ok","value":false}'],
    ['missing error code', '{"status":"error"}'],
    ['unknown error code', '{"status":"error","code":"secret"}'],
    ['prototype code', '{"status":"error","code":"toString"}'],
    ['constructor code', '{"status":"error","code":"constructor"}'],
    ['wrong code type', '{"status":"error","code":1}'],
    ['truncated percent', ok('%')],
    ['invalid hex', ok('%GG')],
    ['malformed UTF-8', ok('%C0%AF')],
    ['encoded lone surrogate', ok('%ED%A0%80')],
]
for (const [label, response] of invalidReplies) {
    test(`malformed callback rejects protocol_error: ${label}`, async () => {
        install({ getItem: (_key, callback) => callback(response) })
        await expect(getItemAsync('token')).rejects.toMatchObject({ code: 'protocol_error' })
    })
}

const errorCodes: SecureStoreErrorCode[] = [
    'invalid_argument',
    'unavailable',
    'locked',
    'key_unavailable',
    'corrupt_data',
    'storage_error',
    'protocol_error',
]
for (const code of errorCodes) {
    test(`native ${code} is distinct from absence and sanitized`, async () => {
        install({
            getItem: (_key, callback) =>
                callback(
                    JSON.stringify({
                        status: 'error',
                        code,
                        message: 'SENSITIVE_TOKEN',
                        cause: 'SENSITIVE_TOKEN',
                    })
                ),
        })
        try {
            await getItemAsync('token')
            throw new Error('Expected rejection')
        } catch (error) {
            expect(error).toBeInstanceOf(SecureStoreError)
            if (!(error instanceof SecureStoreError)) throw error
            expect(error.code).toBe(code)
            expect(error.message).not.toContain('SENSITIVE_TOKEN')
            expect('cause' in error).toBe(false)
        }
    })
}

test('absence, empty string and percent-encoded content are different values', async () => {
    for (const value of [null, '', '  ', '100% + %00\0Привет 🔐']) {
        install({
            getItem: (_key, callback) =>
                callback(ok(value === null ? null : encodeURIComponent(value))),
        })
        expect(await getItemAsync('token')).toBe(value)
    }
})

test('mutations reject non-null acknowledgements', async () => {
    install({
        setItem: (_key, _wire, callback) => callback(ok('')),
        deleteItem: (_key, callback) => callback(ok('unexpected')),
    })
    await expect(setItemAsync('token', 'value')).rejects.toMatchObject({ code: 'protocol_error' })
    await expect(deleteItemAsync('token')).rejects.toMatchObject({ code: 'protocol_error' })
})

test('delete forwards exactly one key and accepts an absent item acknowledgement', async () => {
    const keys: string[] = []
    install({
        deleteItem: (key, callback) => {
            keys.push(key)
            callback(ok(null))
        },
    })
    expect(await deleteItemAsync('token')).toBeUndefined()
    expect(await deleteItemAsync('token')).toBeUndefined()
    expect(keys).toEqual(['token', 'token'])
})

test('mutation promise remains pending until the native acknowledgement', async () => {
    let complete: Callback | undefined
    install({
        setItem: (_key, _wire, callback) => {
            complete = callback
        },
    })
    let resolved = false
    const operation = setItemAsync('token', 'value').then(() => {
        resolved = true
    })
    await Promise.resolve()
    expect(resolved).toBe(false)
    if (!complete) throw new Error('Native callback was not registered')
    complete(ok(null))
    await operation
    expect(resolved).toBe(true)
})

test('the first callback determines the result even if native calls again or throws', async () => {
    install({
        getItem: (_key, callback) => {
            callback(ok('first'))
            callback('{')
            callback(ok('last'))
            throw new Error('SENSITIVE_TOKEN')
        },
    })
    expect(await getItemAsync('token')).toBe('first')
    install({
        getItem: (_key, callback) => {
            callback('{')
            callback(ok('late success'))
        },
    })
    await expect(getItemAsync('token')).rejects.toMatchObject({ code: 'protocol_error' })
})

test('synchronous bridge exceptions do not expose values or causes', async () => {
    install({
        getItem: () => {
            throw new Error('SENSITIVE_TOKEN', { cause: 'SENSITIVE_TOKEN' })
        },
    })
    try {
        await getItemAsync('token')
        throw new Error('Expected rejection')
    } catch (error) {
        expect(error).toBeInstanceOf(SecureStoreError)
        if (!(error instanceof SecureStoreError)) throw error
        expect(error.code).toBe('storage_error')
        expect(error.message).not.toContain('SENSITIVE_TOKEN')
        expect('cause' in error).toBe(false)
    }
})

test('partial native registrations reject unavailable', async () => {
    for (const module of [
        null,
        {},
        { getItem() {} },
        { getItem() {}, setItem() {}, deleteItem: 1 },
    ]) {
        Reflect.set(globalThis, 'NativeModules', { LynxSecureStoreModule: module })
        await expect(getItemAsync('token')).rejects.toMatchObject({ code: 'unavailable' })
    }
})

test('key validation covers exact bounds and prevents native access for every operation', async () => {
    let calls = 0
    install({
        getItem: (_key, callback) => {
            calls++
            callback(ok(null))
        },
    })
    for (const key of ['a', 'A0._-', 'a'.repeat(256)]) await getItemAsync(key)
    expect(calls).toBe(3)
    for (const key of ['', 'a'.repeat(257), 'has space', 'ключ', 'a/b', 'a\0b', null, 1]) {
        await expect(getItemAsync(key as never)).rejects.toMatchObject({ code: 'invalid_argument' })
        await expect(setItemAsync(key as never, 'value')).rejects.toMatchObject({
            code: 'invalid_argument',
        })
        await expect(deleteItemAsync(key as never)).rejects.toMatchObject({
            code: 'invalid_argument',
        })
    }
    expect(calls).toBe(3)
})

test('value validation measures UTF-8 before transport encoding and preserves empty/NUL', async () => {
    const stored: unknown[] = []
    install({
        setItem: (_key, wire, callback) => {
            stored.push(JSON.parse(wire).framedValue.slice(1))
            callback(ok(null))
        },
    })
    const valid = [
        '',
        '\0',
        'x'.repeat(MAX_VALUE_BYTES),
        'é'.repeat(MAX_VALUE_BYTES / 2),
        '🔐'.repeat(MAX_VALUE_BYTES / 4),
    ]
    for (const value of valid) await setItemAsync('token', value)
    expect(stored).toEqual(valid)
    for (const value of [
        'x'.repeat(MAX_VALUE_BYTES + 1),
        `${'é'.repeat(MAX_VALUE_BYTES / 2)}x`,
        '\ud800',
        '\udc00',
        '\ud800x',
        null,
        123,
    ]) {
        await expect(setItemAsync('token', value as never)).rejects.toMatchObject({
            code: 'invalid_argument',
        })
    }
    expect(stored).toEqual(valid)
})
