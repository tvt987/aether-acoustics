using Aether.Domain.Models;

namespace Aether.Domain.Services;

public interface IRoomAcousticsService
{
    RoomAnalyzeResponse Analyze(RoomAnalyzeRequest request);
    double ComputeStandingWaveFrequencyHz(int nx, int ny, int nz, double lengthM, double widthM, double heightM);
    double ComputeSchroederFrequencyHz(double rt60Sec, double volumeM3);
    BoltAreaResult EvaluateBoltArea(double lengthM, double widthM, double heightM);
}

public sealed class RoomAcousticsService : IRoomAcousticsService
{
    public const double SpeedOfSoundMs = 343.0;
    public const double MasteringRt60MinSec = 0.25;
    public const double MasteringRt60MaxSec = 0.45;

    private static readonly (string Key, int FreqHz)[] OctaveBands =
    [
        ("125Hz", 125),
        ("250Hz", 250),
        ("500Hz", 500),
        ("1kHz", 1000),
        ("2kHz", 2000),
        ("4kHz", 4000)
    ];

    private static readonly Dictionary<string, double[]> SurfacePresets = new(StringComparer.OrdinalIgnoreCase)
    {
        ["bare-concrete"] = [0.02, 0.03, 0.04, 0.05, 0.06, 0.08],
        ["timber-living-room"] = [0.16, 0.15, 0.18, 0.22, 0.26, 0.28],
        ["treated-mastering-suite"] = [0.34, 0.44, 0.52, 0.56, 0.54, 0.50]
    };

    private static readonly double[] BassTrapSabins = [1.35, 1.15, 0.85, 0.55, 0.40, 0.35];
    private static readonly double[] BroadbandSabins = [0.25, 0.62, 0.88, 0.94, 0.92, 0.86];
    private static readonly double[] QrdDiffuserSabins = [0.12, 0.18, 0.26, 0.24, 0.18, 0.14];

    private static readonly (double X, double Y)[] BoltPolygon =
    [
        (1.15, 1.38),
        (1.15, 1.56),
        (1.28, 1.88),
        (1.42, 2.33),
        (1.62, 2.33),
        (1.90, 2.50),
        (1.90, 2.00),
        (1.60, 1.65),
        (1.38, 1.46)
    ];

    public static bool IsSupportedPreset(string? preset) =>
        !string.IsNullOrWhiteSpace(preset) && SurfacePresets.ContainsKey(preset.Trim());

