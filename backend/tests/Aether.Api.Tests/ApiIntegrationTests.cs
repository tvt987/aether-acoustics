using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Aether.Domain.Models;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Aether.Api.Tests;

public sealed class ApiIntegrationTests
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    [Fact]
    public async Task HealthEndpoint_ReturnsHealthyJsonAndSecurityHeaders()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        HttpResponseMessage response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("strict-origin-when-cross-origin", response.Headers.GetValues("Referrer-Policy").Single());

        using JsonDocument doc = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.Equal("healthy", doc.RootElement.GetProperty("status").GetString());
        Assert.Equal("4.0.0", doc.RootElement.GetProperty("version").GetString());
    }

    [Fact]
    public async Task SpeakersCatalog_ReturnsCompleteCatalogAndSupportsCategoryFilter()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        HttpResponseMessage allResp = await client.GetAsync("/api/v1/speakers");
        Assert.Equal(HttpStatusCode.OK, allResp.StatusCode);

        using JsonDocument allDoc = JsonDocument.Parse(await allResp.Content.ReadAsStringAsync());
        int totalCount = allDoc.RootElement.GetProperty("count").GetInt32();
        Assert.True(totalCount >= 5);

        HttpResponseMessage filteredResp = await client.GetAsync("/api/v1/speakers?category=speakers");
        Assert.Equal(HttpStatusCode.OK, filteredResp.StatusCode);

        using JsonDocument filteredDoc = JsonDocument.Parse(await filteredResp.Content.ReadAsStringAsync());
        JsonElement items = filteredDoc.RootElement.GetProperty("items");
        Assert.True(items.GetArrayLength() >= 2);
        foreach (JsonElement item in items.EnumerateArray())
        {
            Assert.Equal("speakers", item.GetProperty("category").GetString());
            Assert.True(item.GetProperty("sensitivityDbWm").GetDouble() > 80);
            Assert.True(item.GetProperty("priceUsd").GetDecimal() > 0);
        }
    }

    [Fact]
    public async Task RoomAnalyze_ReturnsPhysicsPayloadWith6BandsTop10ModesAndAutoEq()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var request = new RoomAnalyzeRequest(
            LengthMeters: 5.6,
            WidthMeters: 4.2,
            HeightMeters: 2.9,
            SurfacePreset: "timber-living-room",
            BassTraps: 4,
            BroadbandAbsorbers: 6,
            QrdDiffusers: 4);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/room-analyze", request);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        RoomAnalyzeResponse? body = await resp.Content.ReadFromJsonAsync<RoomAnalyzeResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.Equal(6, body.Bands.Count);
        Assert.Equal(10, body.TopModes.Count);
        Assert.InRange(body.AutoEqFilters.Count, 3, 5);
        Assert.True(body.TreatedMidRt60Sec < body.BaselineMidRt60Sec);
        Assert.True(body.Bolt.InsideBoltArea);
    }

    [Fact]
    public async Task RoomAnalyze_RejectsOutOfBoundsDimensionsWith400ValidationProblem()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var invalid = new RoomAnalyzeRequest(
            LengthMeters: 1.5,
            WidthMeters: 12.0,
            HeightMeters: 2.0,
            SurfacePreset: "unknown-material",
            BassTraps: -1);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/room-analyze", invalid);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task BiquadResponse_Returns31IsoPointsMatchingPeakingFilterGain()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var request = new BiquadResponseRequest(
            Filters: [new BiquadFilterSpec("peaking", 1000.0, 6.0, 5.0)],
            SampleRateHz: 48000);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/dsp/biquad-response", request);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        BiquadResponseResult? body = await resp.Content.ReadFromJsonAsync<BiquadResponseResult>(JsonOpts);
        Assert.NotNull(body);
        Assert.Equal(31, body.Points.Count);
        BiquadFrequencyPoint p1k = body.Points.Single(p => Math.Abs(p.FrequencyHz - 1000.0) < 0.1);
        Assert.InRange(p1k.MagnitudeDb, 5.95, 6.05);
    }

    [Fact]
    public async Task BiquadResponse_RejectsFrequencyAtOrAboveNyquistWith400()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var invalid = new BiquadResponseRequest(
            Filters: [new BiquadFilterSpec("peaking", 24000.0, -3.0, 4.0)],
            SampleRateHz: 48000);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/dsp/biquad-response", invalid);
        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task ReserveBuild_Returns400WhenIdempotencyKeyHeaderIsMissing()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var req = new BuildReservationRequest("aether-one", "obsidian", "isolator", "STUDIO 01", "collector@aether.audio");
        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/builds/reserve", req);

        Assert.Equal(HttpStatusCode.BadRequest, resp.StatusCode);
    }

    [Fact]
    public async Task ReserveBuild_Returns201CreatedThen200ReplayOnIdenticalIdempotencyKeyAndPayload()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var payload = new BuildReservationRequest("aether-one", "champagne", "pedestal", "BESPOKE 01", "architect@aether.audio");
        const string idemKey = "idem-replay-test-001";

        using var firstMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/builds/reserve")
        {
            Content = JsonContent.Create(payload)
        };
        firstMsg.Headers.Add("Idempotency-Key", idemKey);
        HttpResponseMessage firstResp = await client.SendAsync(firstMsg);

        Assert.Equal(HttpStatusCode.Created, firstResp.StatusCode);
        Assert.NotNull(firstResp.Headers.Location);
        BuildReservationRecord? firstRecord = await firstResp.Content.ReadFromJsonAsync<BuildReservationRecord>(JsonOpts);
        Assert.NotNull(firstRecord);
        Assert.False(firstRecord.IdempotentReplay);
        Assert.Equal(11, firstRecord.RemainingSlots);

        using var replayMsg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/builds/reserve")
        {
            Content = JsonContent.Create(payload)
        };
        replayMsg.Headers.Add("Idempotency-Key", idemKey);
        HttpResponseMessage replayResp = await client.SendAsync(replayMsg);

        Assert.Equal(HttpStatusCode.OK, replayResp.StatusCode);
        BuildReservationRecord? replayRecord = await replayResp.Content.ReadFromJsonAsync<BuildReservationRecord>(JsonOpts);
        Assert.NotNull(replayRecord);
        Assert.True(replayRecord.IdempotentReplay);
        Assert.Equal(firstRecord.ReservationId, replayRecord.ReservationId);
        Assert.Equal(firstRecord.SerialNumber, replayRecord.SerialNumber);
        Assert.Equal(11, replayRecord.RemainingSlots);
    }

    [Fact]
    public async Task ReserveBuild_Returns409ConflictWhenSameIdempotencyKeyReusedWithMutatedPayload()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        const string idemKey = "idem-mismatch-002";

        using var req1 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/builds/reserve")
        {
            Content = JsonContent.Create(new BuildReservationRequest("aether-one", "obsidian", "isolator", "UNIT A", "a@aether.audio"))
        };
        req1.Headers.Add("Idempotency-Key", idemKey);
        HttpResponseMessage resp1 = await client.SendAsync(req1);
        Assert.Equal(HttpStatusCode.Created, resp1.StatusCode);

        using var req2 = new HttpRequestMessage(HttpMethod.Post, "/api/v1/builds/reserve")
        {
            Content = JsonContent.Create(new BuildReservationRequest("aether-one", "ceramic", "pedestal", "UNIT B", "a@aether.audio"))
        };
        req2.Headers.Add("Idempotency-Key", idemKey);
        HttpResponseMessage resp2 = await client.SendAsync(req2);

        Assert.Equal(HttpStatusCode.Conflict, resp2.StatusCode);
        string conflictJson = await resp2.Content.ReadAsStringAsync();
        Assert.Contains("idempotency_payload_mismatch", conflictJson);
    }

    [Fact]
    public async Task ReserveBuild_Returns404ForUnknownSku()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/builds/reserve")
        {
            Content = JsonContent.Create(new BuildReservationRequest("nonexistent-sku", "obsidian", "isolator", "", "user@aether.audio"))
        };
        msg.Headers.Add("Idempotency-Key", "idem-unknown-sku-003");

        HttpResponseMessage resp = await client.SendAsync(msg);
        Assert.Equal(HttpStatusCode.NotFound, resp.StatusCode);
    }

    [Fact]
    public async Task ReserveBuild_TenWayParallelRaceOnSingleSlotSku_ProducesExactlyOne201AndNine409()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        const int concurrency = 10;
        var barrier = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);

        Task<HttpResponseMessage>[] tasks = Enumerable.Range(0, concurrency).Select(async idx =>
        {
            await barrier.Task;
            using var msg = new HttpRequestMessage(HttpMethod.Post, "/api/v1/builds/reserve")
            {
                Content = JsonContent.Create(new BuildReservationRequest(
                    SkuId: "aether-one-atelier-01",
                    FinishId: "champagne",
                    StandId: "pedestal",
                    Engraving: $"RACE {idx:D2}",
                    CustomerEmail: $"bidder{idx}@aether.audio"))
            };
            msg.Headers.Add("Idempotency-Key", $"race-key-{idx:D2}");
            return await client.SendAsync(msg);
        }).ToArray();

        // Release all 10 concurrent contenders simultaneously
        barrier.SetResult();
        HttpResponseMessage[] responses = await Task.WhenAll(tasks);

        int createdCount = responses.Count(r => r.StatusCode == HttpStatusCode.Created);
        int conflictCount = responses.Count(r => r.StatusCode == HttpStatusCode.Conflict);

        Assert.Equal(1, createdCount);
        Assert.Equal(concurrency - 1, conflictCount);

        HttpResponseMessage winner = responses.Single(r => r.StatusCode == HttpStatusCode.Created);
        BuildReservationRecord? winnerRecord = await winner.Content.ReadFromJsonAsync<BuildReservationRecord>(JsonOpts);
        Assert.NotNull(winnerRecord);
        Assert.Equal(1, winnerRecord.SlotNumber);
        Assert.Equal(0, winnerRecord.RemainingSlots);
        Assert.Equal("AETH-01-ATELIER-2026-0001", winnerRecord.SerialNumber);

        foreach (HttpResponseMessage r in responses)
        {
            r.Dispose();
        }
    }

    [Fact]
    public async Task EndToEndPipeline_RoomAnalyzeAutoEqFeedsIntoBiquadDspResponseCleanly()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        HttpResponseMessage roomResp = await client.PostAsJsonAsync(
            "/api/v1/acoustics/room-analyze",
            new RoomAnalyzeRequest(5.6, 4.2, 2.9, "bare-concrete", 0, 0, 0));
        Assert.Equal(HttpStatusCode.OK, roomResp.StatusCode);

        RoomAnalyzeResponse? room = await roomResp.Content.ReadFromJsonAsync<RoomAnalyzeResponse>(JsonOpts);
        Assert.NotNull(room);

        BiquadFilterSpec[] dspFilters = room.AutoEqFilters
            .Select(f => new BiquadFilterSpec(f.Type, f.FreqHz, f.GainDb, f.Q))
            .ToArray();

        HttpResponseMessage dspResp = await client.PostAsJsonAsync(
            "/api/v1/dsp/biquad-response",
            new BiquadResponseRequest(dspFilters, 48000));
        Assert.Equal(HttpStatusCode.OK, dspResp.StatusCode);

        BiquadResponseResult? dsp = await dspResp.Content.ReadFromJsonAsync<BiquadResponseResult>(JsonOpts);
        Assert.NotNull(dsp);
        Assert.Equal(31, dsp.Points.Count);
        Assert.True(dsp.MaxCutDb < -1.5, $"Expected meaningful room-mode attenuation cut, got {dsp.MaxCutDb} dB.");
        Assert.True(dsp.PeakBoostDb <= 0.25, $"Auto-EQ cuts should not introduce positive boosts, got {dsp.PeakBoostDb} dB.");
    }
}
