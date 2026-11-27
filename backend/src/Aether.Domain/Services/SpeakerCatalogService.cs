using Aether.Domain.Models;

namespace Aether.Domain.Services;

public interface ISpeakerCatalogService
{
    IReadOnlyList<SpeakerCatalogItem> GetCatalog(string? category = null);
    SpeakerCatalogItem? GetById(string skuId);
}

public sealed class SpeakerCatalogService : ISpeakerCatalogService
{
    private static readonly IReadOnlyList<SpeakerCatalogItem> Catalog =
    [
        new SpeakerCatalogItem(
            Id: "aether-one",
            Code: "AETH-01",
            Name: "AETHER ONE",
            Category: "speakers",
            Tagline: "Reference Spatial Monolith",
            DriverSpecs: new SpeakerDriverSpecs(
                Tweeter: "28mm Pure Beryllium Dome",
                Midrange: "110mm Planar Magnetic Ring",
                Woofer: "165mm Dual-Opposed Copper Coil",
                Amplification: "640W Tri-Amped Class-D GaN",
                EnclosureMaterial: "CNC Billet Grade-5 Titanium / Carbon Monocoque"),
            SensitivityDbWm: 91.5,
            ImpedanceOhms: 8,
            FrequencyRange: "24 Hz - 38 kHz (+/-1.5 dB)",
            ThdPct: 0.004,
            MaxSplDb: 112.0,
            WeightKg: 9.4,
            PriceUsd: 2490m,
            InitialBuildSlots: 12,
            AvailableFinishes: ["obsidian", "aluminum", "champagne", "ceramic"]),

        new SpeakerCatalogItem(
            Id: "aether-one-atelier-01",
            Code: "AETH-01-ATELIER",
            Name: "AETHER ONE ATELIER #01",
            Category: "speakers",
            Tagline: "Single-Slot Hand-Finished Masterpiece Commission",
            DriverSpecs: new SpeakerDriverSpecs(
                Tweeter: "28mm Vapor-Deposited Beryllium Dome (Matched Pair)",
                Midrange: "110mm Silver-Trace Planar Waveguide",
                Woofer: "165mm Dual-Opposed OFC Copper Servo",
                Amplification: "800W Reference Class-D GaN Mono Block",
                EnclosureMaterial: "Hand-Satin Architectural PVD Champagne Brass"),
            SensitivityDbWm: 92.2,
            ImpedanceOhms: 8,
            FrequencyRange: "22 Hz - 42 kHz (+/-1.0 dB)",
            ThdPct: 0.0018,
            MaxSplDb: 114.5,
            WeightKg: 10.6,
            PriceUsd: 4290m,
            InitialBuildSlots: 1,
            AvailableFinishes: ["champagne", "obsidian"]),

        new SpeakerCatalogItem(
            Id: "aether-arc",
            Code: "AETH-02",
            Name: "AETHER ARC",
            Category: "personal",
            Tagline: "Planar Magnetic Reference Headphones",
            DriverSpecs: new SpeakerDriverSpecs(
                Tweeter: "96mm Full-Range Nanoscale Diaphragm",
                Midrange: "96mm Open-Back Planar Magnetic Array",
                Woofer: "Matched Neodymium N52 Flux Assembly",
                Amplification: "Passive Balanced Drive (4.4mm / 6.35mm)",
                EnclosureMaterial: "CNC 6061-T6 Yoke & Italian Aniline Lambskin"),
            SensitivityDbWm: 98.0,
            ImpedanceOhms: 32,
            FrequencyRange: "10 Hz - 50 kHz",
            ThdPct: 0.008,
            MaxSplDb: 124.0,
            WeightKg: 0.36,
            PriceUsd: 1290m,
            InitialBuildSlots: 25,
            AvailableFinishes: ["obsidian", "aluminum", "champagne"]),

        new SpeakerCatalogItem(
            Id: "aether-dac-01",
            Code: "AETH-03",
            Name: "AETHER DAC-01",
            Category: "studio",
            Tagline: "Balanced Dual-Mono Desktop Converter",
            DriverSpecs: new SpeakerDriverSpecs(
                Tweeter: "Dual-Mono 24-Bit Discrete R-2R Ladder",
                Midrange: "OCXO <45fs RMS Master Clocking",
                Woofer: "Solid Brass Stepped Relay Attenuator",
                Amplification: "Class-A Discrete Balanced Output Stage (6.2 Vrms)",
                EnclosureMaterial: "Bead-Blasted Billet Shielded Enclosure"),
            SensitivityDbWm: 122.0,
            ImpedanceOhms: 50,
            FrequencyRange: "5 Hz - 80 kHz (-0.2 dB)",
            ThdPct: 0.00018,
            MaxSplDb: 122.0,
            WeightKg: 2.1,
            PriceUsd: 890m,
            InitialBuildSlots: 18,
            AvailableFinishes: ["obsidian", "aluminum", "champagne"]),

        new SpeakerCatalogItem(
            Id: "aether-sub-x",
            Code: "AETH-05",
            Name: "AETHER SUB-X",
            Category: "speakers",
            Tagline: "Isobaric Floor Resonator",
            DriverSpecs: new SpeakerDriverSpecs(
                Tweeter: "N/A (Dedicated Sub-Bass Module)",
                Midrange: "Zero-Latency Aether Link UWB DSP Crossover",
                Woofer: "Dual 220mm Force-Canceling Carbon-Nomex",
                Amplification: "1,200W RMS Active Servo Class-D",
                EnclosureMaterial: "Autoclave Carbon-Composite Sealed Monocoque"),
            SensitivityDbWm: 94.0,
            ImpedanceOhms: 4,
            FrequencyRange: "16 Hz - 180 Hz (+/-1.0 dB)",
            ThdPct: 0.02,
            MaxSplDb: 116.0,
            WeightKg: 18.2,
            PriceUsd: 1850m,
            InitialBuildSlots: 8,
            AvailableFinishes: ["obsidian", "ceramic", "champagne"])
    ];

    public IReadOnlyList<SpeakerCatalogItem> GetCatalog(string? category = null)
    {
        if (string.IsNullOrWhiteSpace(category) ||
            string.Equals(category.Trim(), "all", StringComparison.OrdinalIgnoreCase))
        {
            return Catalog;
        }

        string normalized = category.Trim();
        return Catalog
            .Where(item => string.Equals(item.Category, normalized, StringComparison.OrdinalIgnoreCase))
            .ToArray();
    }

    public SpeakerCatalogItem? GetById(string skuId)
    {
        if (string.IsNullOrWhiteSpace(skuId))
        {
            return null;
        }

        return Catalog.FirstOrDefault(
            item => string.Equals(item.Id, skuId.Trim(), StringComparison.OrdinalIgnoreCase));
    }
}
