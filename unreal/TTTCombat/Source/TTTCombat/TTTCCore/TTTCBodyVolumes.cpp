#include "TTTCBodyVolumes.h"
#include <algorithm>

namespace tttc {

const char* const TORSO_PARTS[5] = {"pelvis", "abdomen", "chest", "neck", "head"};

const std::map<std::string, Ellipsoid>& bodyEllipsoids() {
	static const std::map<std::string, Ellipsoid> E = {
		{"pelvis", {{.024, -.081, -.008}, {.117, .075, .138}}}, {"abdomen", {{.030, -.098, 0}, {.110, .087, .153}}},
		{"chest", {{-.018, -.022, .003}, {.118, .152, .160}}}, {"neck", {{-.026, .012, -.012}, {.055, .048, .077}}},
		{"head", {{.021, -.050, -.038}, {.075, .070, .075}}}};
	return E;
}

const std::vector<std::string>& limbParts() {
	static const std::vector<std::string> L = {"leftUpperArm", "leftForearm", "leftGlove", "leftThigh", "leftShin", "leftFoot",
		"rightUpperArm", "rightForearm", "rightGlove", "rightThigh", "rightShin", "rightFoot"};
	return L;
}

const std::map<std::string, Capsule>& limbCapsules() {
	static const std::map<std::string, Capsule> C = [] {
		std::map<std::string, Capsule> m;
		for (const char* s : {"left", "right"}) {
			const std::string S = s;
			m[S + "UpperArm"] = {{0, -.045, 0}, {0, .170, 0}, .072};
			m[S + "Forearm"] = {{0, -.110, 0}, {0, .063, 0}, .043};
			m[S + "Glove"] = {{0, -.012, -.020}, {0, -.004, -.020}, .049};
			m[S + "Thigh"] = {{0, -.130, 0}, {0, .085, 0}, .105};
			m[S + "Shin"] = {{0, -.113, 0}, {0, .130, 0}, .068};
			m[S + "Foot"] = {{0, 0, 0}, {0, 0, 0}, .058};
		}
		return m;
	}();
	return C;
}

static bool has(const BodyPose& p, const std::string& n) { return p.count(n) > 0; }
static Vec3 world(const BodyPose& p, const std::string& n, const Vec3& l) { const JointPose& j = p.at(n); return l.applyQuaternion(j.q) + j.p; }
static double minOf(const Vec3& v) { return std::min(v.x, std::min(v.y, v.z)); }
static bool isLeg(const std::string& n) { return n.find("Thigh") != std::string::npos || n.find("Shin") != std::string::npos; }

WorldCapsule capsule(const BodyPose& p, const std::string& n) { const Capsule& c = limbCapsules().at(n); return {world(p, n, c.a), world(p, n, c.b), c.r}; }

Depth ellipsoidDepth(const BodyPose& body, const std::string& part, const Vec3& point, double r) {
	const Ellipsoid& e = bodyEllipsoids().at(part); const Quat q = body.at(part).q, inv = q.conjugate(); const Vec3 c = world(body, part, e.c);
	const Vec3 local = (point - c).applyQuaternion(inv), s(e.s.x + r, e.s.y + r, e.s.z + r), u(local.x / s.x, local.y / s.y, local.z / s.z);
	const double d = u.length();
	if (d >= 1) return {0, point};
	const Vec3 out = d < 1e-6 ? Vec3(1, 0, 0) * s.x : local * (1 / d);
	return {(1 - d) * minOf(s), out.applyQuaternion(q) + c};
}

static double segDist(const Vec3& a, const Vec3& b, const Vec3& c, const Vec3& d) {
	double best = std::numeric_limits<double>::infinity();
	for (int i = 0; i <= 6; i++) {
		const Vec3 p = a.lerp(b, i / 6.0), cd = d - c;
		const double t = cd.lengthSq() < 1e-9 ? 0 : clampd((p - c).dot(cd) / cd.lengthSq(), 0, 1);
		best = std::min(best, p.distanceTo(c + cd * t));
	}
	return best;
}

std::vector<Overlap> overlaps(const BodyPose& a, const BodyPose& b, double tol, double limbTol) {
	std::vector<Overlap> out;
	for (const std::string& n : limbParts()) {
		if (!has(a, n)) continue;
		const WorldCapsule cp = capsule(a, n);
		for (const char* t : TORSO_PARTS) {
			if (!has(b, t)) continue;
			double d = 0; for (int i = 0; i <= 4; i++) d = std::max(d, ellipsoidDepth(b, t, cp.a.lerp(cp.b, i / 4.0), cp.r).depth);
			if (d > tol) out.push_back({n, t, d});
		}
		for (const std::string& m : limbParts()) {
			if (!has(b, m)) continue;
			const WorldCapsule cq = capsule(b, m); const double d = cp.r + cq.r - segDist(cp.a, cp.b, cq.a, cq.b);
			if (d > (isLeg(n) && isLeg(m) ? LEG_SQUEEZE : limbTol)) out.push_back({n, m, d});
		}
	}
	for (const char* t : {"head", "chest"}) for (const char* u : TORSO_PARTS) {
		if (!has(a, t) || !has(b, u)) continue;
		const Ellipsoid& e = bodyEllipsoids().at(t); const double d = ellipsoidDepth(b, u, world(a, t, e.c), minOf(e.s) * .8).depth;
		if (d > tol) out.push_back({t, u, d});
	}
	return out;
}

MatDepth matDepth(const BodyPose& a, double floor) {
	double d = 0; std::string part;
	for (const std::string& n : limbParts()) { if (!has(a, n)) continue;
		const WorldCapsule c = capsule(a, n); const double y = floor - (std::min(c.a.y, c.b.y) - c.r); if (y > d) { d = y; part = n; } }
	for (const char* t : TORSO_PARTS) { if (!has(a, t)) continue;
		const Ellipsoid& e = bodyEllipsoids().at(t); const Vec3 c = world(a, t, e.c); const double y = floor - (c.y - minOf(e.s)); if (y > d) { d = y; part = t; } }
	return {d, part};
}

std::vector<Overlap> selfOverlaps(const BodyPose& a, double tol) {
	std::vector<Overlap> out;
	for (const char* sc : {"left", "right"}) {
		const std::string s = sc;
		const std::vector<std::pair<std::string, std::vector<std::string>>> L = {
			{s + "Glove", {"chest", "abdomen", "pelvis", "head"}}, {s + "Forearm", {"abdomen", "pelvis", "head"}},
			{s + "Shin", {"chest", "abdomen"}}, {s + "Foot", {"chest", "abdomen", "pelvis"}}};
		for (const auto& [n, ts] : L) {
			if (!has(a, n)) continue;
			const WorldCapsule cp = capsule(a, n);
			for (const std::string& t : ts) {
				double d = 0; for (int i = 0; i <= 4; i++) d = std::max(d, ellipsoidDepth(a, t, cp.a.lerp(cp.b, i / 4.0), cp.r).depth);
				if (d > tol) out.push_back({n, t, d, true});
			}
		}
	}
	return out;
}

static bool pushPoint(Vec3& point, double r, const std::vector<const BodyPose*>& bodies, bool limbs = true, double margin = .006, const std::vector<std::string>& skip = {}) {
	bool moved = false;
	for (int k = 0; k < 4; k++) {
		bool hit = false;
		for (const BodyPose* bp : bodies) {
			const BodyPose& b = *bp;
			for (const char* t : TORSO_PARTS) {
				if (!has(b, t) || std::find(skip.begin(), skip.end(), t) != skip.end()) continue;
				const Depth e = ellipsoidDepth(b, t, point, r);
				if (e.depth > 0) { point = e.surface + (e.surface - world(b, t, bodyEllipsoids().at(t).c)).normalized() * margin; hit = moved = true; }
			}
			if (limbs) for (const std::string& m : limbParts()) {
				if (!has(b, m)) continue;
				const WorldCapsule c = capsule(b, m); const Vec3 ab = c.b - c.a;
				const double t = ab.lengthSq() < 1e-9 ? 0 : clampd((point - c.a).dot(ab) / ab.lengthSq(), 0, 1);
				const Vec3 q = c.a + ab * t; const double d = point.distanceTo(q), need = r + c.r;
				if (d < need - .012) { const Vec3 dir = d < 1e-6 ? Vec3(0, 1, 0) : (point - q) * (1 / d); point = q + dir * (need + margin - .012); hit = moved = true; }
			}
		}
		if (!hit) break;
	}
	return moved;
}

int settleLimbs(BodyPose& a, const std::vector<const BodyPose*>& others, const Vec3& forward, const std::vector<std::string>& keep) {
	const Vec3 up(0, 1, 0), F = forward.flat().normalized(); int fixes = 0;
	const std::vector<const BodyPose*> own{&a};
	const std::vector<std::string> torso(TORSO_PARTS, TORSO_PARTS + 5);
	struct Chain { const char *u, *l, *e; double len0, len1; };
	const Chain chains[2] = {{"UpperArm", "Forearm", "Glove", .175, .155}, {"Thigh", "Shin", "Foot", .21, .20}};
	for (const char* sc : {"left", "right"}) {
		const std::string s = sc;
		for (const Chain& ch : chains) {
			if (std::find(keep.begin(), keep.end(), s + (std::string(ch.u) == "UpperArm" ? "Arm" : "Leg")) != keep.end()) continue;
			if (!has(a, s + ch.u) || !has(a, s + ch.l) || !has(a, s + ch.e)) continue;
			JointPose& U = a[s + ch.u]; JointPose& D = a[s + ch.l]; JointPose& E = a[s + ch.e];
			const bool arm = std::string(ch.u) == "UpperArm";
			const Vec3 start = U.p + Vec3(0, ch.len0, 0).applyQuaternion(U.q);
			Vec3 mid = U.p + Vec3(0, -ch.len0, 0).applyQuaternion(U.q);
			Vec3 end = arm ? E.p : D.p + Vec3(0, -ch.len1, 0).applyQuaternion(D.q);
			const Vec3 endOld = end, midOld = mid;
			const double er = arm ? limbCapsules().at(s + "Glove").r : limbCapsules().at(s + "Foot").r, mr = arm ? limbCapsules().at(s + "Forearm").r : limbCapsules().at(s + "Shin").r;
			const bool endMoved = pushPoint(end, er, others) || (arm && pushPoint(end, er, own, false, .006, {"neck"}));
			bool midMoved = pushPoint(mid, arm ? mr + .01 : mr * .75, others, arm) || (!arm && pushPoint(mid, mr + .01, others, true, .006, torso))
				|| (arm && pushPoint(mid, mr, own, false, .006, {"chest", "neck", "head"}));
			for (double t : {.25, .5, .75}) {
				const Vec3 p1 = start.lerp(mid, t), p2 = mid.lerp(end, t); Vec3 q1 = p1, q2 = p2;
				if (pushPoint(q1, limbCapsules().at(s + ch.u).r * .8, others)) { mid += (q1 - p1) * (1 / t); midMoved = true; }
				if (pushPoint(q2, mr * .9, others)) {
					const Vec3 dl = q2 - p2;
					if (!arm && end.y < .085) mid += dl * (1 / (1 - t)); else { mid += dl; end += dl; }
					midMoved = true;
				}
			}
			if (!endMoved && !midMoved) continue;
			fixes++;
			const double reach = ch.len0 * 2 + ch.len1 * 2 - .005; const Vec3 off = end - start;
			if (off.length() > reach) end = start + off.withLength(reach);
			const Vec3 center = start.lerp(end, .5); Vec3 hint = mid - center; if (hint.lengthSq() < 1e-8) hint = midOld - center;
			const Vec3 m2 = solve2BoneIK(start, end, ch.len0 * 2, ch.len1 * 2, hint.normalized());
			U.p = start.lerp(m2, .5); U.q = safeLimbQuat(start, m2, &F, &up); D.p = m2.lerp(end, .5); D.q = safeLimbQuat(m2, end, &F, &up);
			const Vec3 shift = end - endOld; if (arm) E.p = end; else E.p += shift;
		}
	}
	return fixes;
}

int settlePair(BodyPose& a, BodyPose& b, const Vec3& forward, const std::vector<std::string>& keepA, const std::vector<std::string>& keepB) {
	int n = 0;
	for (int k = 0; k < 6; k++) { n += settleLimbs(a, {&b}, forward, keepA); n += settleLimbs(b, {&a}, -forward, keepB); }
	return n;
}

Vec3 strikeContact(const BodyPose& target, const std::string& part, const Vec3& from, double r) {
	const Ellipsoid& e = bodyEllipsoids().at(part); const Vec3 c = world(target, part, e.c); double lo = 0, hi = 1;
	auto at = [&](double t) { return c.lerp(from, t); };
	if (ellipsoidDepth(target, part, at(1), r).depth > 0) return at(1);
	for (int i = 0; i < 24; i++) { const double m = (lo + hi) / 2; if (ellipsoidDepth(target, part, at(m), r).depth > 0) lo = m; else hi = m; }
	return at(hi);
}

double keepInsideCage(std::vector<BodyPose*>& poses, Vec3& anchor, double cap) {
	double worst = 0; Vec3 dir;
	for (BodyPose* p : poses) for (auto& [n, v] : *p) { const double r = std::hypot(v.p.x, v.p.z); if (r - cap > worst) { worst = r - cap; dir = Vec3(v.p.x, 0, v.p.z).normalized(); } }
	if (worst <= 0) return 0;
	const Vec3 shift = dir * -(worst + .01);
	for (BodyPose* p : poses) for (auto& [n, v] : *p) v.p += shift;
	anchor += shift;
	return worst + keepInsideCage(poses, anchor, cap);
}

} // namespace tttc
