#pragma once
// Port of simulator/grapple-poses.ts (Cannon rig) with the helpers it uses:
// blendPose (recovery.ts), solve2BoneIK and safeLimbQuat (vendor LimbKinematics.js, MIT).
// Procedural paired ground positions: half guard, turtle, one knee, rear body lock,
// mount or knee on belly, back control, with strikes from the ground (GRP-001..GRP-023).
#include "TTTCMath.h"
#include <map>
#include <string>
#include <optional>
#include <array>

namespace tttc {

struct JointPose { Vec3 p; Quat q; };
using BodyPose = std::map<std::string, JointPose>;

// Canonical Cannon segment lengths (rig-schema.ts): upper arm, forearm, thigh, shin.
constexpr std::array<double, 4> CANNON_LENGTHS{.35, .31, .42, .40};

Quat quatFromBasis(const Vec3& x, const Vec3& y, const Vec3& z);  // three.js makeBasis + setFromRotationMatrix
Vec3 solve2BoneIK(const Vec3& root, const Vec3& target, double l1, double l2, const Vec3& fwdHint);
Quat safeLimbQuat(const Vec3& fromPt, const Vec3& toPt, const Vec3* hintFwd, const Vec3* hintUp);
BodyPose blendPose(const BodyPose& a, const BodyPose& b, double t);
// joint-limits.ts (JNT-002): settle each foot inside the ankle's range.
BodyPose& limitJoints(BodyPose& p, double thigh = .21, double shin = .20, double maxTwist = .5);

struct GroundPositions {  // the tuned tables (Content/Data/grapple-poses.json), as of the Dec 29-30 owner reviews
	// HGP
	double hgTopH = .50, hgTopX = .28, hgTopZ = .16, hgTopPitch = 1.42, hgBotH = .17, hgBotX = .34, hgBotPitch = -1.52;
	Vec3 hgTopTrappedFoot{-.10, .07, .38}, hgTopTrappedKnee{-.03, .07, .00}, hgTopFreeFoot{-.16, .07, .56}, hgTopFreeKnee{.30, .08, .46},
		hgBotTrapFoot{-.28, .13, .05}, hgBotTrapKnee{.02, .32, .10}, hgBotLockFoot{-.25, .07, -.35}, hgBotLockKnee{.05, .36, -.42},
		hgTopUnderhook{.86, .16, -.24}, hgTopPost{.82, .07, .33}, hgBotFrame{.74, .56, .28}, hgBotUnderhook{.58, .56, -.22};
	// KBP
	double kbFaceHead = .75, kbHipH = .64, kbHipX = .16, kbHipZ = .42, kbPitch = .10;
	Vec3 kbBellyKnee{.28, .40, .02}, kbBellyShin{-.20, -.72, .66}, kbBellyKneeFoot{.00, .22, -.26}, kbPostFoot{.60, .07, .80}, kbPostKnee{.55, .55, .70}, kbPostToe{.85, 0, .40},
		kbStomachHand{.36, .41, .02}, kbBotHand{.40, .30, .30}, kbBotFrame{.74, .56, .28}, kbBotGuard{.64, .60, -.10}, kbReadyHand{.30, .88, .12};
	// MBP (a high guard under mount and knee on belly), OKP
	Vec3 mbShield{.66, .47, .10}, okHand{.24, .58, .07};
};
const GroundPositions& defaultGroundPositions();

// advancedKnee: the advanced tier is knee on belly (otherwise mount). side: 1 or -1.
BodyPose grapplePose(const BodyPose& base, const Vec3& anchor, const Vec3& forward, int stage, bool top,
	double strike = 0, int hand = 0, const BodyPose* target = nullptr, double crawlPhase = 0, bool advancedKnee = false, int side = 1, bool elbow = false,
	const GroundPositions& G = defaultGroundPositions());

} // namespace tttc
