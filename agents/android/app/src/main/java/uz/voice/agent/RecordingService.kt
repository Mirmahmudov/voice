package uz.voice.agent

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.io.File
import java.time.Duration
import java.time.OffsetDateTime

/**
 * Fon xizmati — mikrofondan jadval bo'yicha AAC segmentlar yozadi va serverga yuboradi.
 * Foreground Service + doimiy bildirishnoma (tizim o'chirib qo'ymasligi uchun).
 */
class RecordingService : Service() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var loopJob: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null

    companion object {
        const val CHANNEL_ID = "voice_agent"
        const val NOTIF_ID = 1
        private const val CFG_REFRESH_MS = 5 * 60 * 1000L
        private const val HEARTBEAT_MS = 2 * 60 * 1000L

        fun start(context: Context) {
            val i = Intent(context, RecordingService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(i)
            else context.startService(i)
        }
        fun stop(context: Context) {
            context.stopService(Intent(context, RecordingService::class.java))
        }
    }

    override fun onCreate() {
        super.onCreate()
        createChannel()
        startForeground(NOTIF_ID, buildNotification("Yozishga tayyor"))
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "VoiceAgent::wl").apply {
            setReferenceCounted(false); acquire()
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (loopJob == null) loopJob = scope.launch { mainLoop() }
        return START_STICKY
    }

    override fun onDestroy() {
        loopJob?.cancel()
        scope.coroutineContext[Job]?.cancel()
        try { wakeLock?.release() } catch (_: Exception) {}
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    // --- Asosiy tsikl ---
    private suspend fun mainLoop() {
        val prefs = Prefs(this)
        if (!prefs.isConfigured()) { stopSelf(); return }
        val api = ApiClient(prefs.serverUrl, prefs.deviceToken)
        val cacheDir = File(filesDir, "queue").apply { mkdirs() }

        var cfg: ServerConfig? = api.getConfig()
        var lastCfg = System.currentTimeMillis()
        var lastBeat = 0L

        while (scope.isActive) {
            val now = System.currentTimeMillis()
            if (now - lastBeat >= HEARTBEAT_MS) { api.heartbeat(); lastBeat = now }
            if (now - lastCfg >= CFG_REFRESH_MS) { api.getConfig()?.let { cfg = it }; lastCfg = now }

            val c = cfg
            val record = c != null && c.isEnabled && Scheduler.shouldRecordNow(c.schedule)
            if (record) {
                updateNotification("Yozilmoqda…")
                recordSegment(cacheDir, c!!.segmentSeconds)
                flushQueue(api, cacheDir)
            } else {
                updateNotification("Kutilmoqda (ish vaqti emas)")
                flushQueue(api, cacheDir)
                delay(20_000)
            }
        }
    }

    /** Bitta segmentni AAC (.m4a) qilib yozadi + .meta sidecar. */
    private suspend fun recordSegment(cacheDir: File, segmentSeconds: Int) {
        val startedAt = OffsetDateTime.now()
        val name = startedAt.toLocalDateTime().toString().replace(":", "-").replace(".", "-")
        val file = File(cacheDir, "$name.m4a")

        val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            MediaRecorder(this) else @Suppress("DEPRECATION") MediaRecorder()
        try {
            recorder.setAudioSource(MediaRecorder.AudioSource.MIC)
            recorder.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            recorder.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            recorder.setAudioChannels(1)
            recorder.setAudioSamplingRate(16000)
            recorder.setAudioEncodingBitRate(32000)
            recorder.setOutputFile(file.absolutePath)
            recorder.prepare()
            recorder.start()
            delay(segmentSeconds * 1000L)
        } catch (e: Exception) {
            try { file.delete() } catch (_: Exception) {}
            delay(3000)
            return
        } finally {
            try { recorder.stop() } catch (_: Exception) {}
            try { recorder.release() } catch (_: Exception) {}
        }

        val endedAt = OffsetDateTime.now()
        if (!file.exists() || file.length() < 512) { file.delete(); return }
        val meta = JSONObject().apply {
            put("started_at", startedAt.toString())
            put("ended_at", endedAt.toString())
            put("duration_sec", Duration.between(startedAt, endedAt).toMillis() / 1000.0)
        }
        File(cacheDir, "$name.meta").writeText(meta.toString())
    }

    /** Navbatdagi barcha fayllarni yuklaydi; muvaffaqiyatda o'chiradi. */
    private fun flushQueue(api: ApiClient, cacheDir: File) {
        val files = cacheDir.listFiles { f -> f.name.endsWith(".m4a") } ?: return
        for (file in files.sortedBy { it.name }) {
            if (!scope.isActive) break
            val metaFile = File(cacheDir, file.nameWithoutExtension + ".meta")
            val meta = try { JSONObject(metaFile.readText()) } catch (e: Exception) { JSONObject() }
            val started = meta.optString("started_at", OffsetDateTime.now().toString())
            val ended = meta.optString("ended_at", started)
            val dur = meta.optDouble("duration_sec", 0.0)

            val ok = api.upload(file, started, ended, dur, "m4a")
            if (ok) {
                file.delete(); metaFile.delete()
            } else {
                break // internet yo'q — keyin qayta uriniladi
            }
        }
    }

    // --- Bildirishnoma ---
    private fun createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                CHANNEL_ID, "Voice Agent", NotificationManager.IMPORTANCE_LOW
            )
            ch.description = "Audio yozish xizmati"
            (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
                .createNotificationChannel(ch)
        }
    }

    private fun buildNotification(text: String): Notification =
        NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Voice Agent")
            .setContentText(text)
            .setSmallIcon(android.R.drawable.ic_btn_speak_now)
            .setOngoing(true)
            .build()

    private fun updateNotification(text: String) {
        (getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager)
            .notify(NOTIF_ID, buildNotification(text))
    }
}
