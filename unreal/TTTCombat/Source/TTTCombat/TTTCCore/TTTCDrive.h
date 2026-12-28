#pragma once
// Port of simulator/skeleton/drive.ts: the 17-block combat pose steers the
// full skeleton (RIG-SKEL-002). Torso rotation spreads over the spine and
// neck, the collarbone carries the shoulder, arms and legs are solved with
// two-bone IK and anatomical hinges, twist is shared with the twist bones,
// hands take a hand shape, planted feet turn into a fighting stance, a living
// layer breathes and sways, and toes and feet stay above the mat.
#include "TTTCSkeleton.h"
#include "TTTCGrapplePoses.h"  // JointPose, BodyPose
#include <optional>

namespace tttc {

enum class HandShape { Fist, Guard, Relaxed, Open, Grip, Spread };
std::optional<HandShape> handShapeFromName(const std::string& name);

struct DriveLife { double hinge = 5.5, breath = 1.1, breathPeriod = 3.6, sway = .8, headYaw = 1.6, headPitch = 1.0, heelRaise = 14; };
inline const DriveLife LIFE{};
struct StanceYaw { double lead = 15, rear = 45; };
inline const StanceYaw STANCE_YAW{};

struct DriveOptions {
	HandShape leftHand = HandShape::Guard, rightHand = HandShape::Guard;
	double floorY = 0;
	bool toeContact = true;
	std::optional<double> wristFollow;
	std::optional<Vec3> lookAt;
	std::optional<Vec3> socketRest;
	bool stance = true;          // false: keep the block feet
	bool followBlocks = false;   // on the ground the block pose wins over standing limits
	std::optional<Vec3> facing;  // flattened facing toward the opponent
	std::optional<double> life;  // seconds on a running clock: the living layer
};
struct DriveReport { double wristError[2] = {0, 0}, ankleError[2] = {0, 0}; int clamped = 0; };

struct StanceFoot { Vec3 p; Quat q; double lift = 0; };
struct StanceFeet { StanceFoot left, right; };
StanceFeet stanceFeet(const BodyPose& pose, const std::optional<Vec3>& facing, double heelRaise = 0, double weight = 1);
Vec3 elbowPole(const Vec3& shoulder, const Vec3& wrist, const Vec3& elbow, const Quat& chestQ, bool left);
Vec3 kneePole(const Vec3& hip, const Vec3& ankle, const Vec3& knee, const JointPose& foot);
void applyHandShape(HumanoidRig& rig, bool left, HandShape shape, double weight = 1);
void shareTwist(HumanoidRig& rig, int lower, int lowerTwist, const Quat& target, double share = .5);

// pose must hold the 17 block names (pelvis ... rightFoot).
DriveReport driveFromSegments(HumanoidRig& rig, const BodyPose& pose, const DriveOptions& options = {});

} // namespace tttc