    public RoomAnalyzeResponse Analyze(RoomAnalyzeRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        string presetKey = request.SurfacePreset.Trim().ToLowerInvariant();
        if (!SurfacePresets.TryGetValue(presetKey, out double[]? alphas))
        {
            throw new ArgumentException(
                $"Unsupported surface preset '{request.SurfacePreset}'. Expected: bare-concrete, timber-living-room, or treated-mastering-suite.",
                nameof(request));
        }

        double l = request.LengthMeters;
        double w = request.WidthMeters;
        double h = request.HeightMeters;

        double volume = l * w * h;
        double surfaceArea = 2.0 * (l * w + l * h + w * h);

        var bands = new List<OctaveBandRt60Result>(OctaveBands.Length);
        for (int i = 0; i < OctaveBands.Length; i++)
        {
            double baseAlpha = Math.Clamp(alphas[i], 0.01, 0.96);
            double baseSabins = surfaceArea * baseAlpha;
            double panelSabins =
                request.BassTraps * BassTrapSabins[i] +
                request.BroadbandAbsorbers * BroadbandSabins[i] +
                request.QrdDiffusers * QrdDiffuserSabins[i];

            double baselineSabine = (0.161 * volume) / baseSabins;
            double baselineEyring = (0.161 * volume) / (-surfaceArea * Math.Log(1.0 - baseAlpha));

            double treatedSabins = baseSabins + panelSabins;
            double treatedSabine = (0.161 * volume) / treatedSabins;

            double treatedAlpha = 1.0 - (1.0 - baseAlpha) * Math.Exp(-panelSabins / surfaceArea);
            double treatedEyringDenom = -surfaceArea * Math.Log(1.0 - baseAlpha) + panelSabins;
            double treatedEyring = (0.161 * volume) / treatedEyringDenom;

            double roundedEyring = Math.Round(treatedEyring, 3, MidpointRounding.AwayFromZero);
            bool inTarget = roundedEyring >= MasteringRt60MinSec && roundedEyring <= MasteringRt60MaxSec;

            bands.Add(new OctaveBandRt60Result(
                Band: OctaveBands[i].Key,
                FreqHz: OctaveBands[i].FreqHz,
                BaselineAlpha: Math.Round(baseAlpha, 3, MidpointRounding.AwayFromZero),
                TreatedAlpha: Math.Round(treatedAlpha, 3, MidpointRounding.AwayFromZero),
                BaselineSabineSec: Math.Round(baselineSabine, 3, MidpointRounding.AwayFromZero),
                BaselineEyringSec: Math.Round(baselineEyring, 3, MidpointRounding.AwayFromZero),
                TreatedSabineSec: Math.Round(treatedSabine, 3, MidpointRounding.AwayFromZero),
                TreatedEyringSec: roundedEyring,
                InMasteringTarget: inTarget));
        }

        double baselineMidRt60 = Math.Round((bands[2].BaselineEyringSec + bands[3].BaselineEyringSec) / 2.0, 3, MidpointRounding.AwayFromZero);
        double treatedMidRt60 = Math.Round((bands[2].TreatedEyringSec + bands[3].TreatedEyringSec) / 2.0, 3, MidpointRounding.AwayFromZero);
        double reductionPct = baselineMidRt60 > 0
            ? Math.Round(Math.Max(0.0, (baselineMidRt60 - treatedMidRt60) / baselineMidRt60 * 100.0), 1, MidpointRounding.AwayFromZero)
            : 0.0;

        int bandsInTarget = bands.Count(b => b.InMasteringTarget);
        double baselineSchroeder = ComputeSchroederFrequencyHz(baselineMidRt60, volume);
        double treatedSchroeder = ComputeSchroederFrequencyHz(treatedMidRt60, volume);
        BoltAreaResult bolt = EvaluateBoltArea(l, w, h);

        List<StandingWaveModeResult> allModes = ComputeModes(l, w, h, bands[0].TreatedAlpha, bands[1].TreatedAlpha);
        List<StandingWaveModeResult> topModes = allModes
            .OrderByDescending(m => m.ExcessDb)
            .ThenBy(m => m.FreqHz)
            .ThenByDescending(m => m.Nx)
            .ThenByDescending(m => m.Ny)
            .ThenByDescending(m => m.Nz)
            .Take(10)
            .ToList();

        List<AutoEqFilterResult> autoEq = GenerateAutoEqFilters(allModes, treatedSchroeder);

        return new RoomAnalyzeResponse(
            LengthMeters: Math.Round(l, 2, MidpointRounding.AwayFromZero),
            WidthMeters: Math.Round(w, 2, MidpointRounding.AwayFromZero),
            HeightMeters: Math.Round(h, 2, MidpointRounding.AwayFromZero),
            SurfacePreset: presetKey,
            BassTraps: request.BassTraps,
            BroadbandAbsorbers: request.BroadbandAbsorbers,
            QrdDiffusers: request.QrdDiffusers,
            VolumeM3: Math.Round(volume, 2, MidpointRounding.AwayFromZero),
            SurfaceAreaM2: Math.Round(surfaceArea, 2, MidpointRounding.AwayFromZero),
            Bands: bands,
            BaselineMidRt60Sec: baselineMidRt60,
            TreatedMidRt60Sec: treatedMidRt60,
            Rt60ReductionPct: reductionPct,
            BandsInMasteringTarget: bandsInTarget,
            BaselineSchroederHz: baselineSchroeder,
            SchroederFrequencyHz: treatedSchroeder,
            Bolt: bolt,
            TopModes: topModes,
            AutoEqFilters: autoEq);
    }

