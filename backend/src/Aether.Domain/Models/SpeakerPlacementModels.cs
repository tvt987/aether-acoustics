namespace Aether.Domain.Models;

public sealed record SpeakerPlacementSbirRequest(
    double RoomWidthMeters,
    double RoomLengthMeters,
    double FrontWallDistanceMeters,
    double SideWallDistanceMeters,
    double ListenerDistanceFromFrontMeters,
    double ListenerLateralOffsetMeters = 0.0,
    double ToeInDegrees = 18.0);

public sealed record SpeakerCoordinateCm(
    double XCm,
    double YCm);

public sealed record SbirFrequencyDipPoint(
    double FrequencyHz,
    double MagnitudeDb);

public sealed record OptimalCardasPlacementCm(
    SpeakerCoordinateCm LeftSpeakerCm,
    SpeakerCoordinateCm RightSpeakerCm,
    SpeakerCoordinateCm ListenerCm,
    double FrontWallDistanceCm,
    double SideWallDistanceCm,
    double SpeakerSeparationCm,
    double RecommendedToeInDegrees,
    double ProjectedFrontNullHz,
    double ProjectedSideNullHz,
    int ProjectedCardasScore);

public sealed record SpeakerPlacementSbirResponse(
    double RoomWidthMeters,
    double RoomLengthMeters,
    double FrontWallDistanceMeters,
    double SideWallDistanceMeters,
    double ListenerDistanceFromFrontMeters,
    double ListenerLateralOffsetMeters,
    double ToeInDegrees,
    double SpeakerSeparationMeters,
    double RearWallClearanceMeters,
    double LeftPathMeters,
    double RightPathMeters,
    double PathDeltaCm,
    double StereoApexAngleDegrees,
    double EquilateralAngleErrorDegrees,
    double IdealToeInDegrees,
    double ToeInErrorDegrees,
    double InterAuralTimeDelayMs,
    double SignedItdMs,
    int StereoSymmetryScore,
    double FrontWallNullHz,
    double FrontWallPeakHz,
    double FrontWallThirdNullHz,
    double SideWallNullHz,
    double SideWallPeakHz,
    double SideWallThirdNullHz,
    bool FrontNullInPunchBand,
    bool SideNullInPunchBand,
    bool NullOverlapWarning,
    double BoundaryStaggerRatio,
    double WorstPunchBandDipDb,
    int CardasScore,
    string CardasGrade,
    OptimalCardasPlacementCm OptimalPlacementCm,
    IReadOnlyList<SbirFrequencyDipPoint> FrequencyDipCurve);
