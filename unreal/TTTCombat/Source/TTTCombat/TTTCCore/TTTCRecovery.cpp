#include "TTTCRecovery.h"

namespace tttc {

std::vector<BodyPose> recoveryFrames(const BodyPose& standing, const Vec3& forward) {
	const Vec3 F = forward.normalized(), U(0, 1, 0), R = F.cross(U).normalized();
	const Vec3 pelvis = standing.at("pelvis").p; Vec3 root = pelvis; root.y = 0;
	auto point = [&](double f, double h, double r) { return root + F * f + R * r + U * h; };
	const auto& lengths = CANNON_LENGTHS;
	auto pose = [&](int stage) {
		BodyPose p = standing;
		static const double heights[3] = {.24, .42, .57}, pitches[3] = {-.35, -.45, .43}, shift[3] = {-.18, -.12, -.06};
		const Vec3 hip = point(shift[stage], heights[stage], 0);
		Quat turn = Quat::fromAxisAngle(U.cross(F), pitches[stage]);
		if (stage < 2) turn = Quat::fromAxisAngle(F, stage == 0 ? 0 : .52) * turn;
		for (auto& [n, v] : p) { v.p = (v.p - pelvis).applyQuaternion(turn) + hip; v.q = turn * v.q; }
		for (int j = 0; j < 2; j++) {
			const std::string side = j == 0 ? "left" : "right";
			const std::string upper = side + "UpperArm", fore = side + "Forearm", hand = side + "Glove", thigh = side + "Thigh", shin = side + "Shin", foot = side + "Foot";
			const double sign = j == 0 ? -1 : 1;
			auto segmentPair = [&](const std::string& a, const std::string& b, Vec3 base, Vec3 goal, double l1, double l2, const Vec3& hint) {
				Vec3 off = goal - base;
				if (off.length() > l1 + l2 - .008) { off = off.withLength(l1 + l2 - .008); goal = base + off; }
				if (off.length() < .09) goal = base + F * .09;
				const Vec3 mid = solve2BoneIK(base, goal, l1, l2, hint);
				// Each block turns by its own long axis (local -Y points down the limb on Cannon).
				auto own = [&](const std::string& n) { return Vec3(0, -1, 0).applyQuaternion(standing.at(n).q); };
				auto set = [&](const std::string& n, const Vec3& x, const Vec3& y, const Vec3& old) {
					const Vec3 dir = (y - x).normalized(); p[n].p = x.lerp(y, .5); p[n].q = Quat::fromUnitVectors(old, dir) * standing.at(n).q;
				};
				const Vec3 oldA = own(a), oldB = own(b);
				set(a, base, mid, oldA); set(b, mid, goal, oldB); return goal;
			};
			// Hip sockets move with the tilted, rolled pelvis (GRP-001).
			const Vec3 legBase = p[thigh].p + Vec3(0, lengths[2] / 2, 0).applyQuaternion(p[thigh].q);
			Vec3 planted = standing.at(foot).p; planted.y = .055;
			// Stage 0 reaches the free leg out in front; stage 1 tucks it under the hips (GRP-005, GRP-009).
			const Vec3 freeLeg = stage == 0 ? point(.45, .07, -.05) : stage == 1 ? point(-.45, .07, .24) : planted;
			const Vec3 end = segmentPair(thigh, shin, legBase, j == 0 ? planted : freeLeg, lengths[2], lengths[3], F + U * .6);
			p[foot].p = end; p[foot].q = standing.at(foot).q;
			const Vec3 shoulder = (p[upper].p - p[fore].p).normalized() * (lengths[0] / 2) + p[upper].p;
			const Vec3 guard = p[hand].p + F * .03, post = point(-.38, .07, .30);
			const Vec3 handGoal = j == 1 && stage < 2 ? post : guard;
			p[hand].p = segmentPair(upper, fore, shoulder, handGoal, lengths[0], lengths[1], R * sign + U * -.3);
		}
		for (auto& [n, v] : p) v.p.y = std::max(.045, v.p.y);
		return p;
	};
	return {pose(0), pose(1), pose(2), standing};
}

BodyPose recoveryPose(const BodyPose& start, const std::vector<BodyPose>& frames, double elapsed) {
	const double t = clampd(elapsed / GET_UP_DURATION, 0, 1);
	static const double keys[5] = {0, .24, .51, .76, 1};
	const BodyPose* poses[5] = {&start, &frames[0], &frames[1], &frames[2], &frames[3]};
	int i = 0; while (i < 3 && t > keys[i + 1]) i++;
	return blendPose(*poses[i], *poses[i + 1], (t - keys[i]) / (keys[i + 1] - keys[i]));
}

const char* recoveryStage(double elapsed) {
	const double t = elapsed / GET_UP_DURATION;
	return t < .24 ? "Sit up" : t < .51 ? "Post hand & lift hips" : t < .76 ? "Withdraw leg & plant feet" : "Rise into guard";
}

} // namespace tttc
