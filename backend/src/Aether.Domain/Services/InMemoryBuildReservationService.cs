using System.Security.Cryptography;
using System.Text;
using Aether.Domain.Models;

namespace Aether.Domain.Services;

public interface IBuildReservationService
{
    BuildReservationOutcome ReserveBuildSlot(string idempotencyKey, BuildReservationRequest request);
    int GetRemainingSlots(string skuId);
}

public sealed class InMemoryBuildReservationService : IBuildReservationService
{
    private sealed record StoredIdempotentEntry(
        string PayloadHash,
        BuildReservationRecord Record);

    private readonly ISpeakerCatalogService _catalog;
    private readonly Lock _sync = new();
    private readonly Dictionary<string, int> _remainingSlots = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, int> _assignedCounters = new(StringComparer.OrdinalIgnoreCase);
    private readonly Dictionary<string, StoredIdempotentEntry> _idempotencyStore = new(StringComparer.Ordinal);

    public InMemoryBuildReservationService(ISpeakerCatalogService catalog)
    {
        _catalog = catalog ?? throw new ArgumentNullException(nameof(catalog));
        foreach (SpeakerCatalogItem item in _catalog.GetCatalog())
        {
            _remainingSlots[item.Id] = item.InitialBuildSlots;
            _assignedCounters[item.Id] = 0;
        }
    }

    public int GetRemainingSlots(string skuId)
    {
        lock (_sync)
        {
            return _remainingSlots.TryGetValue(skuId.Trim(), out int remaining) ? remaining : 0;
        }
    }

    public BuildReservationOutcome ReserveBuildSlot(string idempotencyKey, BuildReservationRequest request)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(idempotencyKey);
        ArgumentNullException.ThrowIfNull(request);

        string trimmedKey = idempotencyKey.Trim();
        string normalizedSku = request.SkuId.Trim().ToLowerInvariant();
        string normalizedFinish = request.FinishId.Trim().ToLowerInvariant();
        string normalizedStand = request.StandId.Trim().ToLowerInvariant();
        string normalizedEngraving = (request.Engraving ?? string.Empty).Trim().ToUpperInvariant();
        string normalizedEmail = request.CustomerEmail.Trim().ToLowerInvariant();

        string payloadHash = ComputePayloadFingerprint(
            normalizedSku,
            normalizedFinish,
            normalizedStand,
            normalizedEngraving,
            normalizedEmail);

        lock (_sync)
        {
            if (_idempotencyStore.TryGetValue(trimmedKey, out StoredIdempotentEntry? existing))
            {
                if (!string.Equals(existing.PayloadHash, payloadHash, StringComparison.Ordinal))
                {
                    return new BuildReservationOutcome(
                        Status: BuildReservationStatus.ConflictPayloadMismatch,
                        Reservation: null,
                        ErrorCode: "idempotency_payload_mismatch",
                        ErrorMessage: "Idempotency-Key was already used with a different reservation payload.");
                }

                BuildReservationRecord replayRecord = existing.Record with { IdempotentReplay = true };
                return new BuildReservationOutcome(
                    Status: BuildReservationStatus.Replayed,
                    Reservation: replayRecord,
                    ErrorCode: null,
                    ErrorMessage: null);
            }

            SpeakerCatalogItem? product = _catalog.GetById(normalizedSku);
            if (product is null)
            {
                return new BuildReservationOutcome(
                    Status: BuildReservationStatus.SkuNotFound,
                    Reservation: null,
                    ErrorCode: "sku_not_found",
                    ErrorMessage: $"Acoustic hardware SKU '{request.SkuId}' was not found.");
            }

            int remaining = _remainingSlots.GetValueOrDefault(product.Id, 0);
            if (remaining <= 0)
            {
                return new BuildReservationOutcome(
                    Status: BuildReservationStatus.ConflictSlotExhausted,
                    Reservation: null,
                    ErrorCode: "build_slot_exhausted",
                    ErrorMessage: $"No serialized build slots remain for SKU '{product.Id}'.");
            }

            // Atomic check-and-decrement inside serialized lock
            int nextSlot = _assignedCounters[product.Id] + 1;
            int updatedRemaining = remaining - 1;
            _assignedCounters[product.Id] = nextSlot;
            _remainingSlots[product.Id] = updatedRemaining;

            decimal finishSurcharge = normalizedFinish switch
            {
                "champagne" => 300m,
                "ceramic" => 200m,
                _ => 0m
            };
            decimal standSurcharge = normalizedStand == "pedestal" ? 320m : 0m;
            decimal totalUnitPrice = product.PriceUsd + finishSurcharge + standSurcharge;

            string serialNumber = FormattableString.Invariant(
                $"{product.Code}-2026-{nextSlot:D4}");
            string reservationId = $"res_{Guid.NewGuid():N}"[..20];

            var record = new BuildReservationRecord(
                ReservationId: reservationId,
                IdempotencyKey: trimmedKey,
                SkuId: product.Id,
                SkuName: product.Name,
                FinishId: normalizedFinish,
                StandId: normalizedStand,
                Engraving: normalizedEngraving,
                CustomerEmail: normalizedEmail,
                SerialNumber: serialNumber,
                SlotNumber: nextSlot,
                RemainingSlots: updatedRemaining,
                UnitPriceUsd: totalUnitPrice,
                ReservedAtUtc: DateTimeOffset.UtcNow,
                IdempotentReplay: false);

            _idempotencyStore[trimmedKey] = new StoredIdempotentEntry(payloadHash, record);

            return new BuildReservationOutcome(
                Status: BuildReservationStatus.Created,
                Reservation: record,
                ErrorCode: null,
                ErrorMessage: null);
        }
    }

    private static string ComputePayloadFingerprint(
        string skuId,
        string finishId,
        string standId,
        string engraving,
        string customerEmail)
    {
        string canonical = $"{skuId}|{finishId}|{standId}|{engraving}|{customerEmail}";
        byte[] hash = SHA256.HashData(Encoding.UTF8.GetBytes(canonical));
        return Convert.ToHexString(hash);
    }
}
