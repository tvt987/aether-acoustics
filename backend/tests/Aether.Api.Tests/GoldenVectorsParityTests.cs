using System.Text.Json;
using Aether.Domain.Models;
using Aether.Domain.Services;
using Xunit;

namespace Aether.Api.Tests;

public sealed class GoldenVectorsParityTests
{
    private readonly RoomAcousticsService _acoustics = new();
    private readonly BiquadDspService _biquad = new();

    private static string ResolveGoldenVectorsPath()
    {
        DirectoryInfo? dir = new(AppContext.BaseDirectory);
        while (dir is not null)
        {
            string candidate = Path.Combine(dir.FullName, "tests", "golden_vectors.json");
            if (File.Exists(candidate))
            {
                return candidate;
            }
            dir = dir.Parent;
        }
        throw new FileNotFoundException("Could not locate shared tests/golden_vectors.json from test base directory.");
    }

    private static JsonDocument LoadGoldenDocument() =>
        JsonDocument.Parse(File.ReadAllText(ResolveGoldenVectorsPath()));

    [Fact]
    public void PhysicalConstants_AndIso31Bands_MatchGoldenVectors()
    {
        using JsonDocument doc = LoadGoldenDocument();
        JsonElement constants = doc.RootElement.GetProperty("constants");

        Assert.Equal(RoomAcousticsService.SpeedOfSoundMs, constants.GetProperty("speedOfSoundMs").GetDouble());
        Assert.Equal(RoomAcousticsService.MasteringRt60MinSec, constants.GetProperty("masteringRt60MinSec").GetDouble());
        Assert.Equal(RoomAcousticsService.MasteringRt60MaxSec, constants.GetProperty("masteringRt60MaxSec").GetDouble());

        double[] expectedFreqs = constants
            .GetProperty("isoThirdOctaveFreqsHz")
            .EnumerateArray()
            .Select(e => e.GetDouble())
            .ToArray();

        Assert.Equal(31, expectedFreqs.Length);
        Assert.Equal(expectedFreqs, BiquadDspService.IsoThirdOctaveFrequenciesHz);
    }

    [Fact]
    public void HelmholtzModes_Schroeder_AndBoltArea_MatchGoldenVectorsExact()
    {
        using JsonDocument doc = LoadGoldenDocument();

        foreach (JsonElement hc in doc.RootElement.GetProperty("helmholtzCases").EnumerateArray())
        {
            double actual = _acoustics.ComputeStandingWaveFrequencyHz(
                hc.GetProperty("nx").GetInt32(),
                hc.GetProperty("ny").GetInt32(),
                hc.GetProperty("nz").GetInt32(),
                hc.GetProperty("lengthM").GetDouble(),
                hc.GetProperty("widthM").GetDouble(),
                hc.GetProperty("heightM").GetDouble());

            Assert.Equal(hc.GetProperty("expectedFreqHz").GetDouble(), actual, precision: 6);
        }

        foreach (JsonElement sc in doc.RootElement.GetProperty("schroederCases").EnumerateArray())
        {
            double actual = _acoustics.ComputeSchroederFrequencyHz(
                sc.GetProperty("rt60Sec").GetDouble(),
                sc.GetProperty("volumeM3").GetDouble());

            Assert.Equal(sc.GetProperty("expectedSchroederHz").GetDouble(), actual);
        }

        foreach (JsonElement bc in doc.RootElement.GetProperty("boltCases").EnumerateArray())
        {
            BoltAreaResult actual = _acoustics.EvaluateBoltArea(
                bc.GetProperty("lengthM").GetDouble(),
                bc.GetProperty("widthM").GetDouble(),
                bc.GetProperty("heightM").GetDouble());

            JsonElement exp = bc.GetProperty("expected");
            Assert.Equal(exp.GetProperty("ratioWidthToHeight").GetDouble(), actual.RatioWidthToHeight);
            Assert.Equal(exp.GetProperty("ratioLengthToHeight").GetDouble(), actual.RatioLengthToHeight);
            Assert.Equal(exp.GetProperty("ratioLabel").GetString(), actual.RatioLabel);
            Assert.Equal(exp.GetProperty("insideBoltArea").GetBoolean(), actual.InsideBoltArea);
            Assert.Equal(exp.GetProperty("score").GetInt32(), actual.Score);
            Assert.Equal(exp.GetProperty("grade").GetString(), actual.Grade);
            Assert.Equal(exp.GetProperty("degenerateWarning").GetBoolean(), actual.DegenerateWarning);
        }
    }

