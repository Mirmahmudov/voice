using System.Text.Json;
using VoiceAgent;

// Avtostart boshqaruvi (konfiguratsiyasiz ham ishlaydi)
if (args.Contains("--install-startup")) { StartupManager.Install(); return 0; }
if (args.Contains("--uninstall-startup")) { StartupManager.Uninstall(); return 0; }

bool trayMode = args.Contains("--tray");

// Konfiguratsiyani topish: 1) --config <yo'l>  2) agent.json (exe yonida)  3) agent.example.json
string? configPath = null;
for (int i = 0; i < args.Length - 1; i++)
    if (args[i] == "--config") configPath = args[i + 1];

configPath ??= File.Exists("agent.json") ? "agent.json"
            : File.Exists("agent.example.json") ? "agent.example.json"
            : null;

if (configPath == null)
{
    Console.WriteLine("Xato: agent.json topilmadi. agent.example.json'dan nusxa oling va tokenni kiriting.");
    return 1;
}

AgentConfig cfg;
try
{
    var json = File.ReadAllText(configPath);
    cfg = JsonSerializer.Deserialize<AgentConfig>(json,
        new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;
}
catch (Exception ex)
{
    Console.WriteLine($"Konfiguratsiya o'qishda xato: {ex.Message}");
    return 1;
}

if (string.IsNullOrWhiteSpace(cfg.DeviceToken) || cfg.DeviceToken.StartsWith("PANELDAN"))
{
    Console.WriteLine("Xato: deviceToken belgilanmagan. Paneldan qurilma tokenini agent.json'ga kiriting.");
    return 1;
}

// Tray rejimi: yashirin, tepsi ikonasi bilan
if (trayMode)
{
    TrayApp.Run(cfg);
    return 0;
}

// Konsol rejimi (debug/sinov uchun)
using var cts = new CancellationTokenSource();
Console.CancelKeyPress += (_, e) => { e.Cancel = true; cts.Cancel(); };

var worker = new AgentWorker(cfg);
try
{
    await worker.RunAsync(cts.Token);
}
catch (OperationCanceledException) { }

return 0;
