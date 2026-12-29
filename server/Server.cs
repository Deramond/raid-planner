// Lokaler Server: liefert die Web-App aus, liest die Tarkov-Logs (nur lesend) und cached die Daten von tarkov.dev.
// Bewusst C# 5, damit es ohne Installation mit dem in Windows enthaltenen Compiler laeuft.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using Microsoft.Win32;

namespace RaidPlaner
{
    public class LogEvent
    {
        public long Time;      // Unix ms
        public string Kind;    // started | failed | done
        public string Quest;
        public string Mode;    // regular | pve
    }

    public class Raid
    {
        public long Load, Start, End;
        public string Preset, Mode, Server;
    }

    public class Prestige
    {
        public long Time;
        public string Mode;
    }

    public class Session
    {
        public List<LogEvent> Events = new List<LogEvent>();
        public List<Raid> Raids = new List<Raid>();
        public List<Prestige> Prestiges = new List<Prestige>();
        public string Version = "", Account = "";
        public string LastMode;
        public string Stamp;
    }

    public static class LogParser
    {
        const RegexOptions Opt = RegexOptions.Compiled | RegexOptions.Multiline;
        static readonly Regex Notification = new Regex(@"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+)\|[^\n]*Got notification \| ChatMessageReceived\r?\n(\{[\s\S]*?\n\})", Opt);
        static readonly Regex MsgType = new Regex(@"""message"": \{[\s\S]*?""type"": (\d+)", RegexOptions.Compiled);
        static readonly Regex Template = new Regex(@"""templateId"": ""([0-9a-f]{24}) ", RegexOptions.Compiled);
        static readonly Regex AppLine = new Regex(@"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+)\|[^\n]*?\|application\|(?:Session mode: (\w+)|scene preset path:maps/(\w+)\.bundle|(GameStarted:)|(PrepareSelectedProfileLocally)(?: ProfileId:\w+ AccountId:(\d+))?)", Opt);
        // Raidserver (nur Online-Raids): Sid beginnt mit Region und Rechenzentrum, z. B. EU-DE02G014.
        static readonly Regex ServerLine = new Regex(@"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+)\|[^\n]*?Ip: ([\d.]+), Port: (\d+), Location: \w+, Sid: ([\w.-]+)", Opt);
        // Das Spiel ruft beim Prestige diese Adresse auf; die Antwort-Zeile bestaetigt den Erfolg des Aufrufs.
        static readonly Regex PrestigeLine = new Regex(@"^(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d\.\d+)\|[^\n]*<--- Response[^\n]*https?://[\w.-]+/client/prestige/obtain", Opt);

        static string ModeKey(string s)
        {
            s = s.ToLowerInvariant();
            return s == "pve" ? "pve" : s.Contains("season") ? "pvp-season" : "regular";
        }

        public static long ToUnix(string s)
        {
            var d = DateTime.ParseExact(s.Substring(0, 19), "yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture, DateTimeStyles.AssumeLocal | DateTimeStyles.AdjustToUniversal);
            return (long)(d - new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc)).TotalMilliseconds;
        }

        public static Session Parse(string app, string push, string backend)
        {
            var s = new Session();
            var modes = new List<KeyValuePair<long, string>>();
            string mode = "regular";
            Raid cur = null;
            foreach (Match m in AppLine.Matches(app))
            {
                long t = ToUnix(m.Groups[1].Value);
                if (m.Groups[2].Success)
                {
                    mode = ModeKey(m.Groups[2].Value);
                    modes.Add(new KeyValuePair<long, string>(t, mode));
                    s.LastMode = mode;
                }
                else if (m.Groups[3].Success)
                {
                    cur = new Raid { Load = t, Preset = m.Groups[3].Value.ToLowerInvariant(), Mode = mode };
                }
                else if (m.Groups[4].Success)
                {
                    if (cur != null && cur.Start == 0) { cur.Start = t; s.Raids.Add(cur); }
                }
                else
                {
                    if (m.Groups[6].Success) s.Account = m.Groups[6].Value;
                    if (cur != null && cur.Start > 0) { cur.End = t; cur = null; }
                }
            }
            foreach (Match m in ServerLine.Matches(app))
            {
                long t = ToUnix(m.Groups[1].Value);
                var r = s.Raids.FirstOrDefault(z => z.Start >= t && z.Load - t < 600000 && t - z.Load < 600000);
                if (r != null) r.Server = m.Groups[4].Value + " " + m.Groups[2].Value + ":" + m.Groups[3].Value;
            }
            foreach (Match m in Notification.Matches(push))
            {
                string body = m.Groups[2].Value;
                Match ty = MsgType.Match(body), te = Template.Match(body);
                if (!ty.Success || !te.Success) continue;
                string kind = ty.Groups[1].Value == "10" ? "started" : ty.Groups[1].Value == "11" ? "failed" : ty.Groups[1].Value == "12" ? "done" : null;
                if (kind == null) continue;
                long t = ToUnix(m.Groups[1].Value);
                s.Events.Add(new LogEvent { Time = t, Kind = kind, Quest = te.Groups[1].Value, Mode = ModeAt(modes, t) });
            }
            foreach (Match m in PrestigeLine.Matches(backend))
            {
                long t = ToUnix(m.Groups[1].Value);
                s.Prestiges.Add(new Prestige { Time = t, Mode = ModeAt(modes, t) });
            }
            return s;
        }
        static string ModeAt(List<KeyValuePair<long, string>> modes, long t)
        {
            string em = modes.Count > 0 ? modes[0].Value : "regular";
            foreach (var p in modes) if (p.Key <= t) em = p.Value;
            return em;
        }
    }

