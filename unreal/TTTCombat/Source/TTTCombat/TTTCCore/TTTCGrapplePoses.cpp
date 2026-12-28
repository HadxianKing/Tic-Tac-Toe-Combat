#include "TTTCGrapplePoses.h"
#include <cctype>

namespace tttc {

const GroundPositions& defaultGroundPositions() { static const GroundPositions G; return G; }

Quat quatFromBasis(const Vec3& x, const Vec3& y, const Vec3& z) {
	const double m11 = x.x, m12 = y.x, m13 = z.x, m21 = x.y, m22 = y.y, m23 = z.y, m31 = x.z, m32 = y.z, m33 = z.z;
	const double trace = m11 + m22 + m33;
	if (trace > 0) { double s = .5 / std::sqrt(trace + 1.0); return {(m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, .25 / s}; }
	if (m11 > m22 && m11 > m33) { double s = 2.0 * std::sqrt(1.0 + m11 - m22 - m33); return {.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s}; }
	if (m22 > m33) { double s = 2.0 * std::sqrt(1.0 + m22 - m11 - m33); return {(m12 + m21) / s, .25 * s, (m23 + m32) / s, (m13 - m31) / s}; }
	double s = 2.0 * std::sqrt(1.0 + m33 - m11 - m22); return {(m13 + m31) / s, (m23 + m32) / s, .25 * s, (m21 - m12) / s};
}

Vec3 solve2BoneIK(const Vec3& root, const Vec3& target, double l1, double l2, const Vec3& fwdHint) {
	Vec3 toTarget = target - root;
	double d = std::max(0.08, std::min(l1 + l2 - 0.005, toTarget.length()));
	Vec3 dir = toTarget * (1 / d);
	double cosAlpha = clampd((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), alpha = std::acos(cosAlpha);
	Vec3 bend = fwdHint; bend = bend - dir * bend.dot(dir);
	if (bend.lengthSq() < 0.001) { bend = {0, 0, 1}; bend = bend - dir * bend.dot(dir); }
	bend = bend.normalized();
	return root + dir * (l1 * std::cos(alpha)) + bend * (l1 * std::sin(alpha));
}

Quat safeLimbQuat(const Vec3& fromPt, const Vec3& toPt, const Vec3* hintFwd, const Vec3* hintUp) {
	Vec3 localY = fromPt - toPt; double len = localY.length();
	if (len < 1e-4) return Quat();
	localY = localY * (1 / len);
	Vec3 localX = hintFwd ? *hintFwd : Vec3(1, 0, 0); localX = localX - localY * localX.dot(localY);
	if (localX.lengthSq() < 1e-4 && hintUp) { localX = *hintUp; localX = localX - localY * localX.dot(localY); }
	if (localX.lengthSq() < 1e-4) { localX = {1, 0, 0}; localX = localX - localY * localX.dot(localY); }
	if (localX.lengthSq() < 1e-4) { localX = {0, 0, 1}; localX = localX - localY * localX.dot(localY); }
	localX = localX.normalized();
	Vec3 localZ = localX.cross(localY).normalized();
	localX = localY.cross(localZ).normalized();
	return quatFromBasis(localX, localY, localZ);
}

BodyPose blendPose(const BodyPose& a, const BodyPose& b, double t) {
	double x = clampd(t, 0, 1), w = x * x * (3 - 2 * x);
	BodyPose out;
	for (const auto& [n, v] : b) {
		auto it = a.find(n); const JointPose& from = it == a.end() ? v : it->second;
		out[n] = {from.p.lerp(v.p, w), from.q.slerp(v.q, w)};
	}
	return out;
}

static bool lowerHasAny(const std::string& n) {
	std::string l = n; for (auto& c : l) c = (char)std::tolower((unsigned char)c);
	return l.find("thigh") != std::string::npos || l.find("shin") != std::string::npos || l.find("foot") != std::string::npos || l.find("pelvis") != std::string::npos;
}

BodyPose grapplePose(const BodyPose& base, const Vec3& anchor, const Vec3& forward, int stage, bool top,
	double strike, int hand, const BodyPose* target, double crawlPhase, bool advancedKnee, int side, bool elbow, const GroundPositions& G) {
	const Vec3 U(0, 1, 0);
	const Vec3 F = forward.flat().normalized(), R(-F.z, 0, F.x);
	BodyPose p = base;
	const Vec3 center = anchor.flat();
	auto point = [&](double x, double y, double z) { return center + F * x + U * y + R * z; };
	auto pv = [&](const Vec3& v, double zs) { return point(v.x, v.y, v.z * zs); };
	const bool kneeBelly = stage == 4 && advancedKnee;
	if (kneeBelly && !top && strike > 0) hand = side == 1 ? 1 : 0;
	const bool HG = stage == 0;
	static const double topH[6] = {.50, .67, .81, .86, .55, .24}, botH[6] = {.25, .46, .50, .86, .20, .24};
	static const double topX[6] = {-.17, -.34, -.38, -.37, .03, -.30}, botX[6] = {.17, .05, .04, .03, .10, .02};
	static const double topP[6] = {.85, .78, .40, .08, .36, -.12}, botP[6] = {-1.36, 1.30, .22, .04, -1.48, -.28};
	const double h = HG ? (top ? G.hgTopH : G.hgBotH) : kneeBelly && top ? G.kbHipH : top ? topH[stage] : botH[stage];
	const double x = HG ? (top ? G.hgTopX : G.hgBotX) : kneeBelly && top ? G.kbHipX : top ? topX[stage] : botX[stage];
	const Vec3 hip = point(x, h, kneeBelly && top ? G.kbHipZ * side : 0);
	const double pitch = HG ? (top ? G.hgTopPitch : G.hgBotPitch) : kneeBelly && top ? G.kbPitch : top ? topP[stage] : botP[stage];
	const Vec3 localF = kneeBelly && top ? R * (double)(-side) : ((stage == 0 || stage == 4) && !top) ? -F : F;
	const Vec3 oldF = Vec3(1, 0, 0).applyQuaternion(base.at("pelvis").q).flat().normalized();
	const Vec3 Rl(-localF.z, 0, localF.x);
	double sgn = Rl.dot(R); const double mirror = kneeBelly && top ? 1 : (sgn > 0 ? 1 : sgn < 0 ? -1 : 1);
	const Vec3 pitchAxis = U.cross(localF).normalized();
	const Quat yaw = Quat::fromUnitVectors(oldF, localF), turn = Quat::fromAxisAngle(U.cross(localF), pitch) * yaw;
	const Vec3 basePelvis = base.at("pelvis").p;
	for (auto& [n, v] : p) { v.p = (v.p - basePelvis).applyQuaternion(turn) + hip; v.q = turn * v.q; }

	auto limb = [&](const std::string& a, const std::string& b, const std::string& e, const Vec3& start, Vec3 end, double l1, double l2, const Vec3& hint) {
		Vec3 off = end - start;
		if (off.length() > l1 + l2 - .005) { off = off.withLength(l1 + l2 - .005); end = start + off; }
		if (off.length() < .07) end = start + F * .07;
		const Vec3 mid = solve2BoneIK(start, end, l1, l2, hint);
		const Vec3 pts[2][2] = {{start, mid}, {mid, end}};
		const std::string* names[2] = {&a, &b};
		for (int k = 0; k < 2; k++) { p[*names[k]].p = pts[k][0].lerp(pts[k][1], .5); p[*names[k]].q = safeLimbQuat(pts[k][0], pts[k][1], &F, &U); }
		p[e].p = end;
	};

	// GRP-015: a mounted elbow bends the top fighter down from the hips toward the face.
	if (elbow && top && strike > 0 && stage == 4) {
		const Quat q = Quat::fromAxisAngle(pitchAxis, .66 * std::min(1.0, strike)); const Vec3 piv = p["pelvis"].p;
		for (auto& [n, v] : p) if (!lowerHasAny(n)) { v.p = (v.p - piv).applyQuaternion(q) + piv; v.q = q * v.q; }
	}
	const auto& l = CANNON_LENGTHS;
	for (int j = 0; j < 2; j++) {
		const std::string s = j == 0 ? "left" : "right"; const double sign = j == 0 ? -1 : 1;
		const std::string a = s + "UpperArm", b = s + "Forearm", e = s + "Glove", th = s + "Thigh", sh = s + "Shin", ft = s + "Foot";
		// Hip sockets sit in the turned pelvis, not on fixed world axes.
		const Vec3 legStart = p[th].p + Vec3(0, l[2] / 2, 0).applyQuaternion(p[th].q);
		auto fp = [&](double X, double Y, double Z) { return point(X, Y, Z * mirror); };
		auto W = [&](const Vec3& v) { return pv(v, side); };
		const int tj = side == 1 ? 0 : 1, kb = side == 1 ? 0 : 1;
		std::optional<Vec3> bellyKnee, bellyDir;
		if (kneeBelly && top && j == kb) { bellyKnee = W(G.kbBellyKnee); bellyDir = (W(G.kbBellyShin) - W({0, 0, 0})).normalized(); }
		const double crawl = !top && crawlPhase != 0 ? std::sin(crawlPhase + j * kPi) * .10 : 0;
		Vec3 foot;
		if (kneeBelly && top) foot = j == kb ? *bellyKnee + *bellyDir * (l[3] * .98) : W(G.kbPostFoot);
		else if (HG) foot = top ? (j == tj ? W(G.hgTopTrappedFoot) : W(G.hgTopFreeFoot)) : (j == tj ? W(G.hgBotTrapFoot) : W(G.hgBotLockFoot));
		else if (stage == 4) foot = top ? fp(-.15, .08, sign * .40) : kneeBelly && sign * mirror == side ? point(-.86, .10, side * .20) : fp(-.57, .09, sign * .22);
		else if (stage == 5) foot = top ? fp(.12, .15, sign * .15) : fp(.50, .07, sign * .24);
		else if (stage == 1) foot = fp(x - .50 + crawl, .07, sign * .23);
		else if (stage == 2 && !top) foot = j == 1 ? fp(x - .44, .07, sign * .15) : fp(x + .38, .07, sign * .19);
		else if (stage == 2 && j == 1) foot = fp(x - .38, .07, sign * .23);
		else foot = fp(x + .15, .07, sign * .20);
		// Knees bend the way the body faces; on one knee the back knee goes to the mat.
		Vec3 hint;
		if (kneeBelly && top) hint = j == kb ? *bellyKnee - legStart.lerp(foot, .5) : U + R * (side * .35);
		else if (HG) hint = top ? (j == tj ? -U + F * .25 : U * -.25 + F * 1.0) : (j == tj ? U + R * (-.35 * side) : U + R * (-.9 * side));
		else if (kneeBelly && !top && sign * mirror == side) hint = U * .15 + R * (side * .5);
		else if ((stage == 0 || stage == 4) && !top) hint = U + Rl * (sign * .35);
		else if ((stage == 2 && !top && j == 1) || (stage == 0 && top)) hint = -U + localF * .3;
		else hint = localF;
		limb(th, sh, ft, legStart, foot, l[2], l[3], hint);
		p[ft].q = yaw * base.at(ft).q;
		const Vec3 shoulder = p[a].p + (p[a].p - p[b].p).normalized() * (l[0] / 2);
		// GRP-016: a strike lands on the surface of the head or chest, not at its centre inside it.
		auto landing = [&](const Vec3& at, double r) { return at + (shoulder - at).normalized() * r; };
		const double crawlHand = crawlPhase != 0 ? std::sin(crawlPhase + j * kPi) * .13 : 0;
		Vec3 goal;
		if (kneeBelly && top) goal = j == kb ? W(G.kbStomachHand) : W(G.kbReadyHand);
		else if (HG) goal = top ? (j == tj ? W(G.hgTopUnderhook) : W(G.hgTopPost)) : (j == tj ? W(G.hgBotFrame) : W(G.hgBotUnderhook));
		else if (stage == 4) goal = top ? point(.42, .45, sign * .28) : kneeBelly ? (sign * mirror == side ? W(G.kbBotFrame) : W(G.kbBotGuard)) : point(G.mbShield.x, G.mbShield.y, sign * G.mbShield.z);
		else if (stage == 5) goal = top ? point(.14, .55, sign * .07) : point(.22, .60, sign * .11);
		else if (top) goal = stage == 2 ? point(G.okHand.x, G.okHand.y, sign * G.okHand.z) : point(stage == 0 ? .17 : stage >= 2 ? .18 : .13, stage == 0 ? .40 : stage == 1 ? .55 : .98, sign * (stage >= 2 ? .05 : .18));
		else if (stage == 1) goal = point(.43 + crawlHand, .10, sign * .26);
		else if (stage == 0) goal = point(.06, .46, sign * .24);
		else if (stage == 3) goal = point(.24, 1.0, sign * .11);
		else goal = point(.22, .72, sign * .10);
		if (strike > 0 && j == hand) {
			Vec3 to;
			if (target) to = kneeBelly && !top ? landing(target->at("chest").p + U * -.05, .17) : landing(stage == 0 && top ? target->at("chest").p : target->at("head").p, stage == 0 && top ? .17 : .13);
			else to = top ? point(.45, stage == 0 ? .42 : stage == 1 ? .59 : stage == 2 ? .95 : 1.42, 0) : point(-.24, stage == 0 ? .57 : .95, 0);
			goal = goal.lerp(to, strike);
		}
		if (strike > 0 && j == hand && top) goal.y += std::sin(kPi * strike) * .20;
		Vec3 armHint = Rl * sign + U * -.3;
		// GRP-015: a mounted elbow folds the fist back by the head and drives the elbow down at the face.
		if (elbow && top && strike > 0 && j == hand && target) {
			const Vec3 face = target->at("head").p + U * .13, reach = face - shoulder;
			const Vec3 drive = shoulder + reach.withLength(std::min(.345, reach.length()));
			const Vec3 fist = drive + (shoulder - drive).normalized() * .22 + U * .10 + Rl * (sign * .06);
			const double w = std::min(1.0, strike * 1.3);
			goal = goal.lerp(fist, w);
			armHint = (drive - shoulder).normalized().lerp(armHint, 1 - w).normalized();
		}
		limb(a, b, e, shoulder, goal, l[0], l[1], armHint);
	}
	for (auto& [n, v] : p) v.p.y = std::max(.05, v.p.y);
	return p;
}

} // namespace tttc
