namespace VoiceAgent;

/// <summary>Asosiy tsikl: config → jadval tekshirish → yozish → navbatni yuklash → heartbeat.</summary>
public class AgentWorker
{
    private readonly AgentConfig _cfg;
    private readonly ApiClient _api;
    private readonly Recorder _recorder;
    private readonly UploadQueue _queue;

    private ServerConfig _serverCfg = new() { IsEnabled = true, SegmentSeconds = 1800 };
    private DateTime _lastHeartbeat = DateTime.MinValue;
    private DateTime _lastConfigFetch = DateTime.MinValue;

    public AgentWorker(AgentConfig cfg)
    {
        _cfg = cfg;
        _api = new ApiClient(cfg);
        _recorder = new Recorder(cfg.SampleRate);
        _queue = new UploadQueue(cfg.CacheDir);
    }

    public async Task RunAsync(CancellationToken ct)
    {
        Console.WriteLine($"[agent] ishga tushdi · server={_cfg.ServerBaseUrl}");
        await RefreshConfig(ct);

        while (!ct.IsCancellationRequested)
        {
            await MaybeHeartbeat(ct);

            // Konfiguratsiyani har 5 daqiqada yangilaymiz
            if ((DateTime.Now - _lastConfigFetch).TotalMinutes >= 5)
                await RefreshConfig(ct);

            bool record = _serverCfg.IsEnabled && Scheduler.ShouldRecordNow(_serverCfg.Schedule, DateTime.Now);

            if (record)
            {
                var seg = await _recorder.RecordSegmentAsync(_cfg.CacheDir, _serverCfg.SegmentSeconds, ct);
                if (seg != null)
                    _queue.Enqueue(new UploadQueue.Item
                    {
                        FilePath = seg.FilePath,
                        StartedAt = seg.StartedAt,
                        EndedAt = seg.EndedAt,
                        DurationSec = seg.DurationSec,
                        Format = seg.Format,
                    });
                await FlushQueue(ct);
            }
            else
            {
                // Ish vaqti emas — navbatda qolgan fayllarni yuklab, kutamiz
                await FlushQueue(ct);
                try { await Task.Delay(TimeSpan.FromSeconds(20), ct); } catch { }
            }
        }
        Console.WriteLine("[agent] to'xtatildi");
    }

    private async Task RefreshConfig(CancellationToken ct)
    {
        var cfg = await _api.GetConfigAsync(ct);
        _lastConfigFetch = DateTime.Now;
        if (cfg != null)
        {
            _serverCfg = cfg;
            Console.WriteLine($"[agent] config: enabled={cfg.IsEnabled}, segment={cfg.SegmentSeconds}s, oynalar={cfg.Schedule.Windows.Count}");
        }
    }

    private async Task MaybeHeartbeat(CancellationToken ct)
    {
        if ((DateTime.Now - _lastHeartbeat).TotalSeconds >= _cfg.HeartbeatSeconds)
        {
            await _api.HeartbeatAsync(ct);
            _lastHeartbeat = DateTime.Now;
        }
    }

    private async Task FlushQueue(CancellationToken ct)
    {
        var done = new HashSet<string>();
        foreach (var item in _queue.All())
        {
            if (ct.IsCancellationRequested) break;
            if (!File.Exists(item.FilePath)) { done.Add(item.FilePath); continue; }

            bool ok = await _api.UploadAsync(
                item.FilePath, item.StartedAt, item.EndedAt, item.DurationSec, item.Format, ct);

            if (ok)
            {
                Console.WriteLine($"[agent] yuklandi: {Path.GetFileName(item.FilePath)}");
                try { File.Delete(item.FilePath); } catch { }
                done.Add(item.FilePath);
            }
            else
            {
                // Internet yo'q bo'lsa to'xtaymiz — keyingi tsiklda qayta uriniladi
                break;
            }
        }
        if (done.Count > 0) _queue.RemoveByPaths(done);
    }
}