    public class LogStore
    {
        readonly Dictionary<string, Session> cache = new Dictionary<string, Session>();
        readonly object gate = new object();
        public string Dir;

        // Nach dem Namen ordnen, nicht nach dem Erstelldatum: Das aendert sich, wenn der Ordner kopiert wird. Gegenstueck: sessionTime in web/logparse.js.
        static readonly Regex DirName = new Regex(@"^log_(\d{4})\.(\d{1,2})\.(\d{1,2})_(\d{1,2})-(\d{1,2})-(\d{1,2})");
        static long SessionTime(string dir)
        {
            var m = DirName.Match(Path.GetFileName(dir)); long t = 0;
            for (int i = 1; m.Success && i <= 6; i++) t = t * 100 + int.Parse(m.Groups[i].Value);
            return t;
        }
        static IEnumerable<string> SessionDirs(string root) { return Directory.GetDirectories(root, "log_*").OrderByDescending(d => SessionTime(d)); }

        static long SharedLength(string f)
        {
            using (var fs = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete)) return fs.Length;
        }
        static string ReadShared(IEnumerable<string> files)
        {
            var sb = new StringBuilder();
            foreach (var f in files)
                using (var fs = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                using (var r = new StreamReader(fs, Encoding.UTF8)) sb.Append(r.ReadToEnd()).Append('\n');
            return sb.ToString();
        }

        // Abfahrten des BTR aus dem output-Log der laufenden Sitzung. Die Datei wird gross, deshalb nur das Neue lesen. Gegenstueck: readBtr in web/api.js.
        string btrDir;
        readonly Dictionary<string, long> btrAt = new Dictionary<string, long>();
        readonly SortedSet<long> btrTimes = new SortedSet<long>();
        readonly object btrGate = new object();
        public string BtrJson()
        {
            lock (btrGate)
            {
                if (string.IsNullOrEmpty(Dir) || !Directory.Exists(Dir)) return "{\"ok\":false,\"t\":[]}";
                string dir = SessionDirs(Dir).FirstOrDefault();
                if (dir != btrDir) { btrDir = dir; btrAt.Clear(); btrTimes.Clear(); }
                if (dir != null) foreach (var f in Directory.GetFiles(dir, "*output_*.log"))
                {
                    try
                    {
                        using (var fs = new FileStream(f, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete))
                        {
                            long p; btrAt.TryGetValue(f, out p); if (p > fs.Length) p = 0;
                            var buf = new byte[4 << 20];
                            while (p < fs.Length)
                            {
                                fs.Seek(p, SeekOrigin.Begin);
                                int n = 0, k; while (n < buf.Length && (k = fs.Read(buf, n, buf.Length - n)) > 0) n += k;
                                string t = Encoding.GetEncoding(28591).GetString(buf, 0, n); // ein Byte je Zeichen
                                for (int i = -1; (i = t.IndexOf("OnReadyToDeparture", i + 1, StringComparison.Ordinal)) >= 0; )
                                {
                                    int a = t.LastIndexOf("\n20", i, StringComparison.Ordinal) + 1; DateTime at;
                                    if (DateTime.TryParseExact(t.Substring(a, Math.Min(19, t.Length - a)), "yyyy-MM-dd HH:mm:ss", CultureInfo.InvariantCulture, DateTimeStyles.None, out at)) btrTimes.Add(LogParser.ToUnix(t.Substring(a, 19)));
                                }
                                int last = Math.Max(0, t.LastIndexOf("\n20", StringComparison.Ordinal));
                                bool full = n == buf.Length;
                                p += last > 0 ? last : full ? n : 0; btrAt[f] = p;
                                if (!full) break;
                            }
                        }
                    }
                    catch (IOException) { }
                }
                return "{\"ok\":true,\"t\":[" + string.Join(",", btrTimes.Select(x => x.ToString()).ToArray()) + "]}";
            }
        }

        public string ToJson()
        {
            lock (gate)
            {
                var sb = new StringBuilder();
                if (string.IsNullOrEmpty(Dir) || !Directory.Exists(Dir))
                    return "{\"ok\":false,\"dir\":" + Json.Str(Dir ?? "") + ",\"sessions\":0,\"events\":[],\"raids\":[],\"prestiges\":[],\"list\":[]}";
                var sessions = new List<Session>();
                var dirs = SessionDirs(Dir).ToArray();
                for (int i = 0; i < dirs.Length; i++)
                {
                    Session s;
                    cache.TryGetValue(dirs[i], out s);
                    // Nur die juengsten Ordner koennen noch wachsen.
                    if (s == null || i < 3)
                    {
                        try
                        {
                            var app = Directory.GetFiles(dirs[i], "*application_*.log").OrderBy(x => x).ToArray();
                            var push = Directory.GetFiles(dirs[i], "*push-notifications_*.log").OrderBy(x => x).ToArray();
                            var back = Directory.GetFiles(dirs[i], "*backend_*.log").OrderBy(x => x).ToArray();
                            string stamp = string.Join(",", app.Concat(push).Concat(back).Select(f => SharedLength(f).ToString()).ToArray());
                            if (s == null || s.Stamp != stamp)
                            {
                                s = LogParser.Parse(ReadShared(app), ReadShared(push), ReadShared(back));
                                s.Stamp = stamp;
                                s.Version = Path.GetFileName(dirs[i]).Split('_').Last();
                                cache[dirs[i]] = s;
                            }
                        }
                        catch (IOException) { if (s == null) continue; }
                    }
                    sessions.Add(s);
                }
                sessions.Reverse(); // aelteste zuerst; der Index verknuepft Ereignisse mit ihrer Sitzung
                var index = new Dictionary<LogEvent, int>();
                for (int i = 0; i < sessions.Count; i++) foreach (var e in sessions[i].Events) index[e] = i;
                var ev = sessions.SelectMany(x => x.Events).OrderBy(e => e.Time).ToList();
                var raids = sessions.SelectMany(x => x.Raids).OrderBy(e => e.Load).ToList();
                var lastMode = sessions.Select(x => x.LastMode).LastOrDefault(x => x != null);
                sb.Append("{\"ok\":true,\"dir\":").Append(Json.Str(Dir)).Append(",\"sessions\":").Append(sessions.Count);
                sb.Append(",\"mode\":").Append(lastMode == null ? "null" : Json.Str(lastMode)).Append(",\"events\":[");
                sb.Append(string.Join(",", ev.Select(e => "{\"t\":" + e.Time + ",\"k\":\"" + e.Kind + "\",\"q\":\"" + e.Quest + "\",\"m\":\"" + e.Mode + "\",\"s\":" + index[e] + "}").ToArray()));
                sb.Append("],\"raids\":[");
                sb.Append(string.Join(",", raids.Select(r => "{\"load\":" + r.Load + ",\"start\":" + r.Start + ",\"end\":" + r.End + ",\"p\":" + Json.Str(r.Preset) + ",\"m\":\"" + r.Mode + "\",\"srv\":" + Json.Str(r.Server ?? "") + "}").ToArray()));
                sb.Append("],\"prestiges\":[");
                sb.Append(string.Join(",", sessions.SelectMany(x => x.Prestiges).OrderBy(x => x.Time).Select(x => "{\"t\":" + x.Time + ",\"m\":\"" + x.Mode + "\"}").ToArray()));
                sb.Append("],\"list\":[");
                sb.Append(string.Join(",", sessions.Select(x => "{\"v\":" + Json.Str(x.Version) + ",\"a\":" + Json.Str(x.Account) + ",\"n\":" + x.Events.Count + "}").ToArray()));
                return sb.Append("]}").ToString();
            }
        }
    }

