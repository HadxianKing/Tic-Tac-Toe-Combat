#include "TTTCContacts.h"

namespace tttc {

namespace {
bool has(const std::string& s, const char* w) { return s.find(w) != std::string::npos; }
bool hasKickI(const std::string& s) {
	for (size_t i = 0; i + 4 <= s.size(); i++) {
		bool ok = true; const char* w = "kick";
		for (size_t k = 0; k < 4; k++) if (std::tolower(static_cast<unsigned char>(s[i + k])) != w[k]) { ok = false; break; }
		if (ok) return true;
	}
	return false;
}
const Vec3& at(const BodyPose& p, const std::string& name) { return p.at(name).p; }
}

bool rearApproach(const Vec3& attacker, const Vec3& victim, const Vec3& forward, double maxRange) {
	const Vec3 d = (attacker - victim).flat();
	return d.length() <= maxRange && d.length() > .10 && forward.flat().normalized().dot(d.normalized()) <= -.65;
}

std::vector<ContactTarget> bodyContactTargets(const BodyPose& p) {
	std::vector<ContactTarget> t = {{"head", at(p, "head"), .145}, {"body:chest", at(p, "chest"), .20}, {"body:abdomen", at(p, "abdomen"), .20},
		{"body:pelvis", at(p, "pelvis"), .18}};
	for (const char* s : {"left", "right"}) {
		t.push_back({std::string("leg:") + s + "Thigh", at(p, std::string(s) + "Thigh"), .13});
		t.push_back({std::string("leg:") + s + "Shin", at(p, std::string(s) + "Shin"), .12});
	}
	return t;
}

std::vector<ContactTarget> strikeBodyTargets(const BodyPose& p, const std::string& strike, bool ground) {
	std::vector<ContactTarget> t = {{"head", at(p, "head"), .145}, {"body", at(p, "chest"), .205}, {"abdomen", at(p, "abdomen"), .18}};
	const bool hookOrExtended = strike == "leadHook" || strike == "rearHook" || strike == "leadExtended" || strike == "rearExtended";
	if (!ground && (has(strike, "HighKick") || has(strike, "Gazelle") || has(strike, "Overhand") || has(strike, "Leap") || hookOrExtended))
		return {t[0]};
	if (has(strike, "BodyHook") || has(strike, "BodyKick")) return {t[1], t[2]};
	if (hasKickI(strike))
		for (const char* s : {"left", "right"}) for (const char* part : {"Thigh", "Shin"}) {
			std::string lower = part; lower[0] = static_cast<char>(std::tolower(static_cast<unsigned char>(lower[0])));
			t.push_back({std::string(s) + " " + lower, at(p, std::string(s) + part), .13});
		}
	return t;
}

BodyContact contactAgainstBody(const Vec3& point, const BodyPose& pose, const Sample* previous, double radius, const std::string& strike, bool ground) {
	BodyContact c;
	c.sample = {point, strike.empty() ? bodyContactTargets(pose) : strikeBodyTargets(pose, strike, ground)};
	c.hit = sweptContact(previous ? *previous : c.sample, c.sample, radius);
	return c;
}

Sample officialSample(const Vec3& point, const Vec3& a) {
	return {point, {{"referee head", a + Vec3(0, 1.69, 0), .13}, {"referee body", a + Vec3(0, 1.24, 0), .21}, {"referee leg", a + Vec3(0, .44, 0), .18}}};
}
Contact officialContact(const Vec3& before, const Vec3& after, const Vec3& a) { return sweptContact(officialSample(before, a), officialSample(after, a), .105); }
Vec3 officialSpacing(const Vec3& fighter, const Vec3& official) {
	Vec3 d = (fighter - official).flat(); const double r = d.length();
	if (r >= .63) return Vec3();
	d = r < .001 ? Vec3(1, 0, 0) : d * (1 / r);
	return d * ((.63 - r) * 1.4);
}

std::vector<int> RefereeBlast::tick(double dt, const std::vector<Vec3>& positions, std::vector<double>& health, const std::vector<double>& maxHP, const std::vector<bool>& live) {
	age += dt; std::vector<int> victims;
	for (size_t i = 0; i < health.size(); i++) {
		const int k = static_cast<int>(i);
		if (!live[i]) { cancel(k); continue; }
		if (age <= BLAST_EXPANSION + dt && !hit[i] && positions[i].flat().distanceTo(center) <= radius() + 1e-8) {
			hit[i] = true; pending[i] += health[i] - blastHealth(health[i], true, maxHP[i]); remaining[i] = BLAST_DRAIN;
		}
		if (pending[i] > 0) {
			const double take = pending[i] * std::min(1.0, dt / std::max(dt, remaining[i]));
			health[i] = std::max(0.0, health[i] - take); pending[i] = std::max(0.0, pending[i] - take); remaining[i] = std::max(0.0, remaining[i] - dt);
			if (health[i] < 1e-7) { health[i] = 0; cancel(k); victims.push_back(k); }
		}
	}
	return victims;
}

} // namespace tttc
