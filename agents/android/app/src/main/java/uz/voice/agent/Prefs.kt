package uz.voice.agent

import android.content.Context

/** Lokal sozlamalar: server URL, device token, holat. */
class Prefs(context: Context) {
    private val sp = context.getSharedPreferences("voice_agent", Context.MODE_PRIVATE)

    var serverUrl: String
        get() = sp.getString("server_url", "http://10.0.2.2:8000") ?: ""
        set(v) = sp.edit().putString("server_url", v).apply()

    var deviceToken: String
        get() = sp.getString("device_token", "") ?: ""
        set(v) = sp.edit().putString("device_token", v).apply()

    var enabled: Boolean
        get() = sp.getBoolean("enabled", false)
        set(v) = sp.edit().putBoolean("enabled", v).apply()

    fun isConfigured() = serverUrl.isNotBlank() && deviceToken.isNotBlank()
}