    public double ComputeStandingWaveFrequencyHz(int nx, int ny, int nz, double lengthM, double widthM, double heightM)
    {
        double tx = nx / lengthM;
        double ty = ny / widthM;
        double tz = nz / heightM;
        return (SpeedOfSoundMs / 2.0) * Math.Sqrt(tx * tx + ty * ty + tz * tz);
    }

    public double ComputeSchroederFrequencyHz(double rt60Sec, double volumeM3)
    {
        double safeRt = Math.Max(0.05, rt60Sec);
        double safeVol = Math.Max(1.0, volumeM3);
        return Math.Round(2000.0 * Math.Sqrt(safeRt / safeVol), 1, MidpointRounding.AwayFromZero);
    }

    public BoltAreaResult EvaluateBoltArea(double lengthM, double widthM, double heightM)
    {
        double shortH = Math.Min(lengthM, widthM);
        double longH = Math.Max(lengthM, widthM);
        double r1 = shortH / heightM;
        double r2 = longH / heightM;

        bool inside = PointInPolygon(r1, r2, BoltPolygon);

        double degeneracyPenalty = 0.0;
        if (Math.Abs(r1 - 1.0) < 0.08) degeneracyPenalty += 22.0;
        if (Math.Abs(r2 - r1) < 0.08) degeneracyPenalty += 24.0;
        if (Math.Abs(r2 - 2.0) < 0.07) degeneracyPenalty += 12.0;
        if (Math.Abs(r2 - 2.0 * r1) < 0.10) degeneracyPenalty += 14.0;
        if (Math.Abs(r1 - 2.0) < 0.07) degeneracyPenalty += 10.0;

        double rawScore;
        if (inside)
        {
            double dx = (r1 - 1.46) / 0.45;
            double dy = (r2 - 1.88) / 0.55;
            double distCentroid = Math.Sqrt(dx * dx + dy * dy);
            rawScore = 98.0 - Math.Min(10.0, distCentroid * 8.5) - degeneracyPenalty * 0.4;
        }
        else
        {
            double edgeDist = MinDistanceToPolygon(r1, r2, BoltPolygon);
            rawScore = 82.0 - edgeDist * 62.0 - degeneracyPenalty;
        }

        int score = (int)Math.Round(Math.Clamp(rawScore, 12.0, 99.0), MidpointRounding.AwayFromZero);
        string grade = score switch
        {
            >= 90 => "A+",
            >= 80 => "A",
            >= 65 => "B",
            >= 45 => "C",
            _ => "D"
        };

        double r1Rounded = Math.Round(r1, 2, MidpointRounding.AwayFromZero);
        double r2Rounded = Math.Round(r2, 2, MidpointRounding.AwayFromZero);

        return new BoltAreaResult(
            RatioWidthToHeight: r1Rounded,
            RatioLengthToHeight: r2Rounded,
            RatioLabel: FormattableString.Invariant($"1 : {r1Rounded:F2} : {r2Rounded:F2}"),
            InsideBoltArea: inside,
            Score: score,
            Grade: grade,
            DegenerateWarning: degeneracyPenalty >= 20.0);
    }

