#pragma once
// Port of simulator/arena-rules.ts: match scoring, lives, teams, the referee's
// movement and the arcade official.
#include "TTTCMath.h"
#include <string>
#include <optional>
#include <set>

namespace tttc {

enum class ArenaSize { Small, Medium, Large };
double arenaRadius(ArenaSize s);

constexpr int MAX_FIGHTERS = 21;
std::vector<int> teamAssignments(int n);
// LOOK-012: Customize can move a fighter to the other team (slot team 0 or 1, -1 unset). The player stays on Team 1
// and each team keeps at least one fighter.
std::vector<int> slotTeams(int n, const std::vector<int>* slotTeam = nullptr);
// CAGE-001: 4 fighters or fewer small cage, 5 to 10 medium, more than 10 large.
inline ArenaSize cageFor(int n) { return n <= 4 ? ArenaSize::Small : n <= 10 ? ArenaSize::Medium : ArenaSize::Large; }
bool eligibleEnemy(int i, int j, const std::vector<bool>& live, const std::vector<int>* teams);

struct Standing { int fighter; std::optional<int> livesRemaining; int knockdowns, scored; bool eliminated; };

class ArenaMatch {
public:
	ArenaMatch(int count, int lives = 0, bool teams = false, const std::vector<int>& slotTeam = {});
	const int count; int lives;
	std::vector<int> knockdowns, scored; std::vector<bool> eliminated; std::optional<std::vector<int>> teams;
	bool done = false; std::optional<int> winner;
	bool playerOut = false;  // STAT-009: the match ended because the player ran out of lives (skip to results)
	void finishPlayerOut() { if (done) return; finishByTime(); playerOut = true; }
	void down(int i, int attacker) { downMany({i}, attacker); }
	void downMany(const std::vector<int>& ids, int attacker);
	void finishByTime();
	std::vector<Standing> standings() const;
};

constexpr double REF_CLEARANCE_RADIUS = 3;

class RefereePolicy {
public:
	std::optional<Vec3> view;  // REF-001: where the game camera is
	Vec3 position{0, 0, -2}; int target = -1; bool waving = false; std::set<int> served; double arrivalTime = 0;
	void update(double dt, const std::vector<Vec3>& positions, const std::vector<bool>& down, double radius,
		const std::vector<bool>& eliminated = {}, const std::vector<double>& health = {}, const std::vector<double>& recent = {});
	Vec3 observe(const std::vector<Vec3>& positions, const std::vector<bool>& down, double radius) const;
	std::optional<Vec3> retreat(int i, const std::vector<Vec3>& positions, const std::vector<bool>& live, double radius = 3.5) const;
	Vec3 aside(const Vec3& at, double far, double side) const;
	double blocking(const Vec3& p, const Vec3& center) const;
};

double turnDamageScale(double rotation);

class ArcadeOfficial {
public:
	double health = 50, down = 0, immunity = 0; int lastAttacker = -1;
	bool vulnerable() const { return down <= 0 && immunity <= 0; }
	bool hit(int attacker, double damage);
	bool forceBlast(int attacker);
	std::optional<int> tick(double dt);
};

double blastHealth(double health, bool active, double maxHP = 100);
int selectRoamTarget(int i, const std::vector<Vec3>& positions, const std::vector<bool>& live, const std::vector<int>* teams, double roll, bool allowRef, int refWeight = 1);
Vec3 clearanceDirection(const Vec3& self, const Vec3& protectedAt, const Vec3& official, double radius, const std::vector<Vec3>& others = {});

} // namespace tttc
