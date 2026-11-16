package dev.lynxlab.securestore

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.system.StructStat
import java.io.File
import java.io.FileOutputStream
import java.nio.ByteBuffer
import java.nio.charset.CodingErrorAction
import java.security.KeyStore
import java.security.MessageDigest
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

internal class StoreFailure(
    val code: String,
) : Exception()

/** Called only by the process-wide serial worker in LynxSecureStoreModule. */
internal class SecureStore(
    private val context: Context,
) {
    companion object {
        const val MAX_VALUE_BYTES = 16 * 1024
        private const val PREFIX = "dev.lynxlab.securestore.v1."
        private const val NONCE_BYTES = 12
        private const val TAG_BITS = 128
        private const val OVERHEAD = 1 + NONCE_BYTES + TAG_BITS / 8
        private val VALID_KEY = Regex("[A-Za-z0-9._-]{1,256}")
    }

    private fun digest(key: String): String {
        if (!VALID_KEY.matches(key)) throw StoreFailure("invalid_argument")
        return MessageDigest
            .getInstance("SHA-256")
            .digest(key.toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it.toInt() and 0xff) }
    }

    private fun directory(): File = File(context.noBackupFilesDir, "lynx-lab-secure-store-v1")

    private fun stat(file: File): StructStat? =
        try {
            Os.stat(file.absolutePath)
        } catch (error: ErrnoException) {
            if (error.errno == OsConstants.ENOENT) null else throw error
        }

    private fun removeFile(file: File) {
        try {
            Os.remove(file.absolutePath)
        } catch (error: ErrnoException) {
            if (error.errno != OsConstants.ENOENT) throw error
        }
    }

    private fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

    private fun encryptionKey(
        id: String,
        mayCreate: Boolean,
    ): SecretKey {
        val store = keyStore()
        val alias = PREFIX + id
        val existing = store.getKey(alias, null)
        if (existing is SecretKey) return existing
        if (store.containsAlias(alias) || !mayCreate) throw StoreFailure("key_unavailable")
        return KeyGenerator
            .getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
            .apply {
                init(
                    KeyGenParameterSpec
                        .Builder(
                            alias,
                            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                        ).setKeySize(256)
                        .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                        .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                        .setRandomizedEncryptionRequired(true)
                        .build(),
                )
            }.generateKey()
    }

    private fun aad(key: String): ByteArray = (PREFIX + key).toByteArray(Charsets.UTF_8)

    fun get(key: String): String? {
        val id = digest(key)
        val file = File(directory(), id)
        val info = stat(file) ?: return null
        if (info.st_size !in OVERHEAD.toLong()..(MAX_VALUE_BYTES + OVERHEAD).toLong()) {
            throw StoreFailure("corrupt_data")
        }
        val record = file.readBytes()
        if (record.size < OVERHEAD || record[0] != 1.toByte()) throw StoreFailure("corrupt_data")
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.DECRYPT_MODE,
            encryptionKey(id, false),
            GCMParameterSpec(TAG_BITS, record.copyOfRange(1, 1 + NONCE_BYTES)),
        )
        cipher.updateAAD(aad(key))
        val plain = cipher.doFinal(record, 1 + NONCE_BYTES, record.size - 1 - NONCE_BYTES)
        try {
            return Charsets.UTF_8
                .newDecoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .decode(ByteBuffer.wrap(plain))
                .toString()
        } finally {
            plain.fill(0)
        }
    }

    fun set(
        key: String,
        value: String,
    ) {
        val id = digest(key)
        val encoded =
            Charsets.UTF_8
                .newEncoder()
                .onMalformedInput(CodingErrorAction.REPORT)
                .onUnmappableCharacter(CodingErrorAction.REPORT)
                .encode(java.nio.CharBuffer.wrap(value))
        if (encoded.remaining() > MAX_VALUE_BYTES) throw StoreFailure("invalid_argument")
        val plain = ByteArray(encoded.remaining()).also { encoded.get(it) }
        try {
            val dir = directory()
            if (!dir.isDirectory && !dir.mkdirs()) throw StoreFailure("storage_error")
            val file = File(dir, id)
            val cipher = Cipher.getInstance("AES/GCM/NoPadding")
            // Never replace a missing key while ciphertext still exists.
            cipher.init(Cipher.ENCRYPT_MODE, encryptionKey(id, stat(file) == null))
            if (cipher.iv.size != NONCE_BYTES) throw StoreFailure("storage_error")
            cipher.updateAAD(aad(key))
            val record = byteArrayOf(1) + cipher.iv + cipher.doFinal(plain)
            val temporary = File(dir, "$id.tmp")
            try {
                FileOutputStream(temporary).use { output ->
                    output.write(record)
                    output.fd.sync()
                }
                // Same-directory rename replaces the old ciphertext atomically and throws
                // on failure. The previous record survives failed writes before rename.
                Os.rename(temporary.absolutePath, file.absolutePath)
            } finally {
                removeFile(temporary)
            }
        } finally {
            plain.fill(0)
        }
    }

    fun delete(key: String) {
        val id = digest(key)
        val dir = directory()
        for (file in listOf(File(dir, id), File(dir, "$id.tmp"))) {
            removeFile(file)
        }
        // Explicit deletion also lets the caller recover from an invalidated key.
        keyStore().deleteEntry(PREFIX + id)
    }
}
