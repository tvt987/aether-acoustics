using Aether.Domain.Models;

namespace Aether.Domain.Services;

public interface ISpeakerPlacementSbirService
{
    SpeakerPlacementSbirResponse Analyze(SpeakerPlacementSbirRequest request);
    double ComputeQuarterWaveNullHz(double distanceMeters);
    double EvaluateSbirMagnitudeDb(double freqHz, double frontWallDistanceM, double sideWallDistanceM);
    SpeakerPlacementSbirRequest ComputeOptimalCardasPlacement(double roomWidthM, double roomLengthM);
}

public sealed class SpeakerPlacementSbirService : ISpeakerPlacementSbirService
{
    public const double SpeedOfSoundMs = 343.0;
    public const double GoldenRatio = 1.61803398875;
    public const double CardasSideRatio = 0.276;
    public const double CardasFrontRatio = 0.447;
    public const double PunchBandMinHz = 80.0;
    public const double PunchBandMaxHz = 250.0;

    private static readonly double EquilateralHeightFactor = Math.Sqrt(3.0) / 2.0;

    public double ComputeQuarterWaveNullHz(double distanceMeters)
    {
        double safeD = Math.Max(0.15, distanceMeters);
        return Round(SpeedOfSoundMs / (4.0 * safeD), 1);
    }

    public double EvaluateSbirMagnitudeDb(double freqHz, double frontWallDistanceM, double sideWallDistanceM)
    {
        double f = Math.Max(20.0, freqHz);
        const double refPathM = 2.4;

        double attenFront = refPathM / (refPathM + 2.0 * frontWallDistanceM);
        double attenSide = refPathM / (refPathM + 2.0 * sideWallDistanceM);
        double rhoFront = (0.94 * attenFront) / (1.0 + Math.Pow(f / 285.0, 2));
        double rhoSide = (0.80 * attenSide) / (1.0 + Math.Pow(f / 340.0, 2));

        double phiFront = (4.0 * Math.PI * f * frontWallDistanceM) / SpeedOfSoundMs;
        double phiSide = (4.0 * Math.PI * f * sideWallDistanceM) / SpeedOfSoundMs;

        double re = 1.0 + rhoFront * Math.Cos(phiFront) + rhoSide * Math.Cos(phiSide);
        double im = -rhoFront * Math.Sin(phiFront) - rhoSide * Math.Sin(phiSide);
        double mag = Math.Max(0.06, Math.Sqrt(re * re + im * im));
        double db = 20.0 * Math.Log10(mag);
        return Round(Math.Clamp(db, -24.0, 9.0), 2);
    }

