#pragma once
// Port of simulator/body-volumes.ts: skin-fitted ellipsoids (torso, head) and capsules
// (limbs), the overlap alarm, mat depth, and the resolvers that keep a ground pair's
// limbs out of each other (VOL-001/002), off the mat and inside the cage (CAGE-001).
#include "TTTCGrapplePoses.h"
#include <vector>

namespace tttc {

struct Ellipsoid { Vec3 c, s; };
struct Capsule { Vec3 a, b; double r; };
struct WorldCapsule { Vec3 a, b; double r; };
const std::map<std::string, Ellipsoid>& bodyEllipsoids();
const std::map<std::string, Capsule>& limbCapsules();
extern const char* const TORSO_PARTS[5];
const std::vector<std::string>& limbParts();  // in the web game's order
constexpr double LEG_SQUEEZE = .05;

WorldCapsule capsule(const BodyPose& p, const std::string& n);
struct Depth { double depth; Vec3 surface; };
Depth ellipsoidDepth(const BodyPose& body, const std::string& part, const Vec3& point, double r);

struct Overlap { std::string part, into; double depth; bool self = false; };
std::vector<Overlap> overlaps(const BodyPose& a, const BodyPose& b, double tol = .02, double limbTol = .035);
struct MatDepth { double depth; std::string part; };
MatDepth matDepth(const BodyPose& a, double floor = 0);
std::vector<Overlap> selfOverlaps(const BodyPose& a, double tol = .025);
// keep: limbs ("leftArm", "rightLeg") that hold their line, as a landing strike does (GRD-003).
int settleLimbs(BodyPose& a, const std::vector<const BodyPose*>& others, const Vec3& forward, const std::vector<std::string>& keep = {});
int settlePair(BodyPose& a, BodyPose& b, const Vec3& forward, const std::vector<std::string>& keepA = {}, const std::vector<std::string>& keepB = {});
// GRD-001: where a strike lands: from `from` toward the part ("head", "chest", "abdomen"), the first point where a ball of radius r touches its surface.
Vec3 strikeContact(const BodyPose& target, const std::string& part, const Vec3& from, double r);
double keepInsideCage(std::vector<BodyPose*>& poses, Vec3& anchor, double cap);

} // namespace tttc
