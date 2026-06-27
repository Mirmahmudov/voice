using Microsoft.Win32;

namespace VoiceAgent;

/// <summary>Windows ishga tushganda agentni avtomatik yoqish (foydalanuvchi darajasida, admin shart emas).</summary>
public static class StartupManager
{
    private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
    private const string ValueName = "VoiceAgent";

    public static void Install()
    {
        var exe = Environment.ProcessPath ?? "";
        using var key = Registry.CurrentUser.OpenSubKey(RunKey, writable: true)
                        ?? Registry.CurrentUser.CreateSubKey(RunKey);
        key.SetValue(ValueName, $"\"{exe}\" --tray");
        Console.WriteLine($"Avtostart yoqildi: {exe} --tray");
    }

    public static void Uninstall()
    {
        using var key = Registry.CurrentUser.OpenSubKey(RunKey, writable: true);
        if (key?.GetValue(ValueName) != null)
        {
            key.DeleteValue(ValueName, throwOnMissingValue: false);
            Console.WriteLine("Avtostart o'chirildi");
        }
        else
        {
            Console.WriteLine("Avtostart allaqachon o'chirilgan");
        }
    }
}
