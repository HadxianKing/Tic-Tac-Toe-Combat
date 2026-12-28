#pragma once
// Port of simulator/defense.ts (baseStrikeDamage is in TTTCImpact): the defensive
// opponent's movement, guard chip damage, the fence's rotation leverage, guard
// interception of a strike and where the guarding hands go.
#include "TTTCImpact.h"
#include "TTTCCombatShared.h"  // CombatVector

namespace tttc {

CombatVector defensiveMove(const Vec3& self, const Vec3& other, double radius, double clock);
double guardChip(bool stationary, const std::string& strike = "");
inline double rotationLeverage(double gapToFence) { return gapToFence < .5 ? .55 : 1; }
struct DefenseProxy { std::string zone; Vec3 center; double radius; };
// hitTime: the strike's own contact time, or NaN when it did not land.
bool guardInterception(const Sample& before, const Sample& after, double hitTime, const std::vector<DefenseProxy>& proxies, double radius = .105);
constexpr double HIT_REACTION_SECONDS = .30;
Vec3 guardGoal(const Vec3& head, const Vec3& abdomen, const Vec3& dir, int side, const std::string& incoming);

} // namespace tttc
