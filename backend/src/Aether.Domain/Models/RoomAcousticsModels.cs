namespace Aether.Domain.Models;

public sealed record RoomAnalyzeRequest(
    double LengthMeters,
    double WidthMeters,
    double HeightMeters,
    string SurfacePreset,
    int BassTraps = 0,
    int BroadbandAbsorbers = 0,
    int QrdDiffusers = 0);

public sealed record OctaveBandRt60Result(
    string Band,
    int FreqHz,
    double BaselineAlpha,
    double TreatedAlpha,
    double BaselineSabineSec,
    double BaselineEyringSec,
    double TreatedSabineSec,
    double TreatedEyringSec,
    bool InMasteringTarget);

public sealed record StandingWaveModeResult(
    int Nx,
    int Ny,
    int Nz,
    string Label,
    string Type,
    string AxisLabel,
    double FreqHz,
    int Order,
    double ExcessDb,
    bool Clustered);

public sealed record BoltAreaResult(
    double RatioWidthToHeight,
    double RatioLengthToHeight,
    string RatioLabel,
    bool InsideBoltArea,
    int Score,
    string Grade,
    bool DegenerateWarning);

public sealed record AutoEqFilterResult(
    string Id,
    string Type,
    double FreqHz,
    double GainDb,
    double Q,
    string TargetModeLabel,
    string TargetModeType);

public sealed record RoomAnalyzeResponse(
    double LengthMeters,
    double WidthMeters,
    double HeightMeters,
    string SurfacePreset,
    int BassTraps,
    int BroadbandAbsorbers,
    int QrdDiffusers,
    double VolumeM3,
    double SurfaceAreaM2,
    IReadOnlyList<OctaveBandRt60Result> Bands,
    double BaselineMidRt60Sec,
    double TreatedMidRt60Sec,
    double Rt60ReductionPct,
    int BandsInMasteringTarget,
    double BaselineSchroederHz,
    double SchroederFrequencyHz,
    BoltAreaResult Bolt,
    IReadOnlyList<StandingWaveModeResult> TopModes,
    IReadOnlyList<AutoEqFilterResult> AutoEqFilters);
