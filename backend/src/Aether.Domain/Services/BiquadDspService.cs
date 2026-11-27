using Aether.Domain.Models;

namespace Aether.Domain.Services;

public interface IBiquadDspService
{
    BiquadResponseResult ComputeCascadeResponse(BiquadResponseRequest request);
    BiquadCoefficientsResult ComputeCoefficients(int filterIndex, BiquadFilterSpec filter, int sampleRateHz);
}

public sealed class BiquadDspService : IBiquadDspService
{
    public static readonly double[] IsoThirdOctaveFrequenciesHz =
    [
        20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630,
        800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000,
        12500, 16000, 20000
    ];

    private static readonly HashSet<string> SupportedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "peaking",
        "lowshelf",
        "highshelf"
    };

    public static bool IsSupportedFilterType(string? filterType) =>
        !string.IsNullOrWhiteSpace(filterType) && SupportedTypes.Contains(filterType.Trim());

    public BiquadCoefficientsResult ComputeCoefficients(
        int filterIndex,
        BiquadFilterSpec filter,
        int sampleRateHz)
    {
        ArgumentNullException.ThrowIfNull(filter);

        string normalizedType = filter.Type.Trim().ToLowerInvariant();
        if (!SupportedTypes.Contains(normalizedType))
        {
            throw new ArgumentException($"Unsupported biquad filter type '{filter.Type}'.", nameof(filter));
        }

        double fs = sampleRateHz;
        double f0 = filter.FrequencyHz;
        double q = filter.Q;
        double gainDb = filter.GainDb;

        double aAmp = Math.Pow(10.0, gainDb / 40.0);
        double w0 = 2.0 * Math.PI * f0 / fs;
        double cosW0 = Math.Cos(w0);
        double sinW0 = Math.Sin(w0);
        double alpha = sinW0 / (2.0 * q);

        double b0, b1, b2, a0, a1, a2;

        if (normalizedType == "peaking")
        {
            b0 = 1.0 + alpha * aAmp;
            b1 = -2.0 * cosW0;
            b2 = 1.0 - alpha * aAmp;
            a0 = 1.0 + alpha / aAmp;
            a1 = -2.0 * cosW0;
            a2 = 1.0 - alpha / aAmp;
        }
        else if (normalizedType == "lowshelf")
        {
            double twoSqrtAAlpha = 2.0 * Math.Sqrt(aAmp) * alpha;
            b0 = aAmp * (aAmp + 1.0 - (aAmp - 1.0) * cosW0 + twoSqrtAAlpha);
            b1 = 2.0 * aAmp * (aAmp - 1.0 - (aAmp + 1.0) * cosW0);
            b2 = aAmp * (aAmp + 1.0 - (aAmp - 1.0) * cosW0 - twoSqrtAAlpha);
            a0 = aAmp + 1.0 + (aAmp - 1.0) * cosW0 + twoSqrtAAlpha;
            a1 = -2.0 * (aAmp - 1.0 + (aAmp + 1.0) * cosW0);
            a2 = aAmp + 1.0 + (aAmp - 1.0) * cosW0 - twoSqrtAAlpha;
        }
        else
        {
            // highshelf
            double twoSqrtAAlpha = 2.0 * Math.Sqrt(aAmp) * alpha;
            b0 = aAmp * (aAmp + 1.0 + (aAmp - 1.0) * cosW0 + twoSqrtAAlpha);
            b1 = -2.0 * aAmp * (aAmp - 1.0 + (aAmp + 1.0) * cosW0);
            b2 = aAmp * (aAmp + 1.0 + (aAmp - 1.0) * cosW0 - twoSqrtAAlpha);
            a0 = aAmp + 1.0 - (aAmp - 1.0) * cosW0 + twoSqrtAAlpha;
            a1 = 2.0 * (aAmp - 1.0 - (aAmp + 1.0) * cosW0);
            a2 = aAmp + 1.0 - (aAmp - 1.0) * cosW0 - twoSqrtAAlpha;
        }

        return new BiquadCoefficientsResult(
            FilterIndex: filterIndex,
            Type: normalizedType,
            FrequencyHz: f0,
            GainDb: gainDb,
            Q: q,
            B0: b0 / a0,
            B1: b1 / a0,
            B2: b2 / a0,
            A1: a1 / a0,
            A2: a2 / a0);
    }

    public BiquadResponseResult ComputeCascadeResponse(BiquadResponseRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        var coeffs = new List<BiquadCoefficientsResult>(request.Filters.Count);
        for (int i = 0; i < request.Filters.Count; i++)
        {
            coeffs.Add(ComputeCoefficients(i, request.Filters[i], request.SampleRateHz));
        }

        var points = new List<BiquadFrequencyPoint>(IsoThirdOctaveFrequenciesHz.Length);
        double peakBoost = double.NegativeInfinity;
        double maxCut = double.PositiveInfinity;

        foreach (double freqHz in IsoThirdOctaveFrequenciesHz)
        {
            double clampedFreq = Math.Clamp(freqHz, 1.0, request.SampleRateHz * 0.495);
            double w = 2.0 * Math.PI * clampedFreq / request.SampleRateHz;
            double cosW = Math.Cos(w);
            double sinW = Math.Sin(w);
            double cos2W = Math.Cos(2.0 * w);
            double sin2W = Math.Sin(2.0 * w);

            double totalMagDb = 0.0;
            double totalPhaseRad = 0.0;

            foreach (var c in coeffs)
            {
                double numRe = c.B0 + c.B1 * cosW + c.B2 * cos2W;
                double numIm = -(c.B1 * sinW + c.B2 * sin2W);
                double denRe = 1.0 + c.A1 * cosW + c.A2 * cos2W;
                double denIm = -(c.A1 * sinW + c.A2 * sin2W);

                double numMagSq = numRe * numRe + numIm * numIm;
                double denMagSq = Math.Max(1e-18, denRe * denRe + denIm * denIm);
                totalMagDb += 10.0 * Math.Log10(Math.Max(1e-18, numMagSq / denMagSq));
                totalPhaseRad += Math.Atan2(numIm, numRe) - Math.Atan2(denIm, denRe);
            }

            double phaseDeg = totalPhaseRad * 180.0 / Math.PI;
            while (phaseDeg > 180.0) phaseDeg -= 360.0;
            while (phaseDeg < -180.0) phaseDeg += 360.0;

            double roundedMag = Math.Round(totalMagDb, 3, MidpointRounding.AwayFromZero);
            double roundedPhase = Math.Round(phaseDeg, 2, MidpointRounding.AwayFromZero);

            if (roundedMag > peakBoost) peakBoost = roundedMag;
            if (roundedMag < maxCut) maxCut = roundedMag;

            points.Add(new BiquadFrequencyPoint(freqHz, roundedMag, roundedPhase));
        }

        return new BiquadResponseResult(
            SampleRateHz: request.SampleRateHz,
            FilterCount: coeffs.Count,
            PeakBoostDb: double.IsFinite(peakBoost) ? peakBoost : 0.0,
            MaxCutDb: double.IsFinite(maxCut) ? maxCut : 0.0,
            Points: points,
            Coefficients: coeffs);
    }
}
