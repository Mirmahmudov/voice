using System.Net.Http.Headers;
using System.Text.Json;

namespace VoiceAgent;

/// <summary>Backend bilan aloqa: config olish, heartbeat, audio upload.</summary>
public class ApiClient
{
    private readonly HttpClient _http;
    private readonly string _prefix = "/api/v1";

    public ApiClient(AgentConfig cfg)
    {
        _http = new HttpClient { BaseAddress = new Uri(cfg.ServerBaseUrl), Timeout = TimeSpan.FromMinutes(10) };
        _http.DefaultRequestHeaders.Add("X-Device-Token", cfg.DeviceToken);
    }

    public async Task<ServerConfig?> GetConfigAsync(CancellationToken ct = default)
    {
        try
        {
            var res = await _http.GetAsync($"{_prefix}/agent/config", ct);
            if (!res.IsSuccessStatusCode)
            {
                Console.WriteLine($"[api] config xato: {(int)res.StatusCode}");
                return null;
            }
            var json = await res.Content.ReadAsStringAsync(ct);
            return JsonSerializer.Deserialize<ServerConfig>(json);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[api] config ulanmadi: {ex.Message}");
            return null;
        }
    }

    public async Task HeartbeatAsync(CancellationToken ct = default)
    {
        try { await _http.PostAsync($"{_prefix}/agent/heartbeat", null, ct); }
        catch { /* internet yo'q — keyingi safar */ }
    }

    /// <summary>Bitta audio segmentni yuklaydi. true = muvaffaqiyat.</summary>
    public async Task<bool> UploadAsync(
        string filePath, DateTime startedAt, DateTime endedAt, double durationSec, string fmt,
        CancellationToken ct = default)
    {
        try
        {
            using var form = new MultipartFormDataContent();
            var bytes = await File.ReadAllBytesAsync(filePath, ct);
            var fileContent = new ByteArrayContent(bytes);
            fileContent.Headers.ContentType = new MediaTypeHeaderValue("audio/ogg");
            form.Add(fileContent, "file", Path.GetFileName(filePath));
            form.Add(new StringContent(startedAt.ToString("o")), "started_at");
            form.Add(new StringContent(endedAt.ToString("o")), "ended_at");
            form.Add(new StringContent(durationSec.ToString(System.Globalization.CultureInfo.InvariantCulture)), "duration_sec");
            form.Add(new StringContent(fmt), "fmt");

            var res = await _http.PostAsync($"{_prefix}/agent/upload", form, ct);
            if (res.IsSuccessStatusCode) return true;
            Console.WriteLine($"[api] upload xato: {(int)res.StatusCode}");
            return false;
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[api] upload ulanmadi: {ex.Message}");
            return false;
        }
    }
}
