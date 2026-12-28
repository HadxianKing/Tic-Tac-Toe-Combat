#pragma once
// Port of simulator/recovery.ts (Cannon rig): the get-up after a knockdown or a
// referee's stand-up, an original procedural sequence inspired by the technical
// stand-up: sit up, post hand and lift hips, withdraw the leg, rise into guard.
#include "TTTCGrapplePoses.h"
#include <vector>

namespace tttc {

constexpr double GET_UP_DURATION = 3.0;
// Four key poses: sit up, post and lift, withdraw leg, and the standing pose.
std::vector<BodyPose> recoveryFrames(const BodyPose& standing, const Vec3& forward);
BodyPose recoveryPose(const BodyPose& start, const std::vector<BodyPose>& frames, double elapsed);
const char* recoveryStage(double elapsed);

} // namespace tttc
