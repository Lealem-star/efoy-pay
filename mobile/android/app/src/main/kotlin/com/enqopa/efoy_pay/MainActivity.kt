package com.enqopa.efoy_pay

import android.content.Context
import androidx.biometric.BiometricManager
import androidx.biometric.BiometricPrompt
import androidx.core.content.ContextCompat
import io.flutter.embedding.android.FlutterFragmentActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterFragmentActivity() {
    private val channelName = "com.enqopa.efoy_pay/biometric"
    private val prefsName = "efoy_pay_device_prefs"
    private val allowedAuthenticators =
        BiometricManager.Authenticators.BIOMETRIC_STRONG or
            BiometricManager.Authenticators.BIOMETRIC_WEAK

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, channelName)
            .setMethodCallHandler { call, result ->
                when (call.method) {
                    "canAuthenticate" -> {
                        val manager = BiometricManager.from(this)
                        val status = manager.canAuthenticate(allowedAuthenticators)
                        result.success(status == BiometricManager.BIOMETRIC_SUCCESS)
                    }
                    "authenticate" -> {
                        val title = call.argument<String>("title") ?: "Efoy Pay Biometric Unlock"
                        val subtitle =
                            call.argument<String>("subtitle")
                                ?: "Verify your fingerprint to continue"
                        val negativeLabel =
                            call.argument<String>("negativeButtonText") ?: "Use PIN / Password"
                        promptBiometric(title, subtitle, negativeLabel, result)
                    }
                    "getPref" -> {
                        val key = call.argument<String>("key")
                        if (key.isNullOrEmpty()) {
                            result.success(null)
                        } else {
                            val prefs = getSharedPreferences(prefsName, Context.MODE_PRIVATE)
                            result.success(prefs.getString(key, null))
                        }
                    }
                    "setPref" -> {
                        val key = call.argument<String>("key")
                        val value = call.argument<String>("value")
                        if (!key.isNullOrEmpty()) {
                            val editor = getSharedPreferences(prefsName, Context.MODE_PRIVATE).edit()
                            if (value == null) {
                                editor.remove(key)
                            } else {
                                editor.putString(key, value)
                            }
                            editor.apply()
                        }
                        result.success(true)
                    }
                    else -> result.notImplemented()
                }
            }
    }

    private fun promptBiometric(
        title: String,
        subtitle: String,
        negativeButtonText: String,
        result: MethodChannel.Result,
    ) {
        val manager = BiometricManager.from(this)
        if (manager.canAuthenticate(allowedAuthenticators) != BiometricManager.BIOMETRIC_SUCCESS) {
            result.success(false)
            return
        }

        val executor = ContextCompat.getMainExecutor(this)
        var settled = false
        fun replyOnce(value: Boolean) {
            if (!settled) {
                settled = true
                result.success(value)
            }
        }

        val prompt = BiometricPrompt(
            this,
            executor,
            object : BiometricPrompt.AuthenticationCallback() {
                override fun onAuthenticationSucceeded(
                    authResult: BiometricPrompt.AuthenticationResult,
                ) {
                    super.onAuthenticationSucceeded(authResult)
                    replyOnce(true)
                }

                override fun onAuthenticationError(errorCode: Int, errString: CharSequence) {
                    super.onAuthenticationError(errorCode, errString)
                    replyOnce(false)
                }

                override fun onAuthenticationFailed() {
                    super.onAuthenticationFailed()
                    // Android keeps the prompt open for retries until cancelled or locked out.
                }
            },
        )

        val promptInfo = BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setNegativeButtonText(negativeButtonText)
            .setAllowedAuthenticators(allowedAuthenticators)
            .build()

        runOnUiThread {
            try {
                prompt.authenticate(promptInfo)
            } catch (_: Exception) {
                replyOnce(false)
            }
        }
    }
}
