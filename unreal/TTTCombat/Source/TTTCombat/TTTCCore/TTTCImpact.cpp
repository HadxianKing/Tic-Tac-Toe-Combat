#include "TTTCImpact.h"

namespace tttc {

double highKickDamageScale(const std::string& s) { return s == "leadHighKick" || s == "rearHighKick" ? 2 : 1; }

double baseStrikeDamage(const std::string& s) {
	double d = s == "jab" || s == "leadLeap" ? 14 : s == "cross" || s == "rearLeap" ? 18 : s == "rearExtended" ? 25 : s == "shortPunch" ? 10 : 20;
	return highKickDamageScale(s) * d;
}

Contact sweptContact(const Sample& before, const Sample& after, double radius) {
	Contact best;
	for (const auto& target : after.targets) {
		const ContactTarget* old = nullptr;
		for (const auto& t : before.targets) if (t.zone == target.zone) { old = &t; break; }
		if (!old) continue;
		Vec3 a = before.point - old->center, b = after.point - target.center, v = b - a;
		double t = v.lengthSq() > 1e-9 ? clampd(-a.dot(v) / v.lengthSq(), 0, 1) : 0;
		double distance = (a + v * t).length();
		double R = target.radius + radius, A = v.lengthSq(), B = (before.point - old->center).dot(v), C = before.point.distanceToSquared(old->center) - R * R, disc = B * B - A * C;
		double entry = C <= 0 ? 0 : A > 1e-9 && disc >= 0 ? (-B - std::sqrt(disc)) / A : std::numeric_limits<double>::infinity();
		if (distance <= R && entry <= 1 && entry >= 0 && (!best.hit || distance < best.distance)) best = {true, target.zone, distance, entry};
	}
	return best;
}

PracticeHealth::PracticeHealth(std::array<double, 2> t) : health{maxHealth(t[0]), maxHealth(t[1])}, maxHP{maxHealth(t[0]), maxHealth(t[1])} {}

void PracticeHealth::tick(double dt) {
	time += dt;
	for (int i = 0; i < 2; i++) {
		double elapsed = std::max(0.0, std::min(dt, time - lastHit[i] - REGEN_DELAY));
		health[i] = std::min(maxHP[i], health[i] + elapsed * (grounded[i] ? maxHP[i] / 3 : REGEN_RATE));
	}
}

bool PracticeHealth::land(int attacker, int s, const std::string& zone, double amount) {
	int defender = 1 - attacker;
	if (serial[attacker] == s || grounded[defender]) return false;
	serial[attacker] = s; hits[attacker]++; health[defender] = std::max(0.0, health[defender] - amount); lastHit[defender] = time;
	last = std::string(attacker == 0 ? "Red" : "Blue") + " landed \xC2\xB7 " + zone;
	if (health[defender] == 0) down(defender);
	return true;
}

void PracticeHealth::down(int i) {
	if (grounded[i]) return;
	grounded[i] = true; health[i] = 0; lastHit[i] = time; knockdowns[i]++; downUntil[i] = time + REGEN_DELAY;
	last = std::string(i == 0 ? "Red" : "Blue") + " knocked down";
}

} // namespace tttc
