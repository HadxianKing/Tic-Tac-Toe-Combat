#pragma once
// Port of simulator/impact.ts (practice health, recovery, knockdowns, swept contact)
// and the strike damage table in defense.ts.
#include "TTTCMath.h"
#include <array>
#include <string>

namespace tttc {

inline double maxHealth(double t) { return 100 * std::max(1.0, std::min(5.0, std::isfinite(t) ? t : 1.0)); }
double highKickDamageScale(const std::string& s);
double baseStrikeDamage(const std::string& s);

struct ContactTarget { std::string zone; Vec3 center; double radius; };
struct Sample { Vec3 point; std::vector<ContactTarget> targets; };
struct Contact { bool hit = false; std::string zone; double distance = 0, time = 0; };
Contact sweptContact(const Sample& before, const Sample& after, double radius);

constexpr double REGEN_DELAY = 2, REGEN_RATE = 24, DOWN_REGEN_RATE = 100.0 / 3;

class PracticeHealth {
public:
	explicit PracticeHealth(std::array<double, 2> toughness = {1, 1});
	std::array<double, 2> health, maxHP, lastHit{-100, -100}, downUntil{0, 0};
	std::array<bool, 2> grounded{false, false}; std::array<int, 2> hits{0, 0}, knockdowns{0, 0}, serial{-1, -1};
	double time = 0; std::string last = "Ready";
	void tick(double dt);
	bool land(int attacker, int serial, const std::string& zone, double amount);
	void down(int i);
	void ready(int i) { grounded[i] = false; downUntil[i] = 0; }
	bool canRise(int i) const { return grounded[i] && time >= downUntil[i] - 1e-8; }
};

} // namespace tttc
