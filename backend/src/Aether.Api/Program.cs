using System.Text.Json;
using System.Text.Json.Serialization;
using Aether.Domain.Models;
using Aether.Domain.Services;
using Microsoft.AspNetCore.Http.Json;

WebApplicationBuilder builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<JsonOptions>(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull;
});

builder.Services.AddProblemDetails();
builder.Services.AddCors(options =>
{
    string[] allowedOrigins = builder.Configuration
        .GetSection("Cors:AllowedOrigins")
        .Get<string[]>() ??
    [
        "http://localhost:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "https://tvt987.github.io"
    ];

    options.AddPolicy("AetherCors", policy =>
    {
        policy.WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod();
    });
});

builder.Services.AddSingleton<ISpeakerCatalogService, SpeakerCatalogService>();
builder.Services.AddSingleton<IRoomAcousticsService, RoomAcousticsService>();
builder.Services.AddSingleton<ISpeakerPlacementSbirService, SpeakerPlacementSbirService>();
builder.Services.AddSingleton<IBiquadDspService, BiquadDspService>();
builder.Services.AddSingleton<IBuildReservationService, InMemoryBuildReservationService>();

WebApplication app = builder.Build();

app.UseExceptionHandler();
app.UseCors("AetherCors");

// Strict API security headers middleware
app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    await next();
});

app.MapGet("/health", () => Results.Ok(new
{
    status = "healthy",
    service = "aether-acoustics-api",
    version = "5.0.0",
    runtime = ".NET 10",
    timestampUtc = DateTimeOffset.UtcNow
}));

app.MapGet("/api/v1/speakers", (string? category, ISpeakerCatalogService catalog) =>
{
    IReadOnlyList<SpeakerCatalogItem> items = catalog.GetCatalog(category);
    return Results.Ok(new
    {
        count = items.Count,
        category = string.IsNullOrWhiteSpace(category) ? "all" : category.Trim().ToLowerInvariant(),
        items
    });
});

app.MapPost("/api/v1/acoustics/room-analyze", (
    RoomAnalyzeRequest request,
    IRoomAcousticsService roomService) =>
{
    var errors = new Dictionary<string, string[]>();

    if (request.LengthMeters is < 3.0 or > 10.0)
        errors["lengthMeters"] = ["Length must be between 3.0 and 10.0 meters."];
    if (request.WidthMeters is < 2.5 or > 8.0)
        errors["widthMeters"] = ["Width must be between 2.5 and 8.0 meters."];
    if (request.HeightMeters is < 2.4 or > 4.5)
        errors["heightMeters"] = ["Height must be between 2.4 and 4.5 meters."];
    if (!RoomAcousticsService.IsSupportedPreset(request.SurfacePreset))
        errors["surfacePreset"] = ["SurfacePreset must be 'bare-concrete', 'timber-living-room', or 'treated-mastering-suite'."];
    if (request.BassTraps is < 0 or > 16)
        errors["bassTraps"] = ["BassTraps must be between 0 and 16."];
    if (request.BroadbandAbsorbers is < 0 or > 24)
        errors["broadbandAbsorbers"] = ["BroadbandAbsorbers must be between 0 and 24."];
    if (request.QrdDiffusers is < 0 or > 16)
        errors["qrdDiffusers"] = ["QrdDiffusers must be between 0 and 16."];

    if (errors.Count > 0)
    {
        return Results.ValidationProblem(errors, title: "Invalid room acoustics parameters");
    }

    RoomAnalyzeResponse analysis = roomService.Analyze(request);
    return Results.Ok(analysis);
});

app.MapPost("/api/v1/acoustics/placement-sbir", (
    SpeakerPlacementSbirRequest request,
    ISpeakerPlacementSbirService placementService) =>
{
    var errors = new Dictionary<string, string[]>();

    if (request.RoomWidthMeters is < 3.5 or > 7.5)
        errors["roomWidthMeters"] = ["RoomWidthMeters must be between 3.5 and 7.5 meters."];
    if (request.RoomLengthMeters is < 4.0 or > 9.0)
        errors["roomLengthMeters"] = ["RoomLengthMeters must be between 4.0 and 9.0 meters."];

    double maxFront = Math.Min(2.8, request.RoomLengthMeters - 1.2);
    if (request.FrontWallDistanceMeters < 0.25 || request.FrontWallDistanceMeters > maxFront)
        errors["frontWallDistanceMeters"] = [$"FrontWallDistanceMeters must be between 0.25 and {maxFront:F2} meters."];

    double maxSide = request.RoomWidthMeters / 2.0 - 0.35;
    if (request.SideWallDistanceMeters < 0.25 || request.SideWallDistanceMeters > maxSide)
        errors["sideWallDistanceMeters"] = [$"SideWallDistanceMeters must be between 0.25 and {maxSide:F2} meters so L/R speakers maintain >= 0.70m separation."];

    double minListenerY = request.FrontWallDistanceMeters + 0.5;
    double maxListenerY = request.RoomLengthMeters - 0.3;
    if (request.ListenerDistanceFromFrontMeters < minListenerY || request.ListenerDistanceFromFrontMeters > maxListenerY)
        errors["listenerDistanceFromFrontMeters"] = [$"ListenerDistanceFromFrontMeters must be between {minListenerY:F2} and {maxListenerY:F2} meters."];

    double maxLateral = Math.Max(0.25, request.RoomWidthMeters / 2.0 - 0.25);
    if (Math.Abs(request.ListenerLateralOffsetMeters) > maxLateral)
        errors["listenerLateralOffsetMeters"] = [$"ListenerLateralOffsetMeters must be within +/- {maxLateral:F2} meters."];

    if (request.ToeInDegrees is < 0.0 or > 35.0)
        errors["toeInDegrees"] = ["ToeInDegrees must be between 0 and 35 degrees."];

    if (errors.Count > 0)
    {
        return Results.ValidationProblem(errors, title: "Invalid speaker placement SBIR parameters");
    }

    SpeakerPlacementSbirResponse response = placementService.Analyze(request);
    return Results.Ok(response);
});

