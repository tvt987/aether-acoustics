using Aether.Domain.Models;
using Aether.Domain.Services;
using Xunit;

namespace Aether.Api.Tests;

public sealed class RoomAcousticsDomainTests
{
    private readonly RoomAcousticsService _service = new();

    [Fact]
    public void StandingWaveFrequency_MatchesExactHelmholtzEquation()
    {
        double f100 = _service.ComputeStandingWaveFrequencyHz(1, 0, 0, 6.86, 5.0, 3.43);
        double f010 = _service.ComputeStandingWaveFrequencyHz(0, 1, 0, 6.86, 5.0, 3.43);
        double f001 = _service.ComputeStandingWaveFrequencyHz(0, 0, 1, 6.86, 5.0, 3.43);
        double f110 = _service.ComputeStandingWaveFrequencyHz(1, 1, 0, 6.0, 4.0, 3.0);

        Assert.Equal(25.0, f100, precision: 3);
        Assert.Equal(34.3, f010, precision: 3);
        Assert.Equal(50.0, f001, precision: 3);
        double expected110 = (343.0 / 2.0) * Math.Sqrt(1.0 / 36.0 + 1.0 / 16.0);
        Assert.Equal(expected110, f110, precision: 3);
    }

    [Fact]
    public void SchroederFrequency_FollowsExactSquareRootLaw()
    {
        double fs = _service.ComputeSchroederFrequencyHz(0.4, 100.0);
        double expected = Math.Round(2000.0 * Math.Sqrt(0.4 / 100.0), 1);
        Assert.Equal(expected, fs);
    }

    [Fact]
    public void SabineAndEyringRt60_MaintainEyringLessOrEqualSabineAcrossAllPresetsAndPanels()
    {
        string[] presets = ["bare-concrete", "timber-living-room", "treated-mastering-suite"];
        int[] panelCounts = [0, 4, 12];

        foreach (string preset in presets)
        {
            foreach (int count in panelCounts)
            {
                RoomAnalyzeResponse result = _service.Analyze(new RoomAnalyzeRequest(
                    LengthMeters: 5.6,
                    WidthMeters: 4.2,
                    HeightMeters: 2.9,
                    SurfacePreset: preset,
                    BassTraps: count,
                    BroadbandAbsorbers: count,
                    QrdDiffusers: Math.Min(count, 8)));

                Assert.Equal(6, result.Bands.Count);
                foreach (OctaveBandRt60Result band in result.Bands)
                {
                    Assert.True(band.BaselineEyringSec <= band.BaselineSabineSec);
                    Assert.True(band.TreatedEyringSec <= band.TreatedSabineSec);
                }
            }
        }
    }

    [Fact]
    public void AddingBassTraps_MonotonicallyDecreasesLowFrequencyRt60()
    {
        double prevSabine = double.PositiveInfinity;
        double prevEyring = double.PositiveInfinity;

        for (int traps = 0; traps <= 16; traps += 4)
        {
            RoomAnalyzeResponse res = _service.Analyze(new RoomAnalyzeRequest(
                LengthMeters: 5.6,
                WidthMeters: 4.2,
                HeightMeters: 2.9,
                SurfacePreset: "bare-concrete",
                BassTraps: traps));

            OctaveBandRt60Result band125 = res.Bands[0];
            Assert.True(band125.TreatedSabineSec < prevSabine);
            Assert.True(band125.TreatedEyringSec < prevEyring);
            prevSabine = band125.TreatedSabineSec;
            prevEyring = band125.TreatedEyringSec;
        }
    }

    [Fact]
    public void AddingBroadbandAndDiffusers_MonotonicallyDecreasesMidbandRt60()
    {
        double prevRt = double.PositiveInfinity;
        for (int n = 0; n <= 16; n += 4)
        {
            RoomAnalyzeResponse res = _service.Analyze(new RoomAnalyzeRequest(
                LengthMeters: 6.0,
                WidthMeters: 4.5,
                HeightMeters: 3.0,
                SurfacePreset: "timber-living-room",
                BroadbandAbsorbers: n,
                QrdDiffusers: n / 2));

            Assert.True(res.TreatedMidRt60Sec < prevRt);
            prevRt = res.TreatedMidRt60Sec;
        }
    }

    [Fact]
    public void SurfacePresets_OrderBaselineRt60FromConcreteToMastering()
    {
        RoomAnalyzeResponse concrete = _service.Analyze(new RoomAnalyzeRequest(5.8, 4.3, 3.0, "bare-concrete"));
        RoomAnalyzeResponse timber = _service.Analyze(new RoomAnalyzeRequest(5.8, 4.3, 3.0, "timber-living-room"));
        RoomAnalyzeResponse mastering = _service.Analyze(new RoomAnalyzeRequest(5.8, 4.3, 3.0, "treated-mastering-suite"));

        Assert.True(concrete.BaselineMidRt60Sec > timber.BaselineMidRt60Sec);
        Assert.True(timber.BaselineMidRt60Sec > mastering.BaselineMidRt60Sec);
    }

    [Fact]
    public void BoltAreaEvaluation_RewardsOptimalRatioAndPenalizesCube()
    {
        BoltAreaResult optimal = _service.EvaluateBoltArea(5.6, 4.2, 2.9);
        BoltAreaResult cube = _service.EvaluateBoltArea(3.5, 3.5, 3.5);

        Assert.True(optimal.InsideBoltArea);
        Assert.True(optimal.Score >= 85);
        Assert.Contains(optimal.Grade, new[] { "A+", "A" });
        Assert.False(optimal.DegenerateWarning);

        Assert.False(cube.InsideBoltArea);
        Assert.True(cube.DegenerateWarning);
        Assert.True(cube.Score < 45);
        Assert.Equal("D", cube.Grade);
    }

    [Fact]
    public void Analyze_ReturnsTop10ModesAnd3To5NegativeAutoEqFilters()
    {
        RoomAnalyzeResponse res = _service.Analyze(new RoomAnalyzeRequest(
            LengthMeters: 5.6,
            WidthMeters: 4.2,
            HeightMeters: 2.9,
            SurfacePreset: "timber-living-room",
            BassTraps: 4,
            BroadbandAbsorbers: 6,
            QrdDiffusers: 4));

        Assert.Equal(10, res.TopModes.Count);
        Assert.InRange(res.AutoEqFilters.Count, 3, 5);
        Assert.All(res.AutoEqFilters, f =>
        {
            Assert.Equal("peaking", f.Type);
            Assert.InRange(f.GainDb, -9.5, -2.0);
            Assert.InRange(f.Q, 4.0, 10.0);
        });
    }
}
