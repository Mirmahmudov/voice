package uz.voice.agent

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import uz.voice.agent.databinding.ActivityMainBinding

/**
 * Sodda boshqaruv ekrani: server URL + token kiritish, ruxsatlar, start/stop.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var b: ActivityMainBinding
    private lateinit var prefs: Prefs

    private val permLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { result ->
        val micGranted = result[Manifest.permission.RECORD_AUDIO] == true
        if (micGranted) startRecording()
        else toast("Mikrofon ruxsati kerak")
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        b = ActivityMainBinding.inflate(layoutInflater)
        setContentView(b.root)
        prefs = Prefs(this)

        b.serverUrl.setText(prefs.serverUrl)
        b.token.setText(prefs.deviceToken)
        updateStatus()

        b.saveBtn.setOnClickListener {
            prefs.serverUrl = b.serverUrl.text.toString().trim()
            prefs.deviceToken = b.token.text.toString().trim()
            toast("Saqlandi")
            updateStatus()
        }

        b.startBtn.setOnClickListener {
            if (!prefs.isConfigured()) { toast("Avval server va tokenni saqlang"); return@setOnClickListener }
            requestBatteryExemption()
            ensurePermissionsAndStart()
        }

        b.stopBtn.setOnClickListener {
            prefs.enabled = false
            RecordingService.stop(this)
            updateStatus()
        }
    }

    private fun ensurePermissionsAndStart() {
        val needed = mutableListOf(Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
            needed.add(Manifest.permission.POST_NOTIFICATIONS)

        val missing = needed.filter {
            checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED
        }
        if (missing.isEmpty()) startRecording()
        else permLauncher.launch(missing.toTypedArray())
    }

    private fun startRecording() {
        prefs.enabled = true
        RecordingService.start(this)
        updateStatus()
        toast("Yozish boshlandi")
    }

    /** Batareya optimizatsiyasidan chiqishni so'raydi (fonda uzluksiz ishlash uchun). */
    private fun requestBatteryExemption() {
        val pm = getSystemService(POWER_SERVICE) as PowerManager
        if (!pm.isIgnoringBatteryOptimizations(packageName)) {
            try {
                startActivity(Intent(
                    Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
                    Uri.parse("package:$packageName")
                ))
            } catch (_: Exception) {}
        }
    }

    private fun updateStatus() {
        b.status.text = if (prefs.enabled) "Holat: ishlamoqda 🟢" else "Holat: to'xtatilgan 🔴"
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_SHORT).show()
}
