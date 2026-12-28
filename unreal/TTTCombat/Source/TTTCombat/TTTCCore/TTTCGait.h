#pragma once
// Port of simulator/gait.ts: the Cannon fighters' foot planting (one foot steps at a
// time when it falls behind its place under the body), walking limits near the
// opponent and the fence, and keeping a standing fighter off a pair on the ground.
// swingArc is from vendor locomotion FootTarget.ts (MIT). Web axes.
#include "TTTCGrapplePoses.h"
#include <vector>

namespace tttc {

constexpr double STEP_LIFT = .075;
constexpr double GAIT_ARENA_RADIUS = 3.5;  // gait.ts ARENA_RADIUS default
double swingArc(double t, double walk = 1);

class FootPlanner {
public:
	explicit FootPlanner(const std::vector<Vec3>& initial = {Vec3(), Vec3()}) : feet(initial) {}
	std::vector<Vec3> advance(const std::vector<Vec3>& desired, const Vec3& velocity, double dt);
	int swinging() const { return swing; }
	std::vector<Vec3> feet;
	double duration = .18;
	int completed = 0;
private:
	Vec3 start, end;
	int swing = -1;
	double clock = 0;
};

struct Walk { double x = 0, z = 0; };
Walk clampWalk(Walk input, const Vec3& self, const Vec3& other, double minGap = 1.18, double arena = GAIT_ARENA_RADIUS);
Vec3& constrainArena(Vec3& p, double arena = GAIT_ARENA_RADIUS);
bool fenceBehind(const Vec3& p, const Vec3& away, double arena = GAIT_ARENA_RADIUS);
Walk limitTie(Walk v, Walk otherV, const Vec3& self, const Vec3& other, double maxGap = 1.23);

struct CannonGaitState {
	FootPlanner plan;
	std::vector<Vec3> offsets, footOffsets;
	std::vector<Quat> footRot;
	bool suspended = false;
};
CannonGaitState initCannonGait(const BodyPose& p, const Vec3& root, const Quat& r);
void applyCannonGait(BodyPose& p, CannonGaitState& g, const Vec3& root, const Quat& r, const Vec3& velocity, double dt);

struct GroundObstacle { Vec3 a, b; double radius; };
std::vector<GroundObstacle> groundFootprint(const BodyPose& pose);
Vec3 resolveGroundMovement(const Vec3& from, const Vec3& to, const std::vector<GroundObstacle>& obstacles, double arena = GAIT_ARENA_RADIUS, double radius = .26);
bool ejectFromGround(Vec3& root, BodyPose* pose, Vec3& velocity, const std::vector<GroundObstacle>& obstacles, double arena, double clearance = .40, double rate = .04);
bool clipGroundRoot(const Vec3& from, Vec3& root, BodyPose* pose, Vec3& velocity, const std::vector<GroundObstacle>& obstacles, double arena);

} // namespace tttc
