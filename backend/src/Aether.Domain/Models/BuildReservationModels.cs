namespace Aether.Domain.Models;

public sealed record BuildReservationRequest(
    string SkuId,
    string FinishId,
    string StandId,
    string? Engraving,
    string CustomerEmail);

public sealed record BuildReservationRecord(
    string ReservationId,
    string IdempotencyKey,
    string SkuId,
    string SkuName,
    string FinishId,
    string StandId,
    string Engraving,
    string CustomerEmail,
    string SerialNumber,
    int SlotNumber,
    int RemainingSlots,
    decimal UnitPriceUsd,
    DateTimeOffset ReservedAtUtc,
    bool IdempotentReplay);

public enum BuildReservationStatus
{
    Created,
    Replayed,
    ConflictPayloadMismatch,
    ConflictSlotExhausted,
    SkuNotFound
}

public sealed record BuildReservationOutcome(
    BuildReservationStatus Status,
    BuildReservationRecord? Reservation,
    string? ErrorCode,
    string? ErrorMessage);
