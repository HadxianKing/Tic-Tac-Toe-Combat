#pragma once
// Port of simulator/combat-shared.ts: the web game's own strike posing laid over the
// vendor fighter's pose (hand strikes with torso turn, the hook and uppercut arm paths,
// elbows, knees, push kicks, round kicks and the head kick with its owner-tuned
// sequence), the lead-stance correction, leg checks, leaning into a long-range tie,
// and the strike movement and contact helpers. Web axes.
#include "TTTCGrapplePoses.h"
#include <functional>
#include <string>

namespace tttc {

struct CombatVector { double x = 0, z = 0; };
double strikeReach(const std::string& strike);  // STRIKE_REACH, NaN when none
constexpr double ASSIST_RANGE = .15, ASSIST_WINDOW = .30;
double rangeAssist(const std::string& strike, double time, double gap);  // gap NaN: none
// same (optional): set true when the web function returns its command object unchanged.
CombatVector attackDrive(CombatVector command, const std::string& strike, double time, bool free, CombatVector toward, bool allowStiff = true, double gap = std::nan(""), bool* same = nullptr);
double strikeContactRadius(const std::string& strike);
struct StrikeContactSpec { std::string part; double offsetY; };
StrikeContactSpec strikeContactSpec(const std::string& strike);
struct KneePath { Vec3 knee, ankle; };
KneePath kneeTrajectory(const Vec3& hip, const Vec3& oldKnee, const Vec3& target, const Vec3& dir, double w);
int strikeSideIndex(const std::string& strike, bool southpaw = false);

struct HeadKickApex { double pelvisYaw = 1.36, chestYaw = 1.57, armHipBack = .075, armHipDrop = .16, armHipOut = .145, legReach = .8185, minElevation = 15, jawDrop = .12; };
inline const HeadKickApex HEAD_KICK_APEX{};
struct HighKickSequence { double step, stepLift, load, cross, leg, hips, chest, arm, sweep; };
HighKickSequence highKickSequence(double phase);

void applyLegStrikePose(BodyPose& p, const std::string& strike, int j, double w, double phase, const Vec3& dir, const Vec3& forward, const std::function<Vec3()>& target, std::optional<double> turnWeight = std::nullopt);
Vec3 nearestLegTarget(const Vec3& a, const Vec3& b, const Vec3& attacker);
void alignLeadStance(BodyPose& p, double stanceTransition);
void applyHandStrikeTorsoPose(BodyPose& p, const std::string& strike, int j, double w, const Vec3& dir, bool tied = false);  // strike "" for none
struct ArmPath { Vec3 end, elbow; };
ArmPath armStrikeTrajectory(const std::string& strike, int j, double w, double progress, const Vec3& dir, const Vec3& shoulder, Vec3 end, Vec3 elbow, const Vec3& target);
std::string handStrikeTarget(const std::string& strike);
void applyLegCheckPose(BodyPose& p, int j, const Vec3& d, const Vec3& forward);
double leanIntoReach(BodyPose& p, const Vec3& dir, const Vec3 goals[2], double comfortable = .50, double maxAngle = .32);

// LimbKinematics.safeGloveQuat and solveArticulatedFoot (vendor, MIT).
Quat safeGloveQuat(const Vec3& fromElbow, const Vec3& toWrist, const Vec3& forwardDir, double pronationAngle = 0);
JointPose solveArticulatedFoot(const Vec3& ankle, const Vec3& knee, const Quat& shinQuat, const Vec3& groundPos, const Quat& groundQuat, bool isKicking, const std::string& strikeType, double kickExt, const Vec3& F, const Vec3& U);

} // namespace tttc
