using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace VoiceAgent;

/// <summary>System tray rejimi: yashirin ishlaydi, tepsida ikona ko'rinadi.</summary>
public static class TrayApp
{
    [DllImport("kernel32.dll")] private static extern IntPtr GetConsoleWindow();
    [DllImport("user32.dll")] private static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    private const int SW_HIDE = 0;

    public static void Run(AgentConfig cfg)
    {
        // Konsol oynasini yashiramiz (tray rejimida ko'rinmasin)
        var console = GetConsoleWindow();
        if (console != IntPtr.Zero) ShowWindow(console, SW_HIDE);

        Application.EnableVisualStyles();

        var cts = new CancellationTokenSource();
        var worker = new AgentWorker(cfg);
        var workerTask = Task.Run(() => worker.RunAsync(cts.Token));

        var menu = new ContextMenuStrip();
        menu.Items.Add("Voice Agent — ishlamoqda").Enabled = false;
        menu.Items.Add(new ToolStripSeparator());
        var quit = new ToolStripMenuItem("Chiqish");
        menu.Items.Add(quit);

        var icon = new NotifyIcon
        {
            Icon = System.Drawing.SystemIcons.Application,
            Text = "Voice Agent",
            Visible = true,
            ContextMenuStrip = menu,
        };
        icon.ShowBalloonTip(3000, "Voice Agent", "Yozish xizmati ishga tushdi", ToolTipIcon.Info);

        quit.Click += (_, _) =>
        {
            cts.Cancel();
            try { workerTask.Wait(3000); } catch { }
            icon.Visible = false;
            Application.Exit();
        };

        Application.Run();
        icon.Dispose();
    }
}
