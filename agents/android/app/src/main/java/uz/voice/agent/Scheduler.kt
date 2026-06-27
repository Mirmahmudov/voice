package uz.voice.agent

import org.json.JSONObject
import java.util.Calendar

/** Joriy vaqt yozish oynasiga (ish soatlariga) tushadimi. */
object Scheduler {

    fun shouldRecordNow(schedule: JSONObject, cal: Calendar = Calendar.getInstance()): Boolean {
        val windows = schedule.optJSONArray("windows") ?: return true
        if (windows.length() == 0) return true

        // ISO kun: 1=Dushanba ... 7=Yakshanba
        val dow = cal.get(Calendar.DAY_OF_WEEK) // Yakshanba=1 ... Shanba=7
        val isoDay = if (dow == Calendar.SUNDAY) 7 else dow - 1
        val nowMin = cal.get(Calendar.HOUR_OF_DAY) * 60 + cal.get(Calendar.MINUTE)

        for (i in 0 until windows.length()) {
            val w = windows.optJSONObject(i) ?: continue
            val days = w.optJSONArray("days")
            if (days != null && days.length() > 0) {
                var match = false
                for (j in 0 until days.length()) if (days.optInt(j) == isoDay) match = true
                if (!match) continue
            }
            val start = parseMin(w.optString("start", "09:00"))
            val end = parseMin(w.optString("end", "18:00"))
            if (start <= end) {
                if (nowMin in start until end) return true
            } else {
                // yarim tundan oshadigan oyna
                if (nowMin >= start || nowMin < end) return true
            }
        }
        return false
    }

    private fun parseMin(hhmm: String): Int {
        return try {
            val p = hhmm.split(":")
            p[0].toInt() * 60 + p[1].toInt()
        } catch (e: Exception) {
            0
        }
    }
}
