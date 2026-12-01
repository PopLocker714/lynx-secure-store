import { afterEach, expect, test } from 'bun:test'
import { getItemAsync, setItemAsync } from '../src/index.js'

afterEach(() => {
    Reflect.deleteProperty(globalThis, 'NativeModules')
})

test('NUL and leading U+FEFF survive the native string boundary', async () => {
    let stored: unknown
    Reflect.set(globalThis, 'NativeModules', {
        LynxSecureStoreModule: {
            setItem(_key: string, wire: string, callback: (value: string) => void) {
                // Model NewStringUTF(value.c_str()), which truncated the original raw value.
                const received = wire.split('\0', 1).join('')
                const value: string = JSON.parse(received).framedValue
                // Foundation removes U+FEFF only at the beginning of a decoded string.
                expect(value.startsWith('!')).toBe(true)
                stored = value.slice(1)
                callback(JSON.stringify({ status: 'ok', value: null }))
            },
            getItem(_key: string, callback: (value: string) => void) {
                if (typeof stored !== 'string') throw new Error('missing test value')
                callback(JSON.stringify({ status: 'ok', value: encodeURIComponent(stored) }))
            },
            deleteItem() {},
        },
    })
    for (const value of ['\uFEFF', '\uFEFF\uFEFF\0Привет 🔐\n"\\suffix 100% + %00']) {
        await setItemAsync('token', value)
        expect(stored).toBe(value)
        expect(await getItemAsync('token')).toBe(value)
    }
})

test('an absent native module rejects instead of claiming successful storage', async () => {
    await expect(setItemAsync('token', 'synthetic')).rejects.toMatchObject({
        code: 'unavailable',
    })
})

test('invalid input is rejected before touching the bridge', async () => {
    await expect(setItemAsync('token', '\ud800')).rejects.toMatchObject({
        code: 'invalid_argument',
    })
    await expect(setItemAsync('token', `${'🔐'.repeat(4096)}x`)).rejects.toMatchObject({
        code: 'invalid_argument',
    })
})
