package com.nkstester

import android.annotation.SuppressLint
import android.content.Context
import android.media.AudioAttributes
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod

/**
 * RN's core Vibration API tags every vibration as touch/haptic feedback,
 * which Android caps to a fraction of the motor's real amplitude (fine for
 * UI taps, too weak to notice as an alert). Tagging it as a notification
 * event instead skips that cap.
 */
@SuppressLint("MissingPermission")
class HapticsModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

  override fun getName() = "Haptics"

  @ReactMethod
  fun alertVibrate(durationMs: Double) {
    val vibrator = getVibrator() ?: return
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val effect = VibrationEffect.createOneShot(durationMs.toLong(), VibrationEffect.DEFAULT_AMPLITUDE)
      val attributes =
          AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_NOTIFICATION_EVENT).build()
      vibrator.vibrate(effect, attributes)
    } else {
      @Suppress("DEPRECATION") vibrator.vibrate(durationMs.toLong())
    }
  }

  private fun getVibrator(): Vibrator? =
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        val manager =
            reactApplicationContext.getSystemService(Context.VIBRATOR_MANAGER_SERVICE)
                as VibratorManager?
        manager?.defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        reactApplicationContext.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator?
      }
}