    public SpeakerPlacementSbirRequest ComputeOptimalCardasPlacement(double roomWidthM, double roomLengthM)
    {
        double w = Round(Math.Clamp(roomWidthM, 3.5, 7.5), 2);
        double l = Round(Math.Clamp(roomLengthM, 4.0, 9.0), 2);

        double maxSide = Round(Math.Max(0.35, w / 2.0 - 0.45), 2);
        double maxFront = Round(Math.Min(2.80, l - 1.50), 2);

        const double minSub80M = 1.10;
        const double minRearClearanceM = 0.65;

        double dSide = Math.Max(CardasSideRatio * w, Math.Min(minSub80M, (w - 1.24) / 2.0));
        dSide = Math.Clamp(dSide, 0.30, maxSide);

        double dFront = Math.Max(CardasFrontRatio * w, dSide * GoldenRatio);
        dFront = Math.Clamp(dFront, minSub80M, maxFront);

        double separation = w - 2.0 * dSide;
        double listenerY = dFront + EquilateralHeightFactor * separation;

        if (listenerY > l - minRearClearanceM)
        {
            double availableDepth = l - minRearClearanceM;
            double maxFrontForCurrentSep = availableDepth - EquilateralHeightFactor * separation;

            if (maxFrontForCurrentSep >= minSub80M && Math.Abs(maxFrontForCurrentSep - dSide) >= 0.35)
            {
                dFront = Math.Clamp(maxFrontForCurrentSep, minSub80M, maxFront);
            }
            else
            {
                dFront = Math.Clamp(1.12, 0.30, maxFront);
                double maxSep = Math.Max(1.15, (availableDepth - dFront) / EquilateralHeightFactor);
                double neededSide = (w - maxSep) / 2.0;
                dSide = Math.Clamp(Math.Max(dSide, neededSide), 0.30, maxSide);

                if (Math.Abs(dSide - dFront) < 0.36)
                {
                    dSide = Math.Clamp(dFront * 1.48, 0.30, maxSide);
                }
            }

            separation = w - 2.0 * dSide;
            listenerY = dFront + EquilateralHeightFactor * separation;
        }

        dSide = Round(Math.Clamp(dSide, 0.30, maxSide), 2);
        dFront = Round(Math.Clamp(dFront, 0.30, maxFront), 2);
        separation = w - 2.0 * dSide;

        double minListenerY = Round(dFront + 0.85, 2);
        double maxListenerY = Round(l - 0.45, 2);
        listenerY = Round(Math.Clamp(dFront + EquilateralHeightFactor * separation, minListenerY, maxListenerY), 2);

        double idealToeIn = Math.Round(
            Math.Clamp(
                Math.Atan2(separation / 2.0, Math.Max(0.1, listenerY - dFront)) * 180.0 / Math.PI,
                0.0,
                35.0),
            MidpointRounding.AwayFromZero);

        return new SpeakerPlacementSbirRequest(
            RoomWidthMeters: w,
            RoomLengthMeters: l,
            FrontWallDistanceMeters: dFront,
            SideWallDistanceMeters: dSide,
            ListenerDistanceFromFrontMeters: listenerY,
            ListenerLateralOffsetMeters: 0.0,
            ToeInDegrees: idealToeIn);
    }

    public SpeakerPlacementSbirResponse Analyze(SpeakerPlacementSbirRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        CoreMetrics core = ComputeCoreMetrics(request);
        SpeakerPlacementSbirRequest optimalReq = ComputeOptimalCardasPlacement(
            request.RoomWidthMeters,
            request.RoomLengthMeters);
        CoreMetrics optCore = ComputeCoreMetrics(optimalReq);

        var optimalCm = new OptimalCardasPlacementCm(
            LeftSpeakerCm: new SpeakerCoordinateCm(Round(optCore.LeftSpeakerXM * 100.0, 1), Round(optCore.FrontWallM * 100.0, 1)),
            RightSpeakerCm: new SpeakerCoordinateCm(Round(optCore.RightSpeakerXM * 100.0, 1), Round(optCore.FrontWallM * 100.0, 1)),
            ListenerCm: new SpeakerCoordinateCm(Round(optCore.ListenerXM * 100.0, 1), Round(optCore.ListenerYM * 100.0, 1)),
            FrontWallDistanceCm: Round(optCore.FrontWallM * 100.0, 1),
            SideWallDistanceCm: Round(optCore.SideWallM * 100.0, 1),
            SpeakerSeparationCm: Round(optCore.SpeakerSeparationM * 100.0, 1),
            RecommendedToeInDegrees: optCore.ToeInDeg,
            ProjectedFrontNullHz: optCore.FrontNullHz,
            ProjectedSideNullHz: optCore.SideNullHz,
            ProjectedCardasScore: optCore.CardasScore);

        return new SpeakerPlacementSbirResponse(
            RoomWidthMeters: Round(core.RoomWidthM, 2),
            RoomLengthMeters: Round(core.RoomLengthM, 2),
            FrontWallDistanceMeters: Round(core.FrontWallM, 2),
            SideWallDistanceMeters: Round(core.SideWallM, 2),
            ListenerDistanceFromFrontMeters: Round(core.ListenerYM, 2),
            ListenerLateralOffsetMeters: Round(core.LateralOffsetM, 2),
            ToeInDegrees: Round(core.ToeInDeg, 1),
            SpeakerSeparationMeters: Round(core.SpeakerSeparationM, 3),
            RearWallClearanceMeters: Round(core.RearClearanceM, 3),
            LeftPathMeters: Round(core.LeftPathM, 3),
            RightPathMeters: Round(core.RightPathM, 3),
            PathDeltaCm: core.PathDeltaCm,
            StereoApexAngleDegrees: core.StereoApexAngleDeg,
            EquilateralAngleErrorDegrees: core.EquilateralAngleErrorDeg,
            IdealToeInDegrees: core.IdealToeInDeg,
            ToeInErrorDegrees: core.ToeInErrorDeg,
            InterAuralTimeDelayMs: core.ItdMs,
            SignedItdMs: core.SignedItdMs,
            StereoSymmetryScore: core.StereoSymmetryScore,
            FrontWallNullHz: core.FrontNullHz,
            FrontWallPeakHz: core.FrontPeakHz,
            FrontWallThirdNullHz: core.FrontThirdNullHz,
            SideWallNullHz: core.SideNullHz,
            SideWallPeakHz: core.SidePeakHz,
            SideWallThirdNullHz: core.SideThirdNullHz,
            FrontNullInPunchBand: core.FrontNullInPunchBand,
            SideNullInPunchBand: core.SideNullInPunchBand,
            NullOverlapWarning: core.NullOverlapWarning,
            BoundaryStaggerRatio: core.BoundaryStaggerRatio,
            WorstPunchBandDipDb: core.WorstPunchBandDipDb,
            CardasScore: core.CardasScore,
            CardasGrade: core.CardasGrade,
            OptimalPlacementCm: optimalCm,
            FrequencyDipCurve: core.DipCurve);
    }

