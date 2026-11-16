const messages = {
    invalid_argument: 'Expected a valid key and a well-formed string of at most 16 KiB.',
    unavailable:
        'Secure storage is unavailable. Check native linking and call from the background thread.',
    locked: 'Secure storage is currently locked. Retry after unlocking the device.',
    key_unavailable: 'The encryption key is unavailable. No stored data was removed.',
    corrupt_data: 'The stored record could not be authenticated or decoded. No data was removed.',
    storage_error: 'The native storage operation failed.',
    protocol_error: 'The native module returned an invalid response.',
} as const

/** Stable error categories; absence is represented by null, never by an error code. */
export type SecureStoreErrorCode = keyof typeof messages

/** Sanitized storage failure. Never contains a key, value, native message or cause. */
export class SecureStoreError extends Error {
    constructor(public readonly code: SecureStoreErrorCode) {
        super(`@lynx-lab/secure-store: ${messages[code]}`)
        this.name = 'SecureStoreError'
    }
}

export function isErrorCode(value: unknown): value is SecureStoreErrorCode {
    return (
        typeof value === 'string' &&
        // biome-ignore lint/suspicious/noPrototypeBuiltins: Object.hasOwn is unavailable on the supported iOS 12 JSC.
        Object.prototype.hasOwnProperty.call(messages, value)
    )
}
