#pragma once
// Ports of simulator/skeleton/moves.ts (full-body moves authored on the skeleton: the
// standing backflip and the kick-up to handstand) and skeleton/hit-volumes.ts (the 17
// combat blocks placed from the skeleton while a move or clip plays on it).
#include "TTTCDrive.h"
#include "TTTCGrapplePoses.h"
#include <string>
#include <vector>

namespace tttc {

bool isSkeletonMove(const std::string& name);  // backflip, handstand
// Pose the skeleton at phase t (0..1) of a move, standing at origin facing along
// 'facing' (a rotation of fighter +X), with the floor at floorY.
void poseMove(HumanoidRig& rig, const std::string& name, double t, const Vec3& origin, const Quat& facing, double floorY = 0);
BodyPose segmentsFromSkeleton(const HumanoidRig& rig);

// HumanoidRig.snapshot(): what the skin loads directly while a move plays (tttcSkeletonPose).
struct RigSnapshot { Vec3 root; std::vector<Quat> local; };
inline RigSnapshot snapshot(const HumanoidRig& rig) { return {rig.rootPosition, rig.local}; }

} // namespace tttc