    private CoreMetrics ComputeCoreMetrics(SpeakerPlacementSbirRequest req)
    {
        double w = req.RoomWidthMeters;
        double l = req.RoomLengthMeters;
        double dFront = req.FrontWallDistanceMeters;
        double dSide = req.SideWallDistanceMeters;
        double listenerY = req.ListenerDistanceFromFrontMeters;
        double lateralOffset = req.ListenerLateralOffsetMeters;
        double toeInDeg = req.ToeInDegrees;

        double leftX = dSide;
        double rightX = w - dSide;
        double listenerX = w / 2.0 + lateralOffset;
        double separation = Math.Max(0.5, rightX - leftX);
        double rearClearance = Math.Max(0.0, l - listenerY);

        double leftPath = Math.Sqrt(Math.Pow(listenerX - leftX, 2) + Math.Pow(listenerY - dFront, 2));
        double rightPath = Math.Sqrt(Math.Pow(listenerX - rightX, 2) + Math.Pow(listenerY - dFront, 2));

        double signedPathDelta = rightPath - leftPath;
        double pathDeltaCm = Round(Math.Abs(signedPathDelta) * 100.0, 1);
        double signedItdMs = Round((signedPathDelta / SpeedOfSoundMs) * 1000.0, 2);
        double itdMs = Round(Math.Abs(signedItdMs), 2);

        double cosApex = Math.Clamp(
            (leftPath * leftPath + rightPath * rightPath - separation * separation) /
            Math.Max(0.0001, 2.0 * leftPath * rightPath),
            -1.0,
            1.0);
        double apexDeg = Round(Math.Acos(cosApex) * 180.0 / Math.PI, 1);
        double eqErrorDeg = Round(Math.Abs(apexDeg - 60.0), 1);

        double depthToListener = Math.Max(0.15, listenerY - dFront);
        double idealToeInDeg = Round(
            Math.Clamp(Math.Atan2(separation / 2.0, depthToListener) * 180.0 / Math.PI, 0.0, 35.0),
            1);
        double toeInErrorDeg = Round(Math.Abs(toeInDeg - idealToeInDeg), 1);

        double frontNullHz = ComputeQuarterWaveNullHz(dFront);
        double frontPeakHz = Round(SpeedOfSoundMs / (2.0 * dFront), 1);
        double frontThirdNullHz = Round((3.0 * SpeedOfSoundMs) / (4.0 * dFront), 1);

        double sideNullHz = ComputeQuarterWaveNullHz(dSide);
        double sidePeakHz = Round(SpeedOfSoundMs / (2.0 * dSide), 1);
        double sideThirdNullHz = Round((3.0 * SpeedOfSoundMs) / (4.0 * dSide), 1);

        bool frontInPunch = frontNullHz is >= PunchBandMinHz and <= PunchBandMaxHz;
        bool sideInPunch = sideNullHz is >= PunchBandMinHz and <= PunchBandMaxHz;

        double minD = Math.Min(dFront, dSide);
        double maxD = Math.Max(dFront, dSide);
        double staggerRatio = Round(maxD / Math.Max(0.1, minD), 2);
        bool overlapWarn = Math.Abs(frontNullHz - sideNullHz) / Math.Max(frontNullHz, sideNullHz) < 0.16;

        var curve = new List<SbirFrequencyDipPoint>(36);
        const int pointCount = 36;
        for (int i = 0; i < pointCount; i++)
        {
            double ratio = i / (double)(pointCount - 1);
            double freq = Round(30.0 * Math.Pow(400.0 / 30.0, ratio), 1);
            double magDb = EvaluateSbirMagnitudeDb(freq, dFront, dSide);
            curve.Add(new SbirFrequencyDipPoint(freq, magDb));
        }

        double worstPunchDip = 0.0;
        for (int f = (int)PunchBandMinHz; f <= (int)PunchBandMaxHz; f += 5)
        {
            double db = EvaluateSbirMagnitudeDb(f, dFront, dSide);
            if (db < worstPunchDip) worstPunchDip = db;
        }
        worstPunchDip = Round(worstPunchDip, 2);

        double itdScore = Math.Clamp(1.0 - itdMs / 1.4, 0.0, 1.0);
        double apexSymScore = Math.Clamp(1.0 - eqErrorDeg / 28.0, 0.0, 1.0);
        double toeScore = Math.Clamp(1.0 - Math.Max(0.0, toeInErrorDeg - 3.0) / 28.0, 0.0, 1.0);
        double rearScore = Math.Clamp((rearClearance - 0.35) / 0.85, 0.2, 1.0);
        int symmetryScore = (int)Math.Round(
            Math.Clamp(itdScore * 52.0 + apexSymScore * 24.0 + toeScore * 14.0 + rearScore * 10.0, 0.0, 100.0),
            MidpointRounding.AwayFromZero);

        double sbirClearancePts = 36.0;
        if (frontInPunch) sbirClearancePts -= 15.0;
        if (sideInPunch) sbirClearancePts -= 12.0;
        if (overlapWarn) sbirClearancePts -= 9.0;
        double punchDipPenalty = Math.Clamp((Math.Abs(worstPunchDip) - 4.5) * 0.9, 0.0, 8.0);
        sbirClearancePts = Math.Clamp(sbirClearancePts - punchDipPenalty, 0.0, 36.0);

        double staggerDelta = Math.Abs(staggerRatio - GoldenRatio);
        double staggerPts = Math.Clamp(16.0 * (1.0 - staggerDelta / 0.95), 0.0, 16.0);
        double cardasTargetSide = CardasSideRatio * w;
        double cardasTargetFront = CardasFrontRatio * w;
        double sideProximity = Math.Clamp(1.0 - Math.Abs(dSide - cardasTargetSide) / (w * 0.25), 0.0, 1.0);
        double frontProximity = Math.Clamp(1.0 - Math.Abs(dFront - cardasTargetFront) / (w * 0.30), 0.0, 1.0);
        double cardasRatioPts = staggerPts + (sideProximity * 4.0 + frontProximity * 4.0);

        double equilateralPts = Math.Clamp(18.0 * (1.0 - eqErrorDeg / 22.0), 0.0, 18.0);
        double toeInPts = Math.Clamp(7.0 * (1.0 - Math.Max(0.0, toeInErrorDeg - 2.5) / 25.0), 0.0, 7.0);
        double symmetryPts = Math.Clamp(11.0 * itdScore, 0.0, 11.0);
        double rearPts = Math.Clamp(4.0 * Math.Clamp((rearClearance - 0.35) / 0.45, 0.0, 1.0), 0.0, 4.0);

        int cardasScore = (int)Math.Round(
            Math.Clamp(sbirClearancePts + cardasRatioPts + equilateralPts + toeInPts + symmetryPts + rearPts, 0.0, 100.0),
            MidpointRounding.AwayFromZero);

        string grade = cardasScore switch
        {
            >= 92 => "A+",
            >= 82 => "A",
            >= 68 => "B",
            >= 52 => "C",
            _ => "D"
        };

        return new CoreMetrics(
            RoomWidthM: w,
            RoomLengthM: l,
            FrontWallM: dFront,
            SideWallM: dSide,
            LeftSpeakerXM: leftX,
            RightSpeakerXM: rightX,
            ListenerXM: listenerX,
            ListenerYM: listenerY,
            LateralOffsetM: lateralOffset,
            ToeInDeg: toeInDeg,
            SpeakerSeparationM: separation,
            RearClearanceM: rearClearance,
            LeftPathM: leftPath,
            RightPathM: rightPath,
            PathDeltaCm: pathDeltaCm,
            StereoApexAngleDeg: apexDeg,
            EquilateralAngleErrorDeg: eqErrorDeg,
            IdealToeInDeg: idealToeInDeg,
            ToeInErrorDeg: toeInErrorDeg,
            ItdMs: itdMs,
            SignedItdMs: signedItdMs,
            StereoSymmetryScore: symmetryScore,
            FrontNullHz: frontNullHz,
            FrontPeakHz: frontPeakHz,
            FrontThirdNullHz: frontThirdNullHz,
            SideNullHz: sideNullHz,
            SidePeakHz: sidePeakHz,
            SideThirdNullHz: sideThirdNullHz,
            FrontNullInPunchBand: frontInPunch,
            SideNullInPunchBand: sideInPunch,
            NullOverlapWarning: overlapWarn,
            BoundaryStaggerRatio: staggerRatio,
            WorstPunchBandDipDb: worstPunchDip,
            CardasScore: cardasScore,
            CardasGrade: grade,
            DipCurve: curve);
    }

