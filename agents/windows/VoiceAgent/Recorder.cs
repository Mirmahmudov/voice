using Concentus;
using Concentus.Enums;
using Concentus.Oggfile;
using NAudio.Wave;

namespace VoiceAgent;

/// <summary>
/// Mikrofondan bitta audio segmentni yozadi va Opus (Ogg) formatida saqlaydi.
/// Opus mono ~24 kbps — nutq aniq, hajm WAV'dan ~8x kichik.
/// </summary>
public class Recorder
{
    private readonly int _sampleRate;

    public Recorder(int sampleRate) => _sampleRate = sampleRate;

    public class Segment
    {
        public string FilePath = "";
        public DateTime StartedAt;
        public DateTime EndedAt;
        public double DurationSec;
        public string Format = "opus";
    }

    public async Task<Segment?> RecordSegmentAsync(string cacheDir, int segmentSeconds, CancellationToken ct)
    {
        Directory.CreateDirectory(cacheDir);
        var startedAt = DateTime.Now;
        var fileName = $"{startedAt:yyyyMMdd_HHmmss}.opus";
        var path = Path.Combine(cacheDir, fileName);

        var waveIn = new WaveInEvent
        {
            WaveFormat = new WaveFormat(_sampleRate, 16, 1), // mono 16-bit PCM
            BufferMilliseconds = 200,
        };

        var fileStream = new FileStream(path, FileMode.Create, FileAccess.Write);
        var encoder = OpusCodecFactory.CreateEncoder(_sampleRate, 1, OpusApplication.OPUS_APPLICATION_AUDIO);
        encoder.Bitrate = 24000;
        var oggOut = new OpusOggWriteStream(encoder, fileStream);

        var tcs = new TaskCompletionSource<bool>();
        var writeLock = new object();

        waveIn.DataAvailable += (_, e) =>
        {
            try
            {
                int sampleCount = e.BytesRecorded / 2;
                var samples = new short[sampleCount];
                Buffer.BlockCopy(e.Buffer, 0, samples, 0, e.BytesRecorded);
                lock (writeLock) { oggOut.WriteSamples(samples, 0, sampleCount); }
            }
            catch { /* segment davom etadi */ }
        };
        waveIn.RecordingStopped += (_, _) => tcs.TrySetResult(true);

        try
        {
            waveIn.StartRecording();
            Console.WriteLine($"[rec] yozish boshlandi: {fileName} ({segmentSeconds}s, opus)");
            try { await Task.Delay(TimeSpan.FromSeconds(segmentSeconds), ct); }
            catch (TaskCanceledException) { /* to'xtatildi — qisman segment saqlanadi */ }
            waveIn.StopRecording();
            await tcs.Task;
        }
        finally
        {
            waveIn.Dispose();
            lock (writeLock) { oggOut.Finish(); }
            fileStream.Dispose();
        }

        var endedAt = DateTime.Now;
        var dur = (endedAt - startedAt).TotalSeconds;
        if (!File.Exists(path) || new FileInfo(path).Length < 256)
        {
            Console.WriteLine("[rec] segment bo'sh — o'tkazib yuborildi");
            try { File.Delete(path); } catch { }
            return null;
        }

        Console.WriteLine($"[rec] yakunlandi: {fileName} ({dur:F0}s, {new FileInfo(path).Length / 1024} KB)");
        return new Segment { FilePath = path, StartedAt = startedAt, EndedAt = endedAt, DurationSec = dur, Format = "opus" };
    }
}
