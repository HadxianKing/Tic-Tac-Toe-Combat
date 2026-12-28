#pragma once
// Web game coordinates (metres, +Y up, right-handed) <-> Unreal (centimetres, +Z up,
// left-handed). Unreal = (web.x, web.z, web.y) * 100; a rotation (x, y, z, w) maps to
// (-x, -z, -y, w). The rules core works in web coordinates so its numbers match the web tests.
#include "CoreMinimal.h"
#include "TTTCCore/TTTCMath.h"

namespace TTTCConvert
{
	inline FVector ToUE(const tttc::Vec3& V) { return FVector(V.x * 100.0, V.z * 100.0, V.y * 100.0); }
	inline FVector DirToUE(const tttc::Vec3& V) { return FVector(V.x, V.z, V.y); }
	inline tttc::Vec3 FromUE(const FVector& V) { return tttc::Vec3(V.X / 100.0, V.Z / 100.0, V.Y / 100.0); }
	inline tttc::Vec3 DirFromUE(const FVector& V) { return tttc::Vec3(V.X, V.Z, V.Y); }
	inline FQuat ToUE(const tttc::Quat& Q) { return FQuat(-Q.x, -Q.z, -Q.y, Q.w); }
	inline tttc::Quat FromUE(const FQuat& Q) { return tttc::Quat(-Q.X, -Q.Z, -Q.Y, Q.W); }
}
