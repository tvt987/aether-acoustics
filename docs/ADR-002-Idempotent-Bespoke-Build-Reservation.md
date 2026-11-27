# ADR-002: Idempotent Concurrency-Safe Bespoke Build Slot Reservation

- **Status**: Accepted
- **Date**: 2026-11-28
- **Decision Makers**: Aether Acoustics Architecture Team
- **Scope**: `backend/src/Aether.Domain/Services/InMemoryBuildReservationService.cs`, `backend/src/Aether.Api/Program.cs`

---

## 1. Context

Aether Acoustics manufactures serialized, CNC-milled bespoke audio editions (such as `AETHER ONE ATELIER #01`, limited to `1` serialized slot per batch). During product drops or client retries over unstable networks, two failure classes are catastrophic:

1. **Double-Allocation Race Condition (TOCTOU)**: Multiple concurrent buyers racing on the final serialized slot could both read `remainingSlots == 1`, overselling the physical batch and assigning duplicate serial numbers.
2. **Duplicate Charge / Slot Drain on Retry**: A client retrying an HTTP `POST /api/v1/builds/reserve` after a gateway timeout could inadvertently consume two build slots instead of recovering the original reservation receipt.

---

## 2. Decision

We enforce a strict **Idempotent Atomic Check-and-Decrement Reservation Protocol** on `POST /api/v1/builds/reserve`:

### 2.1 Mandatory `Idempotency-Key` Header & Canonical SHA-256 Payload Fingerprint
- Every reservation request **must** supply a non-empty `Idempotency-Key` header (1–128 chars); otherwise the API rejects immediately with `400 Bad Request` (RFC 7807 `ProblemDetails`).
- The service computes a canonical SHA-256 fingerprint over normalized fields:
  `SHA256("{skuId}|{finishId}|{standId}|{engraving}|{customerEmail}")`.

### 2.2 Serialized Critical Section & Exact HTTP State Transitions
Inside a synchronized critical section (`System.Threading.Lock` in single-node deployment; directly portable to PostgreSQL `SELECT ... FOR UPDATE` + `UNIQUE(idempotency_key)` + Redis distributed lock in multi-replica Docker/K8s deployments):

1. **Idempotency Lookup First**:
   - If `Idempotency-Key` exists **and** `payloadHash` matches -> return **`200 OK`** with `idempotentReplay: true` and the original `ReservationId`, `SerialNumber`, and `SlotNumber` (zero additional slot decrement).
   - If `Idempotency-Key` exists **and** `payloadHash` differs -> return **`409 Conflict`** (`errorCode: "idempotency_payload_mismatch"`) to prevent silent semantic corruption.
2. **SKU & Inventory Verification**:
   - Unknown SKU -> **`404 Not Found`** (`errorCode: "sku_not_found"`).
   - `remainingSlots <= 0` -> **`409 Conflict`** (`errorCode: "build_slot_exhausted"`).
3. **Atomic Slot Allocation**:
   - Decrement `remainingSlots`, increment monotonic `slotNumber`, mint deterministic serial number (`{CODE}-2026-{SLOT:D4}`), persist idempotency record, and return **`201 Created`** with `Location: /api/v1/builds/{reservationId}`.

---

## 3. Verification Strategy

`ApiIntegrationTests` executes an automated **10-way concurrent barrier race test** (`TaskCompletionSource` releasing 10 parallel `HttpClient` contenders simultaneously with 10 distinct `Idempotency-Key`s against the 1-slot `aether-one-atelier-01` SKU):
- Asserts strictly **`1× 201 Created`** (`SlotNumber = 1`, `RemainingSlots = 0`, `SerialNumber = AETH-01-ATELIER-2026-0001`).
- Asserts strictly **`9× 409 Conflict`** (`build_slot_exhausted`).
- Separate tests verify **`200 OK`** safe replay without double-decrement and **`409 Conflict`** on mutated-payload key reuse.

---

## 4. Production Multi-Replica Evolution Path

When scaling `Aether.Api` horizontally across multiple replicas behind NGINX/Envoy using the included `postgres:16-alpine` and `redis:7-alpine` services in `docker-compose.yml`:
- Replace `InMemoryBuildReservationService` behind the existing `IBuildReservationService` interface with a PostgreSQL implementation using `INSERT INTO build_idempotency_keys ... ON CONFLICT DO NOTHING` + `UPDATE sku_build_slots SET remaining_slots = remaining_slots - 1 WHERE sku_id = @sku AND remaining_slots > 0 RETURNING ...` inside a single `READ COMMITTED` atomic transaction.
- Cache completed idempotent receipts in Redis (`SETEX idem:{key} 86400 ...`) for sub-millisecond replay resolution.