    public static class Json
    {
        public static string Str(string s)
        {
            var sb = new StringBuilder("\"");
            foreach (char c in s)
            {
                if (c == '"' || c == '\\') sb.Append('\\').Append(c);
                else if (c < 32) sb.Append("\\u").Append(((int)c).ToString("x4"));
                else sb.Append(c);
            }
            return sb.Append('"').ToString();
        }
    }

    public class Client : WebClient
    {
        protected override WebRequest GetWebRequest(Uri u)
        {
            var r = (HttpWebRequest)base.GetWebRequest(u);
            r.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;
            r.UserAgent = "eft-raid-planer/1.0";
            r.Timeout = 60000;
            return r;
        }
    }

    public static class App
    {
        static string root, web, data, origin;
        static readonly LogStore Logs = new LogStore();
        static readonly Dictionary<string, object> locks = new Dictionary<string, object>();
        static readonly object stateLock = new object();
        static readonly Regex DataName = new Regex(@"^((regular|pve|pvp-season)/((tasks|maps|traders|items|hideout)(_[a-z]{2}(-mx)?)?|crafts|barters)|pvp-season/season(_[a-z]{2}(-mx)?)?|status)$");
        static readonly Regex BackupName = new Regex(@"^\d{8}-\d{6}_[a-z]+\.json$");
        static readonly Regex PlayerName = new Regex(@"^(regular|pve|pvp-season)/\d{1,12}$");
        static readonly Regex Rev = new Regex(@"""rev"":(\d+)");
        static readonly Regex SvgName = new Regex(@"^[A-Za-z]+\.svg$");
        static readonly Dictionary<string, string> Mime = new Dictionary<string, string> {
            {".html","text/html; charset=utf-8"},{".js","text/javascript; charset=utf-8"},{".css","text/css; charset=utf-8"},{".json","application/json; charset=utf-8"},{".svg","image/svg+xml"}
        };

        static string FindLogs()
        {
            string cfg = Path.Combine(data, "logdir.txt");
            if (File.Exists(cfg)) { var p = File.ReadAllText(cfg).Trim(); if (Directory.Exists(p)) return p; }
            var c = new List<string>();
            string un = @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\", un64 = @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\";
            foreach (var k in new[] { un + "EscapeFromTarkov", un64 + "EscapeFromTarkov", un64 + "Steam App 3932890", un + "Steam App 3932890" })
                using (var r = Registry.LocalMachine.OpenSubKey(k))
                    if (r != null && r.GetValue("InstallLocation") != null) c.Add(r.GetValue("InstallLocation").ToString());
            c.Add(@"C:\Battlestate Games\EFT"); c.Add(@"C:\Battlestate Games\Escape from Tarkov");
            foreach (var p in c)
                foreach (var sub in new[] { "Logs", @"build\Logs" })
                { var f = Path.Combine(p, sub); if (Directory.Exists(f)) return f; }
            return null;
        }

        // Tarkov schreibt Position (x, y, z), Blickrichtung (Quaternion) und Spielzeit in den Screenshot-Namen.
        static readonly Regex Shot = new Regex(@"^\d{4}-\d\d-\d\d\[\d\d-\d\d\]_(-?[\d.]+), (-?[\d.]+), (-?[\d.]+)_(-?[\d.]+), (-?[\d.]+), (-?[\d.]+), (-?[\d.]+)_([\d.]+)", RegexOptions.Compiled);

        static string FindShots()
        {
            string cfg = Path.Combine(data, "shotdir.txt");
            if (File.Exists(cfg)) { var p = File.ReadAllText(cfg).Trim(); if (Directory.Exists(p)) return p; }
            foreach (var b in new[] { Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Documents") })
            { var f = Path.Combine(b, @"Escape from Tarkov\Screenshots"); if (Directory.Exists(f)) return f; }
            return null;
        }

        // Aufraeumen (Standard an): neue Positions-Screenshots wandern nach einer Minute in den Papierkorb.
        // data/shotclean.txt: "off" oder der Zeitpunkt des Einschaltens. Was aelter ist, bleibt liegen.
        static DateTime cleanSince = DateTime.MaxValue;
        static string CleanFile { get { return Path.Combine(data, "shotclean.txt"); } }
        static void SetClean(bool on)
        {
            var t = on ? DateTime.UtcNow : DateTime.MaxValue;
            File.WriteAllText(CleanFile, on ? t.ToString("o", CultureInfo.InvariantCulture) : "off");
            cleanSince = t;
        }
        static void LoadClean()
        {
            string s = File.Exists(CleanFile) ? File.ReadAllText(CleanFile).Trim() : ""; DateTime t;
            if (s == "off") cleanSince = DateTime.MaxValue;
            else if (DateTime.TryParse(s, CultureInfo.InvariantCulture, DateTimeStyles.RoundtripKind, out t)) cleanSince = t.ToUniversalTime();
            else SetClean(true);
        }
        // Beide Zeiten pruefen: eine hineinkopierte alte Datei ist neu erstellt, aber alt geschrieben.
        public static bool MayClean(DateTime created, DateTime written, DateTime since, DateTime now)
        {
            return created >= since && written >= since && now - written >= TimeSpan.FromSeconds(60);
        }
        static readonly SortedDictionary<long, string> seenShots = new SortedDictionary<long, string>();

        static void Recycle(FileInfo f)
        {
            if (!MayClean(f.CreationTimeUtc, f.LastWriteTimeUtc, cleanSince, DateTime.UtcNow)) return;
            // Ist die Datei gerade offen, gar nicht erst versuchen: Windows zeigte sonst alle paar Sekunden ein Fehlerfenster.
            try { using (f.Open(FileMode.Open, FileAccess.ReadWrite, FileShare.None)) { } } catch (IOException) { return; } catch (UnauthorizedAccessException) { return; }
            try { Microsoft.VisualBasic.FileIO.FileSystem.DeleteFile(f.FullName, Microsoft.VisualBasic.FileIO.UIOption.OnlyErrorDialogs, Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin); }
            catch (IOException) { } catch (OperationCanceledException) { } catch (UnauthorizedAccessException) { } // bleibt liegen, die Position gilt trotzdem
        }

        static string BackupDir() { var d = Path.Combine(data, "backups"); Directory.CreateDirectory(d); return d; }
        static void Backup(string reason)
        {
            string f = Path.Combine(data, "state.json"); if (!File.Exists(f)) return;
            File.Copy(f, Path.Combine(BackupDir(), DateTime.Now.ToString("yyyyMMdd-HHmmss", CultureInfo.InvariantCulture) + "_" + reason + ".json"), true);
        }
        // Einmal am Tag automatisch sichern; nur die eigenen automatischen Kopien werden auf 30 begrenzt.
        static void AutoBackup()
        {
            string d = BackupDir(), today = DateTime.Now.ToString("yyyyMMdd", CultureInfo.InvariantCulture);
            if (Directory.GetFiles(d, today + "-*_auto.json").Length > 0) return;
            Backup("auto");
            foreach (var f in Directory.GetFiles(d, "*_auto.json").OrderByDescending(x => x).Skip(30)) File.Delete(f);
        }

        static string Positions()
        {
            string dir = FindShots();
            if (dir == null) return "{\"ok\":false,\"dir\":\"\",\"shots\":[]}";
            var epoch = new DateTime(1970, 1, 1, 0, 0, 0, DateTimeKind.Utc);
            var l = new List<KeyValuePair<long, string>>();
            foreach (var f in new DirectoryInfo(dir).EnumerateFiles("*.png"))
            {
                var m = Shot.Match(f.Name); if (!m.Success) continue;
                long t = (long)(f.LastWriteTimeUtc - epoch).TotalMilliseconds;
                var nums = new List<string>();
                for (int i = 1; i <= 8; i++)
                {
                    double d; if (!double.TryParse(m.Groups[i].Value, NumberStyles.Float, CultureInfo.InvariantCulture, out d)) break;
                    nums.Add(d.ToString("R", CultureInfo.InvariantCulture));
                }
                if (nums.Count == 8)
                {
                    string js = "{\"t\":" + t + ",\"v\":[" + string.Join(",", nums.ToArray()) + "]}";
                    if (cleanSince != DateTime.MaxValue) lock (seenShots) { seenShots[t] = js; Recycle(f); }
                    l.Add(new KeyValuePair<long, string>(t, js));
                }
            }
            lock (seenShots) foreach (var s in seenShots) if (!l.Any(x => x.Key == s.Key)) l.Add(s);
            return "{\"ok\":true,\"clean\":" + (cleanSince == DateTime.MaxValue ? "false" : "true") + ",\"dir\":" + Json.Str(dir) + ",\"shots\":[" + string.Join(",", l.OrderByDescending(x => x.Key).Take(200).OrderBy(x => x.Key).Select(x => x.Value).ToArray()) + "]}";
        }

        // Das Tool ohne eigene Daten, zum Weitergeben an Mitspieler.
        static byte[] Package()
        {
            const string readme = "Raid Planner\r\n\r\n1. Unzip this folder anywhere, for example to your documents.\r\n2. Double-click \"Raid-Planer starten.cmd\". Windows may ask once whether to run it.\r\n   Nothing gets installed. The browser opens http://localhost:4780.\r\n3. Open the page \"Team\", enter your name and the invite code, click \"Join team\".\r\n4. In raid, press the screenshot key of Tarkov. Every screenshot updates your position.\r\n\r\nLogs and screenshots are found automatically. If not, set the folders under Settings.\r\nThe tool only reads files. It does not touch the game.\r\nKeep the browser tab open while you play. Closing the black window stops the tool.\r\n";
            using (var ms = new MemoryStream())
            {
                using (var z = new ZipArchive(ms, ZipArchiveMode.Create, true))
                {
                    Action<string, byte[]> add = (n, b) => { using (var s = z.CreateEntry("Raid Planner/" + n, CompressionLevel.Optimal).Open()) s.Write(b, 0, b.Length); };
                    foreach (var dir in new[] { "web", "server" })
                        foreach (var f in Directory.GetFiles(Path.Combine(root, dir))) add(dir + "/" + Path.GetFileName(f), File.ReadAllBytes(f));
                    foreach (var f in Directory.GetFiles(root, "*.cmd")) add(Path.GetFileName(f), File.ReadAllBytes(f));
                    add("READ ME.txt", Encoding.UTF8.GetBytes(readme));
                }
                return ms.ToArray();
            }
        }

        static byte[] Wiki(string title)
        {
            string key;
            using (var h = System.Security.Cryptography.SHA1.Create()) key = "wiki_" + BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(title))).Replace("-", "") + ".json";
            return Cached(key, "https://escapefromtarkov.fandom.com/api.php?action=parse&prop=text&redirects=1&format=json&formatversion=2&page=" + Uri.EscapeDataString(title), false, 24 * 7);
        }

        static byte[] Cached(string key, string url, bool force, int hours = 24)
        {
            string f = Path.Combine(data, "cache", key.Replace('/', '_'));
            object l;
            lock (locks) { if (!locks.TryGetValue(key, out l)) locks[key] = l = new object(); }
            lock (l)
            {
                bool have = File.Exists(f);
                if (have && !force && DateTime.UtcNow - File.GetLastWriteTimeUtc(f) < TimeSpan.FromHours(hours)) return File.ReadAllBytes(f);
                try
                {
                    byte[] b;
                    using (var c = new Client()) b = c.DownloadData(url);
                    if (b.Length < 50 || Encoding.ASCII.GetString(b, 0, 9) == "{\"error\":") throw new WebException("No usable response");
                    File.WriteAllBytes(f + ".tmp", b);
                    if (have) File.Delete(f);
                    File.Move(f + ".tmp", f);
                    return b;
                }
                catch (WebException) { if (have) return File.ReadAllBytes(f); throw; }
            }
        }

        static void Send(HttpListenerContext x, int code, string mime, byte[] b)
        {
            x.Response.StatusCode = code;
            x.Response.ContentType = mime;
            x.Response.Headers["Cache-Control"] = "no-cache";
            x.Response.Headers["X-Content-Type-Options"] = "nosniff";
            x.Response.ContentLength64 = b.Length;
            if (x.Request.HttpMethod != "HEAD") x.Response.OutputStream.Write(b, 0, b.Length);
        }
        static void SendJson(HttpListenerContext x, int code, string s) { Send(x, code, Mime[".json"], Encoding.UTF8.GetBytes(s)); }

        static string Body(HttpListenerContext x)
        {
            if (x.Request.ContentLength64 > 5000000) throw new InvalidDataException("zu gross");
            using (var r = new StreamReader(x.Request.InputStream, Encoding.UTF8)) return r.ReadToEnd();
        }

        static void Handle(HttpListenerContext x)
        {
            // RawUrl statt Url: HttpListener wertet %3F sonst als Beginn der Query.
            string p = Uri.UnescapeDataString(x.Request.RawUrl.Split('?')[0]);
            if (x.Request.HttpMethod == "POST")
            {
                // Fremde Webseiten duerfen nichts an den lokalen Server schicken.
                if (x.Request.Headers["Origin"] != origin || !(x.Request.ContentType ?? "").StartsWith("application/json")) { SendJson(x, 403, "{\"error\":\"origin\"}"); return; }
                if (p == "/api/state")
                {
                    string b = Body(x);
                    if (!b.StartsWith("{") || !b.EndsWith("}")) { SendJson(x, 400, "{\"error\":\"json\"}"); return; }
                    lock (stateLock)
                    {
                        string f = Path.Combine(data, "state.json");
                        // Zwei offene Tabs duerfen sich nicht gegenseitig ueberschreiben.
                        if (File.Exists(f))
                        {
                            var have = Rev.Match(File.ReadAllText(f)); var got = Rev.Match(b);
                            if (have.Success && (!got.Success || long.Parse(got.Groups[1].Value) != long.Parse(have.Groups[1].Value) + 1)) { SendJson(x, 409, "{\"error\":\"stale\"}"); return; }
                            AutoBackup();
                        }
                        File.WriteAllText(f + ".tmp", b, new UTF8Encoding(false));
                        if (File.Exists(f)) File.Replace(f + ".tmp", f, f + ".bak"); else File.Move(f + ".tmp", f);
                    }
                    SendJson(x, 200, "{\"ok\":true}"); return;
                }
                if (p == "/api/logdir")
                {
                    string d = Body(x).Trim().Trim('"').Replace("\\\\", "\\");
                    if (d.StartsWith(@"\\") || !Directory.Exists(d)) { SendJson(x, 400, "{\"error\":\"Folder not found\"}"); return; }
                    if (Directory.GetDirectories(d, "log_*").Length == 0 && Directory.Exists(Path.Combine(d, "Logs"))) d = Path.Combine(d, "Logs");
                    File.WriteAllText(Path.Combine(data, "logdir.txt"), d);
                    Logs.Dir = d;
                    SendJson(x, 200, "{\"ok\":true}"); return;
                }
                if (p == "/api/shotdir")
                {
                    string d = Body(x).Trim().Trim('"').Replace("\\\\", "\\");
                    if (d.StartsWith(@"\\") || !Directory.Exists(d)) { SendJson(x, 400, "{\"error\":\"Folder not found\"}"); return; }
                    // Neuer Ordner: Was dort schon liegt, wird nicht aufgeraeumt.
                    if (cleanSince != DateTime.MaxValue) SetClean(true);
                    File.WriteAllText(Path.Combine(data, "shotdir.txt"), d);
                    SendJson(x, 200, "{\"ok\":true}"); return;
                }
                if (p == "/api/shotclean")
                {
                    SetClean(Body(x).Trim() == "true");
                    SendJson(x, 200, "{\"ok\":true}"); return;
                }
                if (p == "/api/backup")
                {
                    string r = Body(x).Trim('"', ' '); if (!Regex.IsMatch(r, "^[a-z]{1,20}$")) { SendJson(x, 400, "{}"); return; }
                    lock (stateLock) Backup(r);
                    SendJson(x, 200, "{\"ok\":true}"); return;
                }
                if (p == "/api/backup-delete")
                {
                    string r = Body(x).Trim('"', ' '), bf = Path.Combine(BackupDir(), r);
                    if (!BackupName.IsMatch(r) || !File.Exists(bf)) { SendJson(x, 404, "{}"); return; }
                    File.Delete(bf); SendJson(x, 200, "{\"ok\":true}"); return;
                }
                SendJson(x, 404, "{}"); return;
            }
            if (p == "/api/package") { Send(x, 200, "application/zip", Package()); return; }
            if (p == "/api/pos") { SendJson(x, 200, Positions()); return; }
            if (p == "/api/backups")
            {
                SendJson(x, 200, "[" + string.Join(",", new DirectoryInfo(BackupDir()).GetFiles("*.json").Where(f => BackupName.IsMatch(f.Name)).OrderByDescending(f => f.Name).Select(f => "{\"n\":" + Json.Str(f.Name) + ",\"b\":" + f.Length + "}").ToArray()) + "]"); return;
            }
            if (p.StartsWith("/api/backup/"))
            {
                string n = p.Substring(12), bf = Path.Combine(BackupDir(), n);
                if (!BackupName.IsMatch(n) || !File.Exists(bf)) { SendJson(x, 404, "{}"); return; }
                Send(x, 200, Mime[".json"], File.ReadAllBytes(bf)); return;
            }
            // Nur auf Knopfdruck: oeffentliches Spielerprofil von tarkov.dev, nicht zwischengespeichert.
            if (p.StartsWith("/api/player/"))
            {
                string n = p.Substring(12);
                if (!PlayerName.IsMatch(n)) { SendJson(x, 404, "{}"); return; }
                using (var c = new Client()) Send(x, 200, Mime[".json"], c.DownloadData("https://players.tarkov.dev/" + n.Replace("regular/", "profile/") + ".json"));
                return;
            }
            if (p.StartsWith("/api/wiki/"))
            {
                string n = p.Substring(10);
                if (n.Length == 0 || n.Length > 150 || n.IndexOfAny(new[] { '/', '\\', '#', '|', '<', '>', '[', ']', '{', '}' }) >= 0) { SendJson(x, 404, "{}"); return; }
                Send(x, 200, Mime[".json"], Wiki(n)); return;
            }
            if (p == "/api/logs") { SendJson(x, 200, Logs.ToJson()); return; }
            if (p == "/api/btr") { SendJson(x, 200, Logs.BtrJson()); return; }
            if (p == "/api/state")
            {
                string f = Path.Combine(data, "state.json");
                lock (stateLock) SendJson(x, 200, File.Exists(f) ? File.ReadAllText(f) : "{}");
                return;
            }
            if (p.StartsWith("/api/data/"))
            {
                string n = p.Substring(10);
                if (!DataName.IsMatch(n)) { SendJson(x, 404, "{}"); return; }
                bool force = x.Request.QueryString["force"] == "1";
                byte[] b = Cached(n + ".json", "https://json.tarkov.dev/" + n, force);
                // Trotz Nachfrage nur der alte Stand: tarkov.dev war nicht erreichbar.
                if (force && DateTime.UtcNow - File.GetLastWriteTimeUtc(Path.Combine(data, "cache", (n + ".json").Replace('/', '_'))) > TimeSpan.FromMinutes(2)) x.Response.Headers["X-Stale"] = "1";
                Send(x, 200, Mime[".json"], b); return;
            }
            if (p.StartsWith("/api/svg/"))
            {
                string n = p.Substring(9);
                if (!SvgName.IsMatch(n)) { SendJson(x, 404, "{}"); return; }
                Send(x, 200, Mime[".svg"], Cached(n, "https://assets.tarkov.dev/maps/svg/" + n, false)); return;
            }
            if (p == "/") p = "/index.html";
            string full = Path.GetFullPath(Path.Combine(web, p.TrimStart('/').Replace('/', '\\')));
            string mime;
            if (!full.StartsWith(web + "\\") || !File.Exists(full) || !Mime.TryGetValue(Path.GetExtension(full), out mime)) { SendJson(x, 404, "{}"); return; }
            Send(x, 200, mime, File.ReadAllBytes(full));
        }

        public static void Run(string rootDir, int port)
        {
            root = rootDir.TrimEnd('\\'); web = Path.Combine(root, "web"); data = Path.Combine(root, "data");
            origin = "http://localhost:" + port;
            Directory.CreateDirectory(Path.Combine(data, "cache"));
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            ServicePointManager.DefaultConnectionLimit = 8;
            Logs.Dir = FindLogs();
            LoadClean();
            var l = new HttpListener();
            l.Prefixes.Add(origin + "/");
            l.Start();
            Console.WriteLine("Raid Planner is running at " + origin);
            Console.WriteLine("Logs: " + (Logs.Dir ?? "not found - please set the folder in the settings"));
            Console.WriteLine("Closing this window stops Raid Planner.");
            while (true)
            {
                var ctx = l.GetContext();
                ThreadPool.QueueUserWorkItem(o =>
                {
                    var x = (HttpListenerContext)o;
                    try { Handle(x); }
                    catch (Exception e)
                    {
                        Console.WriteLine(x.Request.Url.AbsolutePath + ": " + e.Message);
                        try { SendJson(x, 502, "{\"error\":" + Json.Str(e.Message) + "}"); } catch { }
                    }
                    finally { try { x.Response.Close(); } catch { } }
                }, ctx);
            }
        }
    }
}
