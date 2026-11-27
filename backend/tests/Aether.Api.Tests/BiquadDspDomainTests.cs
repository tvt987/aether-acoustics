using Aether.Domain.Models;
using Aether.Domain.Services;
using Xunit;

namespace Aether.Api.Tests;

public sealed class BiquadDspDomainTests
{
    private readonly BiquadDspService _dsp = new();

    [Fact]
    public void PeakingFilter_ProducesExactCenterGainAndUnityAwayFromCenter()
    {
        BiquadResponseResult res = _dsp.ComputeCascadeResponse(new BiquadResponseRequest(
            Filters: [new BiquadFilterSpec("peaking", 1000.0, -6.0, 5.0)],
            SampleRateHz: 48000));

        Assert.Equal(31, res.Points.Count);
        BiquadFrequencyPoint at1k = res.Points.Single(p => Math.Abs(p.FrequencyHz - 1000.0) < 0.1);
        BiquadFrequencyPoint at31 = res.Points.Single(p => Math.Abs(p.FrequencyHz - 31.5) < 0.1);
        BiquadFrequencyPoint at16k = res.Points.Single(p => Math.Abs(p.FrequencyHz - 16000.0) < 0.1);

        Assert.InRange(at1k.MagnitudeDb, -6.05, -5.95);
        Assert.InRange(at31.MagnitudeDb, -0.1, 0.1);
        Assert.InRange(at16k.MagnitudeDb, -0.1, 0.1);
    }

    [Fact]
    public void PeakingBoost_ProducesExactPositiveCenterGain()
    {
        BiquadResponseResult res = _dsp.ComputeCascadeResponse(new BiquadResponseRequest(
            Filters: [new BiquadFilterSpec("peaking", 250.0, 6.0, 4.0)],
            SampleRateHz: 48000));

        BiquadFrequencyPoint at250 = res.Points.Single(p => Math.Abs(p.FrequencyHz - 250.0) < 0.1);
        Assert.InRange(at250.MagnitudeDb, 5.95, 6.05);
        Assert.InRange(res.PeakBoostDb, 5.95, 6.05);
    }

    [Fact]
    public void LowShelfAndHighShelf_ApplyExpectedBandEdgeGain()
    {
        BiquadResponseResult low = _dsp.ComputeCascadeResponse(new BiquadResponseRequest(
            Filters: [new BiquadFilterSpec("lowshelf", 200.0, 6.0, 0.707)],
            SampleRateHz: 48000));

        BiquadResponseResult high = _dsp.ComputeCascadeResponse(new BiquadResponseRequest(
            Filters: [new BiquadFilterSpec("highshelf", 4000.0, -6.0, 0.707)],
            SampleRateHz: 48000));

        Assert.True(low.Points[0].MagnitudeDb > 5.5); // 20 Hz
        Assert.InRange(low.Points[^1].MagnitudeDb, -0.2, 0.2); // 20 kHz
        Assert.InRange(high.Points[0].MagnitudeDb, -0.2, 0.2); // 20 Hz
        Assert.True(high.Points[^1].MagnitudeDb < -5.0); // 20 kHz
    }

    [Fact]
    public void CascadedPeakingFilters_AddLinearlyInDecibelsAtSeparatedFrequencies()
    {
        BiquadResponseResult res = _dsp.ComputeCascadeResponse(new BiquadResponseRequest(
            Filters:
            [
                new BiquadFilterSpec("peaking", 80.0, -7.5, 6.0),
                new BiquadFilterSpec("peaking", 2000.0, 4.5, 4.0)
            ],
            SampleRateHz: 48000));

        BiquadFrequencyPoint at80 = res.Points.Single(p => Math.Abs(p.FrequencyHz - 80.0) < 0.1);
        BiquadFrequencyPoint at2k = res.Points.Single(p => Math.Abs(p.FrequencyHz - 2000.0) < 0.1);

        Assert.InRange(at80.MagnitudeDb, -7.6, -7.4);
        Assert.InRange(at2k.MagnitudeDb, 4.4, 4.6);
    }

    [Fact]
    public void NormalizedCoefficients_SatisfyJuryIirStabilityCriterion()
    {
        BiquadCoefficientsResult c = _dsp.ComputeCoefficients(
            0,
            new BiquadFilterSpec("peaking", 42.5, -8.5, 8.0),
            48000);

        Assert.True(double.IsFinite(c.B0));
        Assert.True(Math.Abs(c.A2) < 1.0);
        Assert.True(Math.Abs(c.A1) < 1.0 + c.A2);
    }
}
