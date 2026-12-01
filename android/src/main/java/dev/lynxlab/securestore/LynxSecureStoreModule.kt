package dev.lynxlab.securestore

import android.content.Context
import android.net.Uri
import android.security.keystore.KeyPermanentlyInvalidatedException
import android.security.keystore.UserNotAuthenticatedException
import com.lynx.jsbridge.LynxMethod
import com.lynx.jsbridge.LynxModule
import com.lynx.jsbridge.LynxNativeModule
import com.lynx.react.bridge.Callback
import org.json.JSONException
import org.json.JSONObject
import java.nio.charset.CharacterCodingException
import java.security.UnrecoverableKeyException
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import javax.crypto.AEADBadTagException

@LynxNativeModule(name = "LynxSecureStoreModule")
class LynxSecureStoreModule(
    context: Context,
) : LynxModule(context) {
    private val store = SecureStore(context.applicationContext)

    companion object {
        // Shared across Lynx views: writes and deletes cannot overtake one another.
        // Idle threads expire. Queued operations retain the module/store and callback
        // until completion; the store itself keeps only applicationContext.
        private val worker =
            ThreadPoolExecutor(
                1,
                1,
                30L,
                TimeUnit.SECONDS,
                LinkedBlockingQueue<Runnable>(),
            ).apply { allowCoreThreadTimeOut(true) }
    }

    @LynxMethod
    fun getItem(
        key: String,
        callback: Callback,
    ) = submit(callback) { store.get(key) }

    @LynxMethod
    fun setItem(
        key: String,
        valueJson: String,
        callback: Callback,
    ) = submit(callback) {
        val value =
            try {
                val payload = JSONObject(valueJson)
                if (payload.has("framedValue")) {
                    val framed = payload.opt("framedValue") as? String
                    if (framed == null || !framed.startsWith("!")) {
                        throw StoreFailure("invalid_argument")
                    }
                    framed.substring(1)
                } else {
                    payload.opt("value") as? String ?: throw StoreFailure("invalid_argument")
                }
            } catch (_: JSONException) {
                throw StoreFailure("invalid_argument")
            }
        store.set(key, value)
        null
    }

    @LynxMethod
    fun deleteItem(
        key: String,
        callback: Callback,
    ) = submit(callback) {
        store.delete(key)
        null
    }

    private fun submit(
        callback: Callback,
        operation: () -> String?,
    ) {
        worker.execute {
            val response =
                try {
                    JSONObject().put("status", "ok").put(
                        "value",
                        operation()?.let { Uri.encode(it) } ?: JSONObject.NULL,
                    )
                } catch (error: Exception) {
                    val code =
                        when (error) {
                            is StoreFailure -> error.code
                            is UserNotAuthenticatedException -> "locked"
                            is KeyPermanentlyInvalidatedException,
                            is UnrecoverableKeyException,
                            -> "key_unavailable"
                            is AEADBadTagException, is CharacterCodingException -> "corrupt_data"
                            else -> "storage_error"
                        }
                    JSONObject().put("status", "error").put("code", code)
                }
            // Callback delivery is outside the operation catch: never invoke it twice.
            callback.invoke(response.toString())
        }
    }
}
