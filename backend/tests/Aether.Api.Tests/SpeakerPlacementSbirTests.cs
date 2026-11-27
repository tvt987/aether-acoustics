using System.Net;
using System.Net.Http.Json;
using Aether.Domain.Models;
using Microsoft.AspNetCore.Mvc.Testing;
using Xunit;

namespace Aether.Api.Tests;

public sealed class SpeakerPlacementSbirTests
{
    private static readonly System.Text.Json.JsonSerializerOptions JsonOpts = new()
    {
        PropertyNameCaseInsensitive = true
    };

    [Fact]
    public async Task PlacementSbir_ComputesExactQuarterWaveNullFrequencies()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var request = new SpeakerPlacementSbirRequest(
            RoomWidthMeters: 4.8,
            RoomLengthMeters: 6.2,
            FrontWallDistanceMeters: 0.8575, // c / (4 * 0.8575) = 100.0 Hz
            SideWallDistanceMeters: 1.715,   // c / (4 * 1.715)  = 50.0 Hz
            ListenerDistanceFromFrontMeters: 3.4,
            ListenerLateralOffsetMeters: 0.0,
            ToeInDegrees: 20.0);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", request);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        SpeakerPlacementSbirResponse? body = await resp.Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.InRange(body.FrontWallNullHz, 99.8, 100.2);
        Assert.InRange(body.SideWallNullHz, 49.8, 50.2);
        Assert.InRange(body.FrontWallPeakHz, 199.5, 200.5);
        Assert.InRange(body.FrontWallThirdNullHz, 299.5, 300.5);
        Assert.True(body.FrontNullInPunchBand);
        Assert.False(body.SideNullInPunchBand);
    }

    [Fact]
    public async Task PlacementSbir_EquilateralTriangleProducesZeroAngleErrorAndZeroItd()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        double w = 5.0;
        double dSide = 1.3;
        double dFront = 1.8;
        double sep = w - 2.0 * dSide; // 2.4m
        double listenerY = dFront + Math.Sqrt(3.0) / 2.0 * sep;

        var request = new SpeakerPlacementSbirRequest(
            RoomWidthMeters: w,
            RoomLengthMeters: 6.5,
            FrontWallDistanceMeters: dFront,
            SideWallDistanceMeters: dSide,
            ListenerDistanceFromFrontMeters: listenerY,
            ListenerLateralOffsetMeters: 0.0,
            ToeInDegrees: 30.0);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", request);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        SpeakerPlacementSbirResponse? body = await resp.Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.InRange(body.StereoApexAngleDegrees, 59.8, 60.2);
        Assert.InRange(body.EquilateralAngleErrorDegrees, 0.0, 0.2);
        Assert.Equal(0.0, body.InterAuralTimeDelayMs);
        Assert.Equal(0.0, body.PathDeltaCm);
        Assert.InRange(body.StereoSymmetryScore, 98, 100);
    }

    [Fact]
    public async Task PlacementSbir_OffCenterListenerProducesPositiveOrNegativeSignedItdMs()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var leftShift = new SpeakerPlacementSbirRequest(4.8, 6.2, 1.6, 1.2, 3.8, -0.45, 25.0);
        var rightShift = new SpeakerPlacementSbirRequest(4.8, 6.2, 1.6, 1.2, 3.8, 0.45, 25.0);

        SpeakerPlacementSbirResponse? leftResp = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", leftShift))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        SpeakerPlacementSbirResponse? rightResp = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", rightShift))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);

        Assert.NotNull(leftResp);
        Assert.NotNull(rightResp);
        Assert.True(leftResp.SignedItdMs > 0.5, $"Expected positive ITD for left shift, got {leftResp.SignedItdMs} ms.");
        Assert.True(rightResp.SignedItdMs < -0.5, $"Expected negative ITD for right shift, got {rightResp.SignedItdMs} ms.");
        Assert.Equal(leftResp.InterAuralTimeDelayMs, rightResp.InterAuralTimeDelayMs, precision: 2);
        Assert.True(leftResp.LeftPathMeters < leftResp.RightPathMeters);
        Assert.True(rightResp.RightPathMeters < rightResp.LeftPathMeters);
    }

    [Fact]
    public async Task PlacementSbir_DetectsStackedPunchBandConflictOnBaselineLivingRoom()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var baseline = new SpeakerPlacementSbirRequest(
            RoomWidthMeters: 4.8,
            RoomLengthMeters: 6.2,
            FrontWallDistanceMeters: 0.76,
            SideWallDistanceMeters: 0.80,
            ListenerDistanceFromFrontMeters: 3.92,
            ListenerLateralOffsetMeters: 0.24,
            ToeInDegrees: 8.0);

        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", baseline);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        SpeakerPlacementSbirResponse? body = await resp.Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        Assert.NotNull(body);
        Assert.True(body.FrontNullInPunchBand);
        Assert.True(body.SideNullInPunchBand);
        Assert.True(body.NullOverlapWarning);
        Assert.True(body.WorstPunchBandDipDb < -8.0);
        Assert.True(body.CardasScore < 55);
    }

    [Fact]
    public async Task PlacementSbir_ReturnsOptimalCardasPlacementInCentimetersClearingPunchBand()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var baseline = new SpeakerPlacementSbirRequest(4.8, 6.2, 0.76, 0.80, 3.92, 0.24, 8.0);
        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", baseline);
        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);

        SpeakerPlacementSbirResponse? body = await resp.Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        Assert.NotNull(body);

        OptimalCardasPlacementCm opt = body.OptimalPlacementCm;
        Assert.Equal(opt.SideWallDistanceCm, opt.LeftSpeakerCm.XCm, precision: 1);
        Assert.Equal(opt.FrontWallDistanceCm, opt.LeftSpeakerCm.YCm, precision: 1);
        Assert.Equal(480.0 - opt.SideWallDistanceCm, opt.RightSpeakerCm.XCm, precision: 1);
        Assert.Equal(240.0, opt.ListenerCm.XCm, precision: 1);
        Assert.True(opt.ProjectedFrontNullHz < 80.0);
        Assert.True(opt.ProjectedSideNullHz < 80.0);
        Assert.InRange(opt.ProjectedCardasScore, 94, 100);
    }

    [Fact]
    public async Task PlacementSbir_ClosedLoopRoundTripWithOptimalCmCoordinatesAchievesAPlusGrade()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var initial = new SpeakerPlacementSbirRequest(4.8, 6.2, 0.76, 0.80, 3.92, 0.24, 8.0);
        SpeakerPlacementSbirResponse? first = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", initial))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        Assert.NotNull(first);

        OptimalCardasPlacementCm opt = first.OptimalPlacementCm;
        var applied = new SpeakerPlacementSbirRequest(
            RoomWidthMeters: 4.8,
            RoomLengthMeters: 6.2,
            FrontWallDistanceMeters: opt.FrontWallDistanceCm / 100.0,
            SideWallDistanceMeters: opt.SideWallDistanceCm / 100.0,
            ListenerDistanceFromFrontMeters: opt.ListenerCm.YCm / 100.0,
            ListenerLateralOffsetMeters: 0.0,
            ToeInDegrees: opt.RecommendedToeInDegrees);

        HttpResponseMessage secondResp = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", applied);
        Assert.Equal(HttpStatusCode.OK, secondResp.StatusCode);

        SpeakerPlacementSbirResponse? second = await secondResp.Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        Assert.NotNull(second);
        Assert.Equal("A+", second.CardasGrade);
        Assert.Equal(opt.ProjectedCardasScore, second.CardasScore);
        Assert.False(second.FrontNullInPunchBand);
        Assert.False(second.SideNullInPunchBand);
        Assert.False(second.NullOverlapWarning);
        Assert.Equal(0.0, second.InterAuralTimeDelayMs);
        Assert.InRange(second.EquilateralAngleErrorDegrees, 0.0, 0.5);
        Assert.True(second.WorstPunchBandDipDb > first.WorstPunchBandDipDb);
    }

    [Fact]
    public async Task PlacementSbir_FrequencyDipCurveHas36OrderedPointsAndNotchNearNull()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var stacked = new SpeakerPlacementSbirRequest(4.8, 6.2, 0.86, 0.86, 3.8, 0.0, 22.0);
        SpeakerPlacementSbirResponse? body = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", stacked))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);

        Assert.NotNull(body);
        Assert.Equal(36, body.FrequencyDipCurve.Count);
        for (int i = 1; i < body.FrequencyDipCurve.Count; i++)
        {
            Assert.True(body.FrequencyDipCurve[i].FrequencyHz > body.FrequencyDipCurve[i - 1].FrequencyHz);
        }

        SbirFrequencyDipPoint near100 = body.FrequencyDipCurve.OrderBy(p => Math.Abs(p.FrequencyHz - 100.0)).First();
        Assert.True(near100.MagnitudeDb < -9.0, $"Expected deep SBIR notch near 100 Hz, got {near100.MagnitudeDb} dB.");
    }

    [Fact]
    public async Task PlacementSbir_SymmetryScoreDropsMonotonicallyWithLateralOffset()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        double[] offsets = [0.0, 0.25, 0.60, 1.00];
        var scores = new List<int>();

        foreach (double off in offsets)
        {
            var req = new SpeakerPlacementSbirRequest(5.0, 6.4, 2.0, 1.38, 3.94, off, 30.0);
            SpeakerPlacementSbirResponse? res = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", req))
                .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
            Assert.NotNull(res);
            scores.Add(res.StereoSymmetryScore);
        }

        Assert.True(scores[0] > scores[1]);
        Assert.True(scores[1] > scores[2]);
        Assert.True(scores[2] > scores[3]);
    }

    [Fact]
    public async Task PlacementSbir_RejectsOutOfBoundsRoomDimensionsWith400ValidationProblem()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var tooSmall = new SpeakerPlacementSbirRequest(2.5, 3.2, 0.8, 0.6, 2.5, 0.0, 15.0);
        var tooLarge = new SpeakerPlacementSbirRequest(9.0, 12.0, 1.5, 1.5, 5.0, 0.0, 15.0);

        HttpResponseMessage r1 = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", tooSmall);
        HttpResponseMessage r2 = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", tooLarge);

        Assert.Equal(HttpStatusCode.BadRequest, r1.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, r2.StatusCode);
    }

    [Fact]
    public async Task PlacementSbir_RejectsOverlappingSpeakersAndInvalidListenerDepthWith400()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        // sideWallDistanceMeters = 2.0 in a 4.0m wide room => 0m speaker separation
        var overlapping = new SpeakerPlacementSbirRequest(4.0, 6.0, 1.0, 2.0, 3.5, 0.0, 15.0);
        // Listener ahead of the speaker baffle plane
        var listenerTooForward = new SpeakerPlacementSbirRequest(4.8, 6.2, 2.0, 1.2, 2.1, 0.0, 15.0);

        HttpResponseMessage r1 = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", overlapping);
        HttpResponseMessage r2 = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", listenerTooForward);

        Assert.Equal(HttpStatusCode.BadRequest, r1.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, r2.StatusCode);
    }

    [Fact]
    public async Task PlacementSbir_RejectsOutOfRangeToeInAndExcessiveLateralOffsetWith400()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var badToeIn = new SpeakerPlacementSbirRequest(4.8, 6.2, 1.2, 1.1, 3.5, 0.0, 45.0);
        var outsideRoomLateral = new SpeakerPlacementSbirRequest(4.8, 6.2, 1.2, 1.1, 3.5, 2.4, 20.0);

        HttpResponseMessage r1 = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", badToeIn);
        HttpResponseMessage r2 = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", outsideRoomLateral);

        Assert.Equal(HttpStatusCode.BadRequest, r1.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, r2.StatusCode);
    }

    [Fact]
    public async Task PlacementSbir_NarrowRoomAndWideShallowRoomOptimizersRespectPhysicalBounds()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var narrowReq = new SpeakerPlacementSbirRequest(3.5, 4.0, 0.7, 0.6, 2.8, 0.0, 12.0);
        var wideShallowReq = new SpeakerPlacementSbirRequest(7.5, 4.0, 0.8, 1.0, 3.1, 0.0, 12.0);

        SpeakerPlacementSbirResponse? narrow = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", narrowReq))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        SpeakerPlacementSbirResponse? wideShallow = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", wideShallowReq))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);

        Assert.NotNull(narrow);
        Assert.NotNull(wideShallow);

        Assert.True(narrow.OptimalPlacementCm.ProjectedFrontNullHz < 80.0);
        Assert.True(narrow.OptimalPlacementCm.ProjectedSideNullHz < 80.0);
        Assert.True(narrow.OptimalPlacementCm.ListenerCm.YCm <= 340.0);

        Assert.True(wideShallow.OptimalPlacementCm.ProjectedFrontNullHz < 80.0);
        Assert.True(wideShallow.OptimalPlacementCm.ProjectedSideNullHz < 80.0);
        Assert.True(wideShallow.OptimalPlacementCm.ListenerCm.YCm <= 340.0);
        Assert.True(wideShallow.OptimalPlacementCm.SpeakerSeparationCm >= 115.0);
    }

    [Fact]
    public async Task PlacementSbir_IncludesHardenedSecurityHeaders()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var req = new SpeakerPlacementSbirRequest(4.8, 6.2, 1.8, 1.3, 3.9, 0.0, 28.0);
        HttpResponseMessage resp = await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", req);

        Assert.Equal(HttpStatusCode.OK, resp.StatusCode);
        Assert.Equal("nosniff", resp.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("strict-origin-when-cross-origin", resp.Headers.GetValues("Referrer-Policy").Single());
        Assert.Equal("DENY", resp.Headers.GetValues("X-Frame-Options").Single());
    }

    [Fact]
    public async Task PlacementSbir_ToeInAlignmentImprovesCardasScoreOverParallelPlacement()
    {
        await using var factory = new WebApplicationFactory<Program>();
        using HttpClient client = factory.CreateClient();

        var aimed = new SpeakerPlacementSbirRequest(4.8, 6.2, 2.15, 1.32, 4.02, 0.0, 30.0);
        var parallel = aimed with { ToeInDegrees = 0.0 };

        SpeakerPlacementSbirResponse? aimedRes = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", aimed))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);
        SpeakerPlacementSbirResponse? parallelRes = await (await client.PostAsJsonAsync("/api/v1/acoustics/placement-sbir", parallel))
            .Content.ReadFromJsonAsync<SpeakerPlacementSbirResponse>(JsonOpts);

        Assert.NotNull(aimedRes);
        Assert.NotNull(parallelRes);
        Assert.True(aimedRes.ToeInErrorDegrees < 1.0);
        Assert.True(parallelRes.ToeInErrorDegrees > 25.0);
        Assert.True(aimedRes.CardasScore > parallelRes.CardasScore);
        Assert.True(aimedRes.StereoSymmetryScore > parallelRes.StereoSymmetryScore);
    }
}
