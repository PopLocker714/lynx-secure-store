import { isErrorCode, SecureStoreError } from './errors.js'

type Callback = (response: unknown) => void
interface NativeStore {
    getItem(key: string, callback: Callback): void
    setItem(key: string, valueJson: string, callback: Callback): void
    deleteItem(key: string, callback: Callback): void
}

declare const NativeModules: Record<string, unknown> | undefined

function isNativeStore(value: unknown): value is NativeStore {
    return (
        typeof value === 'object' &&
        value !== null &&
        'getItem' in value &&
        typeof value.getItem === 'function' &&
        'setItem' in value &&
        typeof value.setItem === 'function' &&
        'deleteItem' in value &&
        typeof value.deleteItem === 'function'
    )
}

export function getNativeStore(): NativeStore {
    const candidate =
        typeof NativeModules === 'undefined' || NativeModules === null
            ? undefined
            : NativeModules.LynxSecureStoreModule
    if (!isNativeStore(candidate)) throw new SecureStoreError('unavailable')
    return candidate
}

function parseResponse(raw: unknown): string | null {
    if (typeof raw !== 'string') throw new SecureStoreError('protocol_error')
    let response: unknown
    try {
        response = JSON.parse(raw)
    } catch {
        throw new SecureStoreError('protocol_error')
    }
    if (typeof response !== 'object' || response === null || !('status' in response)) {
        throw new SecureStoreError('protocol_error')
    }
    if (response.status === 'error' && 'code' in response && isErrorCode(response.code)) {
        throw new SecureStoreError(response.code)
    }
    if (
        response.status === 'ok' &&
        'value' in response &&
        (response.value === null || typeof response.value === 'string')
    ) {
        if (response.value === null) return null
        // Some Lynx runtimes truncate JSON strings at decoded NUL. Native responses
        // carry a percent-encoded value so JSON.parse only handles safe ASCII here.
        try {
            return decodeURIComponent(response.value)
        } catch {
            throw new SecureStoreError('protocol_error')
        }
    }
    throw new SecureStoreError('protocol_error')
}

export function callNative(invoke: (callback: Callback) => void): Promise<string | null> {
    return new Promise((resolve, reject) => {
        try {
            invoke((raw) => {
                try {
                    resolve(parseResponse(raw))
                } catch (error) {
                    reject(error)
                }
            })
        } catch {
            // Bridge exceptions may include arguments. Never expose raw errors or causes.
            reject(new SecureStoreError('storage_error'))
        }
    })
}