app.MapPost("/api/v1/dsp/biquad-response", (
    BiquadResponseRequest request,
    IBiquadDspService dspService) =>
{
    var errors = new Dictionary<string, string[]>();

    if (request.SampleRateHz is < 22050 or > 192000)
        errors["sampleRateHz"] = ["SampleRateHz must be between 22050 and 192000 Hz."];

    if (request.Filters is null || request.Filters.Count == 0 || request.Filters.Count > 16)
    {
        errors["filters"] = ["Provide between 1 and 16 biquad filters."];
    }
    else
    {
        double nyquist = request.SampleRateHz / 2.0;
        for (int i = 0; i < request.Filters.Count; i++)
        {
            BiquadFilterSpec f = request.Filters[i];
            if (!BiquadDspService.IsSupportedFilterType(f.Type))
                errors[$"filters[{i}].type"] = ["Filter type must be 'peaking', 'lowshelf', or 'highshelf'."];
            if (f.FrequencyHz <= 10.0 || f.FrequencyHz >= nyquist)
                errors[$"filters[{i}].frequencyHz"] = [$"FrequencyHz must be strictly between 10 and Nyquist ({nyquist:F0} Hz)."];
            if (f.GainDb is < -24.0 or > 24.0)
                errors[$"filters[{i}].gainDb"] = ["GainDb must be between -24.0 and +24.0 dB."];
            if (f.Q is < 0.15 or > 24.0)
                errors[$"filters[{i}].q"] = ["Q must be between 0.15 and 24.0."];
        }
    }

    if (errors.Count > 0)
    {
        return Results.ValidationProblem(errors, title: "Invalid biquad DSP filter specification");
    }

    BiquadResponseResult response = dspService.ComputeCascadeResponse(request);
    return Results.Ok(response);
});

app.MapPost("/api/v1/builds/reserve", (
    HttpContext httpContext,
    BuildReservationRequest request,
    IBuildReservationService reservationService) =>
{
    if (!httpContext.Request.Headers.TryGetValue("Idempotency-Key", out var rawKey) ||
        string.IsNullOrWhiteSpace(rawKey.ToString()))
    {
        return Results.Problem(
            statusCode: StatusCodes.Status400BadRequest,
            title: "Missing Idempotency-Key header",
            detail: "A non-empty 'Idempotency-Key' HTTP header is required to reserve a serialized build slot.");
    }

    string idempotencyKey = rawKey.ToString().Trim();
    if (idempotencyKey.Length > 128)
    {
        return Results.Problem(
            statusCode: StatusCodes.Status400BadRequest,
            title: "Invalid Idempotency-Key header",
            detail: "Idempotency-Key must not exceed 128 characters.");
    }

    var errors = new Dictionary<string, string[]>();
    if (string.IsNullOrWhiteSpace(request.SkuId))
        errors["skuId"] = ["SkuId is required."];
    if (string.IsNullOrWhiteSpace(request.FinishId))
        errors["finishId"] = ["FinishId is required."];
    if (string.IsNullOrWhiteSpace(request.StandId))
        errors["standId"] = ["StandId is required."];
    if (string.IsNullOrWhiteSpace(request.CustomerEmail) || !request.CustomerEmail.Contains('@'))
        errors["customerEmail"] = ["A valid CustomerEmail is required."];
    if (!string.IsNullOrEmpty(request.Engraving) && request.Engraving.Trim().Length > 16)
        errors["engraving"] = ["Engraving must not exceed 16 characters."];

    if (errors.Count > 0)
    {
        return Results.ValidationProblem(errors, title: "Invalid bespoke build reservation request");
    }

    BuildReservationOutcome outcome = reservationService.ReserveBuildSlot(idempotencyKey, request);

    return outcome.Status switch
    {
        BuildReservationStatus.Created => Results.Created(
            $"/api/v1/builds/{outcome.Reservation!.ReservationId}",
            outcome.Reservation),
        BuildReservationStatus.Replayed => Results.Ok(outcome.Reservation),
        BuildReservationStatus.SkuNotFound => Results.Problem(
            statusCode: StatusCodes.Status404NotFound,
            title: "Acoustic SKU not found",
            detail: outcome.ErrorMessage,
            extensions: new Dictionary<string, object?> { ["errorCode"] = outcome.ErrorCode }),
        BuildReservationStatus.ConflictPayloadMismatch or BuildReservationStatus.ConflictSlotExhausted =>
            Results.Problem(
                statusCode: StatusCodes.Status409Conflict,
                title: outcome.Status == BuildReservationStatus.ConflictPayloadMismatch
                    ? "Idempotency key payload mismatch"
                    : "Build slot exhausted",
                detail: outcome.ErrorMessage,
                extensions: new Dictionary<string, object?> { ["errorCode"] = outcome.ErrorCode }),
        _ => Results.Problem(statusCode: StatusCodes.Status500InternalServerError)
    };
});

app.Run();

public partial class Program;
