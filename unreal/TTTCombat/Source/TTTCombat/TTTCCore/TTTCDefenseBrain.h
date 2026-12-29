#pragma once
// Port of simulator/defense-brain.ts and defense-pose.ts (DEF-001 to DEF-009): the
// joystick defense. Pulling back keeps the stick as the only control; this picks how a
// fighter defends each incoming strike (block, parry, slip, roll, and chains of them),
// rolls whether it works, and moves the real pose so a slip or roll only works when the
// head is actually off the punch's line. AI fighters defend with their style's guard number.
#include "TTTCGrapplePoses.h"
#include <cstdint>
#include <functional>
#include <map>
#include <optional>
#include <string>
#include <vector>

namespace tttc {

// Kinds: block, parry, slip, roll. Families: straight, hook, overhand, uppercut, bodyShot, elbow, knee, highKick, bodyKick, lowKick.
std::string strikeFamily(const std::string& s);
constexpr double COMBO_WINDOW = .8, READ_WINDOW = .40, SHELL_AFTER = 1.2, CONTACT_FRACTION = .30;

struct Incoming {
	int attacker, serial; std::string strike; double strikeStart, duration, now;
	double armSide;                     // +1 or -1: which side of the defender the striking limb starts from
	std::function<double()> roll;       // seeded 0..1
	std::optional<double> aiRead;       // AI defenders' chance to read the strike
};
struct DefensePlan {
	int attacker, serial; std::string strike, family, kind; bool success, read, shell; double chance, start, end, side, armSide;
	std::string combo, label, outcome = "pending";  // outcome: pending, landed, blocked, parried, avoided
};
struct HeadOffset { double lateral = 0, down = 0, back = 0; };
struct HandWork { double side; std::string kind; double w, sweep; };  // kind: parry, cover, elbow
struct GuardCover { bool left, right, parried; };

class DefenseBrain {
public:
	double load = 0, guardSince = -1; bool guarding = false;
	struct Last { std::string kind; double time, side; int attacker; };
	std::optional<Last> last;
	std::vector<DefensePlan> plans;
	std::map<std::string, int> counts = {{"block", 0}, {"parry", 0}, {"slip", 0}, {"roll", 0}, {"combo", 0}, {"failed", 0}};
	std::string lastLabel;
	std::vector<DefensePlan> update(double dt, double now, bool guarding);
	bool has(int attacker, int serial) const { return plan(attacker, serial) != nullptr; }
	const DefensePlan* plan(int attacker, int serial) const;
	DefensePlan* plan(int attacker, int serial);
	void reset() { plans.clear(); load = 0; last.reset(); guardSince = -1; guarding = false; }
	const DefensePlan* incoming(const Incoming& o);
	HeadOffset headOffset(double now) const;
	std::vector<HandWork> handWork(double now) const;
	GuardCover guardCovers(int attacker, int serial) const;
	double cleanHitScale(int attacker, int serial) const;
};

// Seeded 0..1 numbers for one defense decision.
std::function<double()> defenseRandom(uint32_t seed, int defender, int attacker, int serial);
// DEF-007: how often AI fighters defend in each mode; the style's own guard where the mode does not override it.
double aiGuardChance(const std::string& mode, double styleGuard);

// defense-pose.ts: move the head (returns how far each part moved), place one glove, apply this tick's defense.
std::map<std::string, Vec3> leanHead(BodyPose& p, const Vec3& move);
void placeGlove(BodyPose& p, const std::string& side, Vec3 goal, const Vec3& dir);
std::map<std::string, Vec3> applyDefense(BodyPose& p, const Vec3& dir, const DefenseBrain& brain, double now);

} // namespace tttc
