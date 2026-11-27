namespace Aether.Domain.Models;

public sealed record SpeakerDriverSpecs(
    string Tweeter,
    string Midrange,
    string Woofer,
    string Amplification,
    string EnclosureMaterial);

public sealed record SpeakerCatalogItem(
    string Id,
    string Code,
    string Name,
    string Category,
    string Tagline,
    SpeakerDriverSpecs DriverSpecs,
    double SensitivityDbWm,
    int ImpedanceOhms,
    string FrequencyRange,
    double ThdPct,
    double MaxSplDb,
    double WeightKg,
    decimal PriceUsd,
    int InitialBuildSlots,
    IReadOnlyList<string> AvailableFinishes);
