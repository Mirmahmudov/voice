using System.Text.Json;

namespace VoiceAgent;

/// <summary>
/// Offline navbat. Har segment metadatasi cache/queue.jsonl da saqlanadi.
/// Upload muvaffaqiyatli bo'lsa fayl + yozuv o'chiriladi; aks holda keyin qayta uriniladi.
/// </summary>
public class UploadQueue
{
    private readonly string _queueFile;
    private readonly object _lock = new();

    public class Item
    {
        public string FilePath { get; set; } = "";
        public DateTime StartedAt { get; set; }
        public DateTime EndedAt { get; set; }
        public double DurationSec { get; set; }
        public string Format { get; set; } = "wav";
    }

    public UploadQueue(string cacheDir)
    {
        Directory.CreateDirectory(cacheDir);
        _queueFile = Path.Combine(cacheDir, "queue.jsonl");
    }

    public void Enqueue(Item item)
    {
        lock (_lock)
        {
            File.AppendAllText(_queueFile, JsonSerializer.Serialize(item) + Environment.NewLine);
        }
    }

    public List<Item> All()
    {
        lock (_lock)
        {
            if (!File.Exists(_queueFile)) return new();
            var items = new List<Item>();
            foreach (var line in File.ReadAllLines(_queueFile))
            {
                if (string.IsNullOrWhiteSpace(line)) continue;
                var it = JsonSerializer.Deserialize<Item>(line);
                if (it != null) items.Add(it);
            }
            return items;
        }
    }

    /// <summary>Berilgan fayllarni navbatdan olib tashlaydi (muvaffaqiyatli yuklanganlar).</summary>
    public void RemoveByPaths(HashSet<string> donePaths)
    {
        lock (_lock)
        {
            var remaining = All().Where(i => !donePaths.Contains(i.FilePath)).ToList();
            File.WriteAllLines(_queueFile, remaining.Select(i => JsonSerializer.Serialize(i)));
        }
    }
}