    [Fact]
    public void RoomAnalysis_SabineEyring6Octave_TopModes_AndAutoEq_MatchGoldenVectorsExact()
    {
        using JsonDocument doc = LoadGoldenDocument();

        foreach (JsonElement rc in doc.RootElement.GetProperty("roomAnalysisCases").EnumerateArray())
        {
            JsonElement inp = rc.GetProperty("input");
            JsonElement dims = inp.GetProperty("dimensions");
            JsonElement treat = inp.GetProperty("treatment");

            RoomAnalyzeResponse actual = _acoustics.Analyze(new RoomAnalyzeRequest(
                LengthMeters: dims.GetProperty("lengthM").GetDouble(),
                WidthMeters: dims.GetProperty("widthM").GetDouble(),
                HeightMeters: dims.GetProperty("heightM").GetDouble(),
                SurfacePreset: inp.GetProperty("surfacePreset").GetString()!,
                BassTraps: treat.GetProperty("bassTraps").GetInt32(),
                BroadbandAbsorbers: treat.GetProperty("broadbandAbsorbers").GetInt32(),
                QrdDiffusers: treat.GetProperty("qrdDiffusers").GetInt32()));

            JsonElement exp = rc.GetProperty("expected");
            Assert.Equal(exp.GetProperty("volumeM3").GetDouble(), actual.VolumeM3);
            Assert.Equal(exp.GetProperty("surfaceAreaM2").GetDouble(), actual.SurfaceAreaM2);
            Assert.Equal(exp.GetProperty("baselineMidRt60Sec").GetDouble(), actual.BaselineMidRt60Sec);
            Assert.Equal(exp.GetProperty("treatedMidRt60Sec").GetDouble(), actual.TreatedMidRt60Sec);
            Assert.Equal(exp.GetProperty("rt60ReductionPct").GetDouble(), actual.Rt60ReductionPct);
            Assert.Equal(exp.GetProperty("bandsInMasteringTarget").GetInt32(), actual.BandsInMasteringTarget);
            Assert.Equal(exp.GetProperty("baselineSchroederHz").GetDouble(), actual.BaselineSchroederHz);
            Assert.Equal(exp.GetProperty("schroederFreqHz").GetDouble(), actual.SchroederFrequencyHz);

            JsonElement[] expBands = exp.GetProperty("bands").EnumerateArray().ToArray();
            Assert.Equal(expBands.Length, actual.Bands.Count);
            for (int i = 0; i < expBands.Length; i++)
            {
                OctaveBandRt60Result ab = actual.Bands[i];
                JsonElement eb = expBands[i];
                Assert.Equal(eb.GetProperty("band").GetString(), ab.Band);
                Assert.Equal(eb.GetProperty("freqHz").GetInt32(), ab.FreqHz);
                Assert.Equal(eb.GetProperty("baselineAlpha").GetDouble(), ab.BaselineAlpha);
                Assert.Equal(eb.GetProperty("treatedAlpha").GetDouble(), ab.TreatedAlpha);
                Assert.Equal(eb.GetProperty("baselineSabineSec").GetDouble(), ab.BaselineSabineSec);
                Assert.Equal(eb.GetProperty("baselineEyringSec").GetDouble(), ab.BaselineEyringSec);
                Assert.Equal(eb.GetProperty("treatedSabineSec").GetDouble(), ab.TreatedSabineSec);
                Assert.Equal(eb.GetProperty("treatedEyringSec").GetDouble(), ab.TreatedEyringSec);
                Assert.Equal(eb.GetProperty("inMasteringTarget").GetBoolean(), ab.InMasteringTarget);
                Assert.True(ab.BaselineEyringSec <= ab.BaselineSabineSec);
                Assert.True(ab.TreatedEyringSec <= ab.TreatedSabineSec);
            }

            JsonElement[] expModes = exp.GetProperty("topModes").EnumerateArray().ToArray();
            Assert.Equal(expModes.Length, actual.TopModes.Count);
            for (int i = 0; i < expModes.Length; i++)
            {
                StandingWaveModeResult am = actual.TopModes[i];
                JsonElement em = expModes[i];
                Assert.Equal(em.GetProperty("label").GetString(), am.Label);
                Assert.Equal(em.GetProperty("type").GetString(), am.Type);
                Assert.Equal(em.GetProperty("axisLabel").GetString(), am.AxisLabel);
                Assert.Equal(em.GetProperty("freqHz").GetDouble(), am.FreqHz);
                Assert.Equal(em.GetProperty("excessDb").GetDouble(), am.ExcessDb);
                Assert.Equal(em.GetProperty("clustered").GetBoolean(), am.Clustered);
            }

            JsonElement[] expEq = exp.GetProperty("autoEqFilters").EnumerateArray().ToArray();
            Assert.Equal(expEq.Length, actual.AutoEqFilters.Count);
            for (int i = 0; i < expEq.Length; i++)
            {
                AutoEqFilterResult af = actual.AutoEqFilters[i];
                JsonElement ef = expEq[i];
                Assert.Equal(ef.GetProperty("id").GetString(), af.Id);
                Assert.Equal(ef.GetProperty("type").GetString(), af.Type);
                Assert.Equal(ef.GetProperty("freqHz").GetDouble(), af.FreqHz);
                Assert.Equal(ef.GetProperty("gainDb").GetDouble(), af.GainDb);
                Assert.Equal(ef.GetProperty("q").GetDouble(), af.Q);
                Assert.Equal(ef.GetProperty("targetModeLabel").GetString(), af.TargetModeLabel);
            }
        }

        // Strict single-panel step monotonicity across Bass Traps, Broadband Absorbers, and QRD Diffusers
        for (int panelKind = 0; panelKind < 3; panelKind++)
        {
            double prevSabine = double.PositiveInfinity;
            double prevEyring = double.PositiveInfinity;
            for (int count = 0; count <= 12; count++)
            {
                RoomAnalyzeResponse stepRes = _acoustics.Analyze(new RoomAnalyzeRequest(
                    LengthMeters: 5.6,
                    WidthMeters: 4.2,
                    HeightMeters: 2.9,
                    SurfacePreset: "bare-concrete",
                    BassTraps: panelKind == 0 ? count : 0,
                    BroadbandAbsorbers: panelKind == 1 ? count : 0,
                    QrdDiffusers: panelKind == 2 ? count : 0));

                OctaveBandRt60Result b500 = stepRes.Bands[2];
                Assert.True(b500.TreatedEyringSec <= b500.TreatedSabineSec);
                Assert.True(b500.TreatedSabineSec < prevSabine);
                Assert.True(b500.TreatedEyringSec < prevEyring);
                prevSabine = b500.TreatedSabineSec;
                prevEyring = b500.TreatedEyringSec;
            }
        }
    }

