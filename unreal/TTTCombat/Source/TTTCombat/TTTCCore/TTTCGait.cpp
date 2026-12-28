#include "TTTCGait.h"
#include <cctype>

namespace tttc {

namespace {
double sstep(double x) { const double t = std::min(std::max(x, 0.0), 1.0); return t * t * (3 - 2 * t); }
double mix(double a, double b, double k) { return a + (b - a) * k; }
// Vec3::withLength (three setLength: normalize then scale).
Vec3 groundNearest(const Vec3& p, const GroundObstacle& o) {
	const Vec3 ab = o.b - o.a; const double len = ab.lengthSq();
	const double t = len > 1e-10 ? clampd((p - o.a).dot(ab) / len, 0, 1) : 0;
	return o.a + ab * t;
}
double dist(const Vec3& p, const GroundObstacle& o) { return p.distanceTo(groundNearest(p, o)); }
std::string lower(const std::string& s) { std::string k; for (char c : s) if (c != ' ') k.push_back(char(std::tolower(static_cast<unsigned char>(c)))); return k; }
}

double swingArc(double t, double walk) {
	const double ARC_PEAK = 0.25, RUN_ARC_PEAK = 0.38;
	const double peak = RUN_ARC_PEAK + (ARC_PEAK - RUN_ARC_PEAK) * walk;
	if (t >= peak) return 1 - sstep((t - peak) / (1 - peak));
	return mix(std::sin((kPi / 2) * (t / peak)), sstep(t / peak), walk);
}

std::vector<Vec3> FootPlanner::advance(const std::vector<Vec3>& desired, const Vec3& velocity, double dt) {
	if (swing < 0) {
		const double e0 = jsHypot({desired[0].x - feet[0].x, desired[0].z - feet[0].z}), e1 = jsHypot({desired[1].x - feet[1].x, desired[1].z - feet[1].z});
		const int i = e0 >= e1 ? 0 : 1;
		if ((i == 0 ? e0 : e1) > .075) {
			swing = i; clock = 0; start = feet[i];
			end = desired[i] + velocity * .14; end.y = desired[i].y;
		}
	}
	if (swing >= 0) {
		clock = std::min(duration, clock + dt);
		const double t = clock / duration, s = t * t * (3 - 2 * t);
		feet[swing] = start.lerp(end, s);
		feet[swing].y += STEP_LIFT * swingArc(t, 1);
		if (t >= 1) { feet[swing] = end; swing = -1; completed++; }
	}
	return feet;
}

Walk clampWalk(Walk input, const Vec3& self, const Vec3& other, double minGap, double arena) {
	Vec3 v(input.x, 0, input.z);
	Vec3 delta = other - self; delta.y = 0;
	const double d = delta.length();
	if (d > 1e-6) {
		delta = delta * (1 / d);
		const double closing = v.dot(delta);
		if (closing > 0) { const double scale = clampd((d - minGap) / .33, 0, 1); v = v + delta * (-closing * (1 - scale)); }
	}
	Vec3 outward(self.x, 0, self.z);
	const double radius = outward.length();
	if (radius > arena - .5) {
		outward = outward.normalized();
		const double c = v.dot(outward);
		if (c > 0) v = v + outward * (-c * (1 - clampd((arena - radius) / .32, 0, 1)));
	}
	return {v.x, v.z};
}

Vec3& constrainArena(Vec3& p, double arena) {
	const double d = jsHypot({p.x, p.z});
	if (d > arena) { p.x *= arena / d; p.z *= arena / d; }
	return p;
}

bool fenceBehind(const Vec3& p, const Vec3& away, double arena) { return jsHypot({p.x + away.x * .42, p.z + away.z * .42}) > arena; }

Walk limitTie(Walk v, Walk otherV, const Vec3& self, const Vec3& other, double maxGap) {
	Vec3 d = other - self; d.y = 0;
	const double gap = d.length();
	if (gap < 1e-6) return v;
	d = d.normalized();
	const double sep = (otherV.x - v.x) * d.x + (otherV.z - v.z) * d.z;
	if (sep <= 0) return v;
	const double allowed = sep * clampd((maxGap - gap) / .15, 0, 1), fix = sep - allowed;
	return {v.x + d.x * fix, v.z + d.z * fix};
}

CannonGaitState initCannonGait(const BodyPose& p, const Vec3& root, const Quat& r) {
	const Quat inv = r.conjugate();
	const char* sides[2] = {"left", "right"};
	std::vector<Vec3> feet;
	for (const char* s : sides) { const JointPose& shin = p.at(std::string(s) + "Shin"); feet.push_back(shin.p + Vec3(0, -.20, 0).applyQuaternion(shin.q)); }
	CannonGaitState g{FootPlanner(feet), {}, {}, {}, false};
	for (int j = 0; j < 2; j++) {
		g.offsets.push_back((feet[j] - root).applyQuaternion(inv));
		const JointPose& foot = p.at(std::string(sides[j]) + "Foot");
		g.footOffsets.push_back((foot.p - feet[j]).applyQuaternion(inv));
		g.footRot.push_back(inv * foot.q);
	}
	return g;
}

void applyCannonGait(BodyPose& p, CannonGaitState& g, const Vec3& root, const Quat& r, const Vec3& velocity, double dt) {
	std::vector<Vec3> desired;
	for (const Vec3& x : g.offsets) desired.push_back(x.applyQuaternion(r) + root);
	const std::vector<Vec3> feet = g.plan.advance(desired, velocity, dt);
	const Vec3 forward = Vec3(1, 0, 0).applyQuaternion(r), up(0, 1, 0);
	for (int j = 0; j < 2; j++) {
		const std::string s = j == 0 ? "left" : "right";
		const Vec3 hip = p["pelvis"].p + Vec3(0, -.06, j == 0 ? -.15 : .15).applyQuaternion(p["pelvis"].q);
		Vec3 ankle = feet[j];
		const Vec3 difference = ankle - hip;
		if (difference.length() > .815) ankle = hip + difference.withLength(.815);
		const Vec3 knee = solve2BoneIK(hip, ankle, .42, .40, forward);
		p[s + "Thigh"] = {hip.lerp(knee, .5), safeLimbQuat(hip, knee, &forward, &up)};
		p[s + "Shin"] = {knee.lerp(ankle, .5), safeLimbQuat(knee, ankle, &forward, &up)};
		p[s + "Foot"] = {ankle + g.footOffsets[j].applyQuaternion(r), r * g.footRot[j]};
	}
}

std::vector<GroundObstacle> groundFootprint(const BodyPose& pose) {
	// In the order the web fighter builds its pose (MMAStrikerStyle), which sets the
	// order resolveGroundMovement meets the obstacles in.
	static const char* ORDER[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove", "leftThigh", "rightThigh", "leftShin", "rightShin", "leftFoot", "rightFoot"};
	std::vector<GroundObstacle> out;
	std::vector<std::pair<std::string, JointPose>> parts;
	for (const char* n : ORDER) { auto it = pose.find(n); if (it != pose.end()) parts.push_back(*it); }
	for (const auto& [name, v] : pose) { bool known = false; for (const char* n : ORDER) if (name == n) known = true; if (!known) parts.push_back({name, v}); }
	for (const auto& [name, v] : parts) {
		if (!std::isfinite(v.p.x + v.p.y + v.p.z) || v.p.y > 1.25) continue;
		const std::string key = lower(name);
		auto has = [&](const char* t) { return key.find(t) != std::string::npos; };
		const double radius = key == "pelvis" ? .23 : key == "chest" ? .23 : key == "abdomen" ? .19 : key == "head" ? .15 : has("thigh") ? .13 : has("shin") ? .10 : has("foot") ? .11 : has("upperarm") ? .10 : has("forearm") ? .085 : .09;
		const double half = has("thigh") ? .21 : has("shin") ? .20 : has("upperarm") ? .175 : has("forearm") ? .155 : 0;
		const Vec3 axis = Vec3(0, half, 0).applyQuaternion(v.q);
		out.push_back({(v.p - axis).flat(), (v.p + axis).flat(), radius});
	}
	return out;
}

Vec3 resolveGroundMovement(const Vec3& from, const Vec3& to, const std::vector<GroundObstacle>& obstacles, double arena, double radius) {
	if (obstacles.empty()) return to;
	const Vec3 start = from.flat(), end = to.flat();
	Vec3 delta = end - start;
	const int count = std::max(1, int(std::ceil(delta.length() / .025)));
	const Vec3 stride = delta * (1.0 / count);
	Vec3 at = start;
	for (int k = 0; k < count; k++) {
		Vec3 move = stride;
		for (int pass = 0; pass < 3; pass++) {
			bool adjusted = false;
			for (const GroundObstacle& o : obstacles) {
				const double old = dist(at, o), minimum = std::min(old, radius + o.radius);
				const Vec3 next = at + move;
				if (dist(next, o) >= minimum - 1e-7) continue;
				Vec3 normal = at - groundNearest(at, o);
				if (normal.lengthSq() < 1e-12) { move = Vec3(); continue; }
				normal = normal.normalized();
				const double inward = move.dot(normal);
				if (inward < 0) { move = move + normal * (-inward); adjusted = true; }
			}
			if (!adjusted) break;
		}
		Vec3 next = at + move; constrainArena(next, arena);
		bool ok = true;
		for (const GroundObstacle& o : obstacles) if (!(dist(next, o) >= std::min(dist(at, o), radius + o.radius) - 1e-7)) { ok = false; break; }
		if (ok) at = next;
	}
	at.y = to.y;
	return at;
}

bool ejectFromGround(Vec3& root, BodyPose* pose, Vec3& velocity, const std::vector<GroundObstacle>& obstacles, double arena, double clearance, double rate) {
	const Vec3 at = root.flat();
	Vec3 push;
	for (const GroundObstacle& o : obstacles) {
		const Vec3 q = groundNearest(at, o); const double d = at.distanceTo(q), need = clearance + o.radius;
		if (d >= need) continue;
		Vec3 n = d < 1e-6 ? at.normalized() : (at - q) * (1 / d);
		if (n.lengthSq() < 1e-9) n = Vec3(1, 0, 0);
		push = push + n * (need - d);
	}
	if (push.lengthSq() < 1e-10) return false;
	if (push.length() > rate) push = push.withLength(rate);
	Vec3 next = at + push; constrainArena(next, arena);
	const Vec3 correction = next - at;
	root += correction;
	if (pose) for (auto& [n, v] : *pose) v.p += correction;
	const Vec3 normal = correction.normalized(); const double inward = velocity.dot(normal);
	if (inward < 0) velocity = velocity + normal * (-inward);
	return true;
}

bool clipGroundRoot(const Vec3& from, Vec3& root, BodyPose* pose, Vec3& velocity, const std::vector<GroundObstacle>& obstacles, double arena) {
	const Vec3 allowed = resolveGroundMovement(from, root, obstacles, arena), correction = allowed - root;
	if (correction.lengthSq() < 1e-12) return false;
	root = allowed;
	if (pose) for (auto& [n, v] : *pose) v.p += correction;
	const Vec3 normal = correction.normalized(); const double inward = velocity.dot(normal);
	if (inward < 0) velocity = velocity + normal * (-inward);
	return true;
}

} // namespace tttc
