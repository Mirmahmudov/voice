using System.Text.Json.Serialization;

namespace VoiceAgent;

/// <summary>Lokal agent konfiguratsiyasi (agent.json).</summary>
public class AgentConfig
{
    public string ServerBaseUrl { get; set; } = "http://127.0.0.1:8000";
    public string DeviceToken { get; set; } = "";
    public string CacheDir { get; set; } = "./cache";
    public int HeartbeatSeconds { get; set; } = 120;
    public int SampleRate { get; set; } = 16000;
}

/// <summary>Serverdan keladigan remote config (GET /agent/config).</summary>
public class ServerConfig
{
    [JsonPropertyName("device_id")]
    public int DeviceId { get; set; }

    [JsonPropertyName("name")]
    public string Name { get; set; } = "";

    [JsonPropertyName("is_enabled")]
    public bool IsEnabled { get; set; }

    [JsonPropertyName("segment_seconds")]
    public int SegmentSeconds { get; set; } = 1800;

    [JsonPropertyName("schedule")]
    public Schedule Schedule { get; set; } = new();
}

public class Schedule
{
    [JsonPropertyName("timezone")]
    public string Timezone { get; set; } = "Asia/Tashkent";

    [JsonPropertyName("windows")]
    public List<ScheduleWindow> Windows { get; set; } = new();
}

public class ScheduleWindow
{
    /// <summary>Hafta kunlari, ISO: 1=Dushanba ... 7=Yakshanba.</summary>
    [JsonPropertyName("days")]
    public List<int> Days { get; set; } = new();

    [JsonPropertyName("start")]
    public string Start { get; set; } = "09:00";

    [JsonPropertyName("end")]
    public string End { get; set; } = "18:00";
}
