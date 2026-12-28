#include "TTTCDefense.h"

namespace tttc {

CombatVector defensiveMove(const Vec3& self, const Vec3& other, double radius, double clock) {
	Vec3 away = (self - other).flat();
	const double gap = away.length();
	if (gap < .001) away = Vec3(1, 0, 0); else away = away.normalized();
	const Vec3 tangent(-away.z, 0, away.x), edge = self.flat();
	const bool near = edge.length() > radius - .8;
	const Vec3 a = tangent, b = -tangent;
	auto cost = [&](const Vec3& v) { return (self + v * .85).length(); };
	const Vec3 side = near ? (cost(a) < cost(b) ? a : b) : (int(std::floor(clock / 3.6)) % 2 ? a : b);
	Vec3 move = side * (gap < 1.4 ? .95 : .70) + away * (gap < 1.65 ? .85 : gap > 2.2 ? -.12 : 0);
	if (near) {
		const Vec3 normal = edge.normalized();
		const double out = move.dot(normal);
		if (out > 0) move = move + normal * (-out);
		move = move + normal * (-.32);
	}
	if (move.length() > 1) move = move.normalized();
	return {move.x, move.z};
}

double guardChip(bool stationary, const std::string& strike) {
	const bool high = strike == "leadHighKick" || strike == "rearHighKick";
	return (stationary ? 2.5 : 5) * (high ? 2 : 1);
}

bool guardInterception(const Sample& before, const Sample& after, double hitTime, const std::vector<DefenseProxy>& proxies, double radius) {
	for (const DefenseProxy& t : proxies) {
		const std::vector<ContactTarget> one{{t.zone, t.center, t.radius}};
		const Contact c = sweptContact({before.point, one}, {after.point, one}, radius);
		if (c.hit && (std::isnan(hitTime) || c.time <= hitTime + .025)) return true;
	}
	return false;
}

Vec3 guardGoal(const Vec3& head, const Vec3& abdomen, const Vec3& dir, int side, const std::string& incoming) {
	const bool bodyKick = incoming == "leadKick" || incoming == "rearKick" || incoming == "leadBodyKick" || incoming == "rearBodyKick";
	return (bodyKick ? abdomen : head) + dir * (bodyKick ? .24 : .13) + Vec3(-dir.z, 0, dir.x) * (side == 0 ? -.18 : .18) + Vec3(0, bodyKick ? .10 : -.08, 0);
}

} // namespace tttc
