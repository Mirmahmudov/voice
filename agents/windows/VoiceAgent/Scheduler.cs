using System.Globalization;

namespace VoiceAgent;

/// <summary>Joriy vaqt yozish oynasiga (ish soatlariga) tushadimi — shuni hal qiladi.</summary>
public static class Scheduler
{
    public static bool ShouldRecordNow(Schedule schedule, DateTime now)
    {
        // Oynalar bo'sh bo'lsa — doimo yozadi (jadval belgilanmagan).
        if (schedule.Windows is null || schedule.Windows.Count == 0)
            return true;

        int isoDay = (int)now.DayOfWeek == 0 ? 7 : (int)now.DayOfWeek; // Yakshanba=7
        var t = now.TimeOfDay;

        foreach (var w in schedule.Windows)
        {
            if (w.Days is { Count: > 0 } && !w.Days.Contains(isoDay))
                continue;

            if (!TryParse(w.Start, out var start) || !TryParse(w.End, out var end))
                continue;

            if (start <= end)
            {
                if (t >= start && t < end) return true;
            }
            else
            {
                // Yarim tundan oshadigan oyna (masalan 22:00–02:00)
                if (t >= start || t < end) return true;
            }
        }
        return false;
    }

    private static bool TryParse(string hhmm, out TimeSpan ts)
        => TimeSpan.TryParseExact(hhmm, @"hh\:mm", CultureInfo.InvariantCulture, out ts);
}