    [Fact]
    public void RbjBiquadCascade_31BandResponse_AndJuryStability_MatchGoldenVectorsExact()
    {
        using JsonDocument doc = LoadGoldenDocument();

        foreach (JsonElement bc in doc.RootElement.GetProperty("biquadCascadeCases").EnumerateArray())
        {
            int sampleRate = bc.GetProperty("sampleRateHz").GetInt32();
            List<BiquadFilterSpec> specs = bc
                .GetProperty("filters")
                .EnumerateArray()
                .Select(f => new BiquadFilterSpec(
                    Type: f.GetProperty("type").GetString()!,
                    FrequencyHz: f.GetProperty("freqHz").GetDouble(),
                    GainDb: f.GetProperty("gainDb").GetDouble(),
                    Q: f.GetProperty("q").GetDouble()))
                .ToList();

            BiquadResponseResult res = _biquad.ComputeCascadeResponse(new BiquadResponseRequest(specs, sampleRate));

            JsonElement[] expCoeffs = bc.GetProperty("expectedCoefficients").EnumerateArray().ToArray();
            Assert.Equal(expCoeffs.Length, res.Coefficients.Count);
            for (int i = 0; i < expCoeffs.Length; i++)
            {
                BiquadCoefficientsResult c = res.Coefficients[i];
                JsonElement ec = expCoeffs[i];
                Assert.Equal(ec.GetProperty("b0").GetDouble(), c.B0, precision: 6);
                Assert.Equal(ec.GetProperty("b1").GetDouble(), c.B1, precision: 6);
                Assert.Equal(ec.GetProperty("b2").GetDouble(), c.B2, precision: 6);
                Assert.Equal(ec.GetProperty("a1").GetDouble(), c.A1, precision: 6);
                Assert.Equal(ec.GetProperty("a2").GetDouble(), c.A2, precision: 6);

                // Jury discrete-time 2nd-order IIR stability invariant
                bool juryStable = Math.Abs(c.A2) < 1.0 && Math.Abs(c.A1) < 1.0 + c.A2;
                Assert.True(juryStable);
                Assert.Equal(ec.GetProperty("juryStable").GetBoolean(), juryStable);
            }

            JsonElement[] expPoints = bc.GetProperty("expectedPoints").EnumerateArray().ToArray();
            Assert.Equal(31, res.Points.Count);
            Assert.Equal(expPoints.Length, res.Points.Count);
            for (int i = 0; i < expPoints.Length; i++)
            {
                BiquadFrequencyPoint ap = res.Points[i];
                JsonElement ep = expPoints[i];
                Assert.Equal(ep.GetProperty("freqHz").GetDouble(), ap.FrequencyHz);
                Assert.Equal(ep.GetProperty("magnitudeDb").GetDouble(), ap.MagnitudeDb);
                Assert.Equal(ep.GetProperty("phaseDeg").GetDouble(), ap.PhaseDeg);
            }
        }
    }
}