    private List<StandingWaveModeResult> ComputeModes(
        double lengthM,
        double widthM,
        double heightM,
        double alpha125,
        double alpha250)
    {
        var raw = new List<(int Nx, int Ny, int Nz, string Type, double FreqHz, int Order)>();

        for (int nx = 0; nx <= 4; nx++)
        {
            for (int ny = 0; ny <= 4; ny++)
            {
                for (int nz = 0; nz <= 4; nz++)
                {
                    int nonZero = (nx > 0 ? 1 : 0) + (ny > 0 ? 1 : 0) + (nz > 0 ? 1 : 0);
                    if (nonZero is not (1 or 2))
                    {
                        continue;
                    }

                    double freq = ComputeStandingWaveFrequencyHz(nx, ny, nz, lengthM, widthM, heightM);
                    int order = nx + ny + nz;
                    if (freq <= 300.0 || order == 1)
                    {
                        raw.Add((
                            nx,
                            ny,
                            nz,
                            nonZero == 1 ? "axial" : "tangential",
                            Math.Round(freq, 1, MidpointRounding.AwayFromZero),
                            order));
                    }
                }
            }
        }

        raw.Sort((a, b) =>
        {
            int cmp = a.FreqHz.CompareTo(b.FreqHz);
            if (cmp != 0) return cmp;
            cmp = a.Order.CompareTo(b.Order);
            if (cmp != 0) return cmp;
            cmp = b.Nx.CompareTo(a.Nx);
            if (cmp != 0) return cmp;
            cmp = b.Ny.CompareTo(a.Ny);
            return cmp != 0 ? cmp : b.Nz.CompareTo(a.Nz);
        });

        var result = new List<StandingWaveModeResult>(raw.Count);
        for (int i = 0; i < raw.Count; i++)
        {
            var m = raw[i];
            int neighbors = 0;
            for (int j = 0; j < raw.Count; j++)
            {
                if (i == j) continue;
                double delta = Math.Abs(raw[j].FreqHz - m.FreqHz) / Math.Max(1.0, m.FreqHz);
                if (delta <= 0.04) neighbors++;
            }

            double typeWeight = m.Type == "axial" ? 1.0 : 0.58;
            double harmonicDecay = m.Type == "axial"
                ? 1.0 / (1.0 + 0.17 * (m.Order - 1))
                : 1.0 / (1.0 + 0.22 * Math.Max(0, m.Order - 2));

            double t = Math.Clamp((m.FreqHz - 60.0) / 190.0, 0.0, 1.0);
            double localAlpha = alpha125 * (1.0 - t) + alpha250 * t;
            double dampingScale = Math.Clamp(1.25 - localAlpha * 0.82, 0.42, 1.24);

            double clusterBoost = Math.Min(4.2, neighbors * 1.45);
            double excessDb = Math.Round(
                Math.Clamp(9.4 * typeWeight * harmonicDecay * dampingScale + clusterBoost, 2.0, 14.5),
                1,
                MidpointRounding.AwayFromZero);

            var axisParts = new List<string>(2);
            if (m.Nx > 0) axisParts.Add($"L{m.Nx}");
            if (m.Ny > 0) axisParts.Add($"W{m.Ny}");
            if (m.Nz > 0) axisParts.Add($"H{m.Nz}");

            result.Add(new StandingWaveModeResult(
                Nx: m.Nx,
                Ny: m.Ny,
                Nz: m.Nz,
                Label: $"({m.Nx},{m.Ny},{m.Nz})",
                Type: m.Type,
                AxisLabel: string.Join('+', axisParts),
                FreqHz: m.FreqHz,
                Order: m.Order,
                ExcessDb: excessDb,
                Clustered: neighbors > 0));
        }

        return result;
    }

