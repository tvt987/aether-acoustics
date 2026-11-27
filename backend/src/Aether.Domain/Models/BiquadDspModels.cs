namespace Aether.Domain.Models;

public sealed record BiquadFilterSpec(
    string Type,
    double FrequencyHz,
    double GainDb,
    double Q);

public sealed record BiquadResponseRequest(
    IReadOnlyList<BiquadFilterSpec> Filters,
    int SampleRateHz = 48000);

public sealed record BiquadCoefficientsResult(
    int FilterIndex,
    string Type,
    double FrequencyHz,
    double GainDb,
    double Q,
    double B0,
    double B1,
    double B2,
    double A1,
    double A2);

public sealed record BiquadFrequencyPoint(
    double FrequencyHz,
    double MagnitudeDb,
    double PhaseDeg);

public sealed record BiquadResponseResult(
    int SampleRateHz,
    int FilterCount,
    double PeakBoostDb,
    double MaxCutDb,
    IReadOnlyList<BiquadFrequencyPoint> Points,
    IReadOnlyList<BiquadCoefficientsResult> Coefficients);
