package uz.voice.agent

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/** Telefon qayta yoqilganda xizmatni avtomatik ishga tushiradi (agar yoqilgan bo'lsa). */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            val prefs = Prefs(context)
            if (prefs.enabled && prefs.isConfigured()) {
                RecordingService.start(context)
            }
        }
    }
}
