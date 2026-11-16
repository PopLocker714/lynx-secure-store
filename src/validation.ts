import { SecureStoreError } from './errors.js'

/** Maximum UTF-8 value size before the internal bridge encoding. */
export const MAX_VALUE_BYTES = 16 * 1024

export function validateKey(key: unknown): asserts key is string {
    if (typeof key !== 'string' || !/^[A-Za-z0-9._-]{1,256}$/.test(key)) {
        throw new SecureStoreError('invalid_argument')
    }
}

export function validateValue(value: unknown): asserts value is string {
    if (typeof value !== 'string') throw new SecureStoreError('invalid_argument')
    // Lynx does not guarantee TextEncoder. Count UTF-8 bytes without a polyfill,
    // rejecting lone surrogates instead of silently changing a stored secret.
    let bytes = 0
    for (let i = 0; i < value.length; i++) {
        const unit = value.charCodeAt(i)
        if (unit >= 0xd800 && unit <= 0xdbff) {
            const next = value.charCodeAt(++i)
            if (!(next >= 0xdc00 && next <= 0xdfff)) {
                throw new SecureStoreError('invalid_argument')
            }
            bytes += 4
        } else if (unit >= 0xdc00 && unit <= 0xdfff) {
            throw new SecureStoreError('invalid_argument')
        } else {
            bytes += unit < 0x80 ? 1 : unit < 0x800 ? 2 : 3
        }
        if (bytes > MAX_VALUE_BYTES) throw new SecureStoreError('invalid_argument')
    }
}