    private static List<AutoEqFilterResult> GenerateAutoEqFilters(
        IReadOnlyList<StandingWaveModeResult> modes,
        double schroederFreqHz)
    {
        double ceiling = Math.Max(schroederFreqHz * 1.15, 185.0);
        List<StandingWaveModeResult> candidates = modes
            .Where(m => m.FreqHz <= ceiling)
            .OrderByDescending(m => m.ExcessDb + (m.Type == "axial" ? 1.8 : 0.0))
            .ThenBy(m => m.FreqHz)
            .ThenByDescending(m => m.Nx)
            .ThenByDescending(m => m.Ny)
            .ThenByDescending(m => m.Nz)
            .ToList();

        List<StandingWaveModeResult> pool = candidates.Count >= 3
            ? candidates
            : modes
                .OrderByDescending(m => m.ExcessDb)
                .ThenBy(m => m.FreqHz)
                .ThenByDescending(m => m.Nx)
                .ThenByDescending(m => m.Ny)
                .ThenByDescending(m => m.Nz)
                .ToList();

        var selected = new List<StandingWaveModeResult>(5);
        foreach (var candidate in pool)
        {
            if (selected.Count >= 5) break;
            bool tooClose = selected.Any(existing =>
                Math.Abs(existing.FreqHz - candidate.FreqHz) / Math.Min(existing.FreqHz, candidate.FreqHz) < 0.14);
            if (!tooClose)
            {
                selected.Add(candidate);
            }
        }

        if (selected.Count < 3)
        {
            foreach (var candidate in pool)
            {
                if (selected.Count >= 3) break;
                if (!selected.Contains(candidate))
                {
                    selected.Add(candidate);
                }
            }
        }

        selected.Sort((a, b) =>
        {
            int cmp = a.FreqHz.CompareTo(b.FreqHz);
            if (cmp != 0) return cmp;
            cmp = b.Nx.CompareTo(a.Nx);
            if (cmp != 0) return cmp;
            cmp = b.Ny.CompareTo(a.Ny);
            return cmp != 0 ? cmp : b.Nz.CompareTo(a.Nz);
        });

        var filters = new List<AutoEqFilterResult>(selected.Count);
        for (int i = 0; i < selected.Count; i++)
        {
            var mode = selected[i];
            double cutDb = -Math.Round(Math.Clamp(mode.ExcessDb * 0.68, 2.0, 9.5), 1, MidpointRounding.AwayFromZero);
            double q = Math.Round(
                Math.Clamp(
                    (mode.Type == "axial" ? 6.4 : 5.2) +
                    (mode.Clustered ? -0.9 : 1.1) +
                    (mode.ExcessDb > 9.5 ? 0.8 : 0.0),
                    4.0,
                    10.0),
                2,
                MidpointRounding.AwayFromZero);

            filters.Add(new AutoEqFilterResult(
                Id: $"room-eq-{i + 1}",
                Type: "peaking",
                FreqHz: mode.FreqHz,
                GainDb: cutDb,
                Q: q,
                TargetModeLabel: $"{mode.Label} {mode.AxisLabel}",
                TargetModeType: mode.Type));
        }

        return filters;
    }

    private static bool PointInPolygon(double px, double py, (double X, double Y)[] polygon)
    {
        bool inside = false;
        for (int i = 0, j = polygon.Length - 1; i < polygon.Length; j = i++)
        {
            double xi = polygon[i].X;
            double yi = polygon[i].Y;
            double xj = polygon[j].X;
            double yj = polygon[j].Y;

            bool intersect = (yi > py) != (yj > py) &&
                px < (xj - xi) * (py - yi) / (yj - yi + 1e-12) + xi;
            if (intersect)
            {
                inside = !inside;
            }
        }
        return inside;
    }

    private static double DistancePointToSegment(
        double px, double py, double x1, double y1, double x2, double y2)
    {
        double dx = x2 - x1;
        double dy = y2 - y1;
        double lenSq = dx * dx + dy * dy;
        if (lenSq < 1e-12)
        {
            return Math.Sqrt((px - x1) * (px - x1) + (py - y1) * (py - y1));
        }
        double t = Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0.0, 1.0);
        double projX = x1 + t * dx;
        double projY = y1 + t * dy;
        return Math.Sqrt((px - projX) * (px - projX) + (py - projY) * (py - projY));
    }

    private static double MinDistanceToPolygon(double px, double py, (double X, double Y)[] polygon)
    {
        double minDist = double.PositiveInfinity;
        for (int i = 0; i < polygon.Length; i++)
        {
            var a = polygon[i];
            var b = polygon[(i + 1) % polygon.Length];
            double d = DistancePointToSegment(px, py, a.X, a.Y, b.X, b.Y);
            if (d < minDist) minDist = d;
        }
        return minDist;
    }
}
