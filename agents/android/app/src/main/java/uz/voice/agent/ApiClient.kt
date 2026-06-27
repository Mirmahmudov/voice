package uz.voice.agent

import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import java.io.File
import java.util.concurrent.TimeUnit

/** Serverdan keladigan konfiguratsiya. */
data class ServerConfig(
    val deviceId: Int,
    val isEnabled: Boolean,
    val segmentSeconds: Int,
    val schedule: JSONObject,
)

/** Backend bilan aloqa: config, heartbeat, upload. */
class ApiClient(private val baseUrl: String, private val token: String) {

    private val http = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.MINUTES)
        .readTimeout(60, TimeUnit.SECONDS)
        .build()

    private val prefix = "/api/v1"

    fun getConfig(): ServerConfig? {
        return try {
            val req = Request.Builder()
                .url("$baseUrl$prefix/agent/config")
                .header("X-Device-Token", token)
                .get().build()
            http.newCall(req).execute().use { res ->
                if (!res.isSuccessful) return null
                val json = JSONObject(res.body?.string() ?: return null)
                ServerConfig(
                    deviceId = json.optInt("device_id"),
                    isEnabled = json.optBoolean("is_enabled", true),
                    segmentSeconds = json.optInt("segment_seconds", 1800),
                    schedule = json.optJSONObject("schedule") ?: JSONObject(),
                )
            }
        } catch (e: Exception) {
            null
        }
    }

    fun heartbeat() {
        try {
            val req = Request.Builder()
                .url("$baseUrl$prefix/agent/heartbeat")
                .header("X-Device-Token", token)
                .post("".toRequestBody()).build()
            http.newCall(req).execute().close()
        } catch (_: Exception) {
        }
    }

    /** Bitta segmentni yuklaydi. true = muvaffaqiyat. */
    fun upload(file: File, startedAtIso: String, endedAtIso: String, durationSec: Double, fmt: String): Boolean {
        return try {
            val body = MultipartBody.Builder().setType(MultipartBody.FORM)
                .addFormDataPart("file", file.name, file.asRequestBody("audio/mp4".toMediaType()))
                .addFormDataPart("started_at", startedAtIso)
                .addFormDataPart("ended_at", endedAtIso)
                .addFormDataPart("duration_sec", durationSec.toString())
                .addFormDataPart("fmt", fmt)
                .build()
            val req = Request.Builder()
                .url("$baseUrl$prefix/agent/upload")
                .header("X-Device-Token", token)
                .post(body).build()
            http.newCall(req).execute().use { it.isSuccessful }
        } catch (e: Exception) {
            false
        }
    }
}