    private static double Round(double value, int decimals) =>
        Math.Round(value, decimals, MidpointRounding.AwayFromZero);

    private sealed record CoreMetrics(
        double RoomWidthM,
        double RoomLengthM,
        double FrontWallM,
        double SideWallM,
        double LeftSpeakerXM,
        double RightSpeakerXM,
        double ListenerXM,
        double ListenerYM,
        double LateralOffsetM,
        double ToeInDeg,
        double SpeakerSeparationM,
        double RearClearanceM,
        double LeftPathM,
        double RightPathM,
        double PathDeltaCm,
        double StereoApexAngleDeg,
        double EquilateralAngleErrorDeg,
        double IdealToeInDeg,
        double ToeInErrorDeg,
        double ItdMs,
        double SignedItdMs,
        int StereoSymmetryScore,
        double FrontNullHz,
        double FrontPeakHz,
        double FrontThirdNullHz,
        double SideNullHz,
        double SidePeakHz,
        double SideThirdNullHz,
        bool FrontNullInPunchBand,
        bool SideNullInPunchBand,
        bool NullOverlapWarning,
        double BoundaryStaggerRatio,
        double WorstPunchBandDipDb,
        int CardasScore,
        string CardasGrade,
        IReadOnlyList<SbirFrequencyDipPoint> DipCurve);
}
