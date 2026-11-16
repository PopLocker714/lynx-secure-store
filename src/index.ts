import { SecureStoreError } from './errors.js'
import { callNative, getNativeStore } from './native.js'
import { validateKey, validateValue } from './validation.js'

export { SecureStoreError, type SecureStoreErrorCode } from './errors.js'
export { MAX_VALUE_BYTES } from './validation.js'

/** BTS only. null means absent; storage failures reject. */
export async function getItemAsync(key: string): Promise<string | null> {
    validateKey(key)
    const native = getNativeStore()
    return callNative((callback) => native.getItem(key, callback))
}

/** Resolves only after native storage acknowledges the write. */
export async function setItemAsync(key: string, value: string): Promise<void> {
    validateKey(key)
    validateValue(value)
    const native = getNativeStore()
    // Android's Lynx/JNI string bridge truncates raw NUL. JSON escapes control
    // characters before crossing the bridge; native code stores the decoded value.
    const result = await callNative((callback) =>
        native.setItem(key, JSON.stringify({ value }), callback)
    )
    if (result !== null) throw new SecureStoreError('protocol_error')
}

/** Idempotent removal of a single item. Does not revoke the server session. */
export async function deleteItemAsync(key: string): Promise<void> {
    validateKey(key)
    const native = getNativeStore()
    const result = await callNative((callback) => native.deleteItem(key, callback))
    if (result !== null) throw new SecureStoreError('protocol_error')
}
