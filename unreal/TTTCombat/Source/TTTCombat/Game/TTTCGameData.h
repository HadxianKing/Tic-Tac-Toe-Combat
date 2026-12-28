#pragma once
// Loads the tuned numbers exported from the web game (Content/Data/*.json).
#include "CoreMinimal.h"
#include "TTTCCore/TTTCMath.h"

struct FTTTCShape { bool bSphere = false; tttc::Vec3 HalfExtents; double Radius = 0; };
struct FTTTCBody { FName Name; double Mass = 1; tttc::Vec3 Position; tttc::Quat Rotation; double LinearDamping = .01, AngularDamping = .01; FTTTCShape Shape; };
struct FTTTCJoint { bool bHinge = false; FName A, B; tttc::Vec3 PivotA, PivotB, AxisA, AxisB; double Angle = 0, TwistAngle = 0; };

struct FTTTCRagdollData
{
	TArray<FTTTCBody> Bodies;
	TArray<FTTTCJoint> Joints;
	const FTTTCBody* Find(FName N) const { return Bodies.FindByPredicate([N](const FTTTCBody& B) { return B.Name == N; }); }
};

namespace TTTCData
{
	// Reads Content/Data/<Name>; returns nullptr with a log line if the file is missing.
	TSharedPtr<class FJsonObject> LoadJson(const FString& Name);
	bool LoadRagdoll(FTTTCRagdollData& Out);
}
