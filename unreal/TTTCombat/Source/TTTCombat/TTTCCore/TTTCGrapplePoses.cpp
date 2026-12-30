#include "TTTCGrapplePoses.h"
#include "TTTCBodyVolumes.h"
#include <algorithm>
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
	double cosAlpha = clampd((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), alpha = js::acos(cosAlpha);
	Vec3 bend = fwdHint; bend = bend - dir * bend.dot(dir);
	if (bend.lengthSq() < 0.001) { bend = {0, 0, 1}; bend = bend - dir * bend.dot(dir); }
	bend = bend.normalized();
	return root + dir * (l1 * js::cos(alpha)) + bend * (l1 * js::sin(alpha));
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

BodyPose& limitJoints(BodyPose& p, double thigh, double shin, double maxTwist) {
	auto end = [&](const std::string& seg, double h) { const JointPose& j = p.at(seg); return Vec3(0, -h, 0).applyQuaternion(j.q) + j.p; };
	for (const char* sc : {"left", "right"}) {
		const std::string s = sc;
		const Vec3 h = end(s + "Thigh", -thigh), k = end(s + "Thigh", thigh), a = end(s + "Shin", shin), ax = (a - h).normalized();
		Vec3 off = k - h; off = off - ax * off.dot(ax); if (off.length() <= .07) continue;
		const Vec3 kf = off.normalized(), sd = (a - k).normalized(); Vec3 front = kf - sd * kf.dot(sd); if (front.lengthSq() < 1e-6) continue;
		front = front.normalized();
		const Vec3 n = sd.cross(front); Quat& q = p[s + "Foot"].q;
		Vec3 toe = Vec3(1, 0, 0).applyQuaternion(q); const Vec3 laces = Vec3(0, 1, 0).applyQuaternion(q);
		if (laces.dot(front) < -.55 && toe.dot(sd) > .3) q = Quat::fromAxisAngle(toe, kPi) * q;
		const double tw = toe.dot(n);
		if (std::abs(tw) > maxTwist) {
			const Vec3 flat = (toe - n * tw).normalized(), want = flat * std::sqrt(1 - maxTwist * maxTwist) + n * (jsSign(tw) * maxTwist);
			q = Quat::fromUnitVectors(toe, want) * q; toe = want;
		}
		if (toe.dot(front) < -.3) { const Vec3 want = (toe + front * (-.3 - toe.dot(front))).normalized(); q = Quat::fromUnitVectors(toe, want) * q; }
	}
	return p;
}

static bool lowerHasAny(const std::string& n) {
	std::string l = n; for (auto& c : l) c = (char)std::tolower((unsigned char)c);
	return l.find("thigh") != std::string::npos || l.find("shin") != std::string::npos || l.find("foot") != std::string::npos || l.find("pelvis") != std::string::npos;
}

static double angleTo(const Vec3& a, const Vec3& b) {
	const double den = std::sqrt(a.lengthSq() * b.lengthSq()); if (den == 0) return kPi / 2;
	return js::acos(clampd(a.dot(b) / den, -1, 1));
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
	const Vec3 hip = point(x, h, kneeBelly && top ? G.kbHipZ * side : HG && top ? G.hgTopZ * side : 0);
	const double pitch = HG ? (top ? G.hgTopPitch : G.hgBotPitch) : kneeBelly && top ? G.kbPitch : top ? topP[stage] : botP[stage];
	const Vec3 localF = kneeBelly && top ? (R * static_cast<double>(-side) + F * G.kbFaceHead).normalized() : ((stage == 0 || stage == 4) && !top) ? -F : F;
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
	auto rotateUpper = [&](const Quat& q, const Vec3& piv) { for (auto& [n, v] : p) if (!lowerHasAny(n)) { v.p = (v.p - piv).applyQuaternion(q) + piv; v.q = q * v.q; } };
	// ELB-HOOK-001: elbows go to the face; turtle: the top fighter punches the ribs.
	const std::string strikePart = kneeBelly && !top ? "abdomen" : !elbow && ((stage == 0 && top) || (stage == 1 && top)) ? "chest" : "head";
	const auto& l = CANNON_LENGTHS;

	// GRP-015: a mounted elbow bends the top fighter down from the hips toward the face.
	if (elbow && top && strike > 0 && stage == 4) rotateUpper(Quat::fromAxisAngle(pitchAxis, .66 * std::min(1.0, strike)), p["pelvis"].p);
	// ELB-HOOK-001: the shoulders turn into an elbow: they wind back as the elbow lifts, then turn through as it lands.
	if (elbow && strike > 0 && target) {
		const std::string hs = hand == 1 ? "right" : "left"; const double t = std::min(1.0, strike);
		const Vec3 piv = p["pelvis"].p, sh = p[hs + "UpperArm"].p, C = strikeContact(*target, strikePart, sh, .045);
		auto turnQ = [&](double ang) { return Quat::fromAxisAngle(U, ang); };
		const double t0 = ((sh - piv).applyQuaternion(turnQ(.3)) + piv).distanceTo(C), t1 = ((sh - piv).applyQuaternion(turnQ(-.3)) + piv).distanceTo(C);
		const double sg = t0 < t1 ? 1 : -1;
		const double ang = sg * (t < .45 ? -.15 * (t / .45) : -.15 + .45 * ((t - .45) / .55));
		rotateUpper(turnQ(ang), piv);
	}
	// GRD-001: a ground strike that can't reach leans the striker's upper body in from the hips so the fist or elbow lands.
	if (strike > 0 && target) {
		const std::string hs = hand == 1 ? "right" : "left"; const JointPose ua = p[hs + "UpperArm"], fa = p[hs + "Forearm"];
		const Vec3 sh = ua.p + (ua.p - fa.p).normalized() * (l[0] / 2), contact = strikeContact(*target, strikePart, sh, elbow ? .05 : .055);
		const double need = sh.distanceTo(contact) - (elbow ? l[0] - .02 : l[0] + l[1] - .04);
		// BOT-ELB-001: from underneath, a target closer than the upper arm draws the shoulder back a little.
		if (elbow && !top && need < -.02) {
			const Vec3 piv = p["pelvis"].p, v = sh - piv, want = contact - piv; Vec3 ax = want.cross(v);
			if (ax.lengthSq() > 1e-8) { ax = ax.normalized(); rotateUpper(Quat::fromAxisAngle(ax, std::min(.35, -need / std::max(.2, v.length())) * std::min(1.0, strike)), piv); }
		}
		if (need > 0) {
			const Vec3 piv = p["pelvis"].p, v = sh - piv, want = contact - piv; Vec3 ax = v.cross(want);
			if (ax.lengthSq() > 1e-8) {
				ax = ax.normalized(); const double full = angleTo(v, want);
				const double cap = top ? .62 : elbow && !kneeBelly ? .45 : kneeBelly ? 0 : stage == 4 ? .24 : .35;
				rotateUpper(Quat::fromAxisAngle(ax, std::min({full, need / std::max(.2, v.length()), cap}) * std::min(1.0, strike)), piv);
			}
		}
	}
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
		const double crawl = !top && crawlPhase != 0 ? js::sin(crawlPhase + j * kPi) * .10 : 0;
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
		const Vec3 mid = legStart.lerp(foot, .5);
		Vec3 hint;
		if (kneeBelly && top) hint = j == kb ? *bellyKnee - mid : W(G.kbPostKnee) - mid;
		else if (HG) hint = W(top ? (j == tj ? G.hgTopTrappedKnee : G.hgTopFreeKnee) : (j == tj ? G.hgBotTrapKnee : G.hgBotLockKnee)) - mid;
		else if (kneeBelly && !top && sign * mirror == side) hint = U * .15 + R * (side * .5);
		else if ((stage == 0 || stage == 4) && !top) hint = U + Rl * (sign * .35);
		else if ((stage == 2 && !top && j == 1) || (stage == 0 && top)) hint = -U + localF * .3;
		else hint = localF;
		limb(th, sh, ft, legStart, foot, l[2], l[3], hint);
		p[ft].q = yaw * base.at(ft).q;
		// Owner review 2026-12-29: the top fighter in half guard kneels laces down, each foot along its shin, toes back.
		if (HG && top) {
			const Vec3 knee = Vec3(0, -l[2] / 2, 0).applyQuaternion(p[th].q) + p[th].p; Vec3 toe = (p[ft].p - knee).flat();
			if (toe.lengthSq() > 1e-6) { toe = toe.normalized(); p[ft].q = Quat::fromAxisAngle(toe, kPi) * (Quat::fromUnitVectors(localF, toe) * p[ft].q); }
		}
		// Knee on belly: the posted foot flat, toes the way the knee points; the belly-side foot laces down.
		if (kneeBelly && top) {
			const Vec3 pk = Vec3(0, -l[2] / 2, 0).applyQuaternion(p[th].q) + p[th].p;
			const Vec3 toe = j == kb ? bellyDir->flat().normalized() : (pk - legStart).flat().normalized();
			p[ft].q = Quat::fromUnitVectors(localF, toe) * p[ft].q;
			if (j == kb) p[ft].q = Quat::fromAxisAngle(toe, kPi) * p[ft].q;
		}
		const Vec3 shoulder = p[a].p + (p[a].p - p[b].p).normalized() * (l[0] / 2);
		const double crawlHand = crawlPhase != 0 ? js::sin(crawlPhase + j * kPi) * .13 : 0;
		Vec3 goal;
		if (kneeBelly && top) goal = j == kb ? W(G.kbStomachHand) : W(G.kbReadyHand);
		else if (HG) goal = top ? (j == tj ? W(G.hgTopUnderhook) : W(G.hgTopPost)) : (j == tj ? W(G.hgBotFrame) : W(G.hgBotUnderhook));
		else if (stage == 4) goal = top ? point(.42, .45, sign * .28) : fp(G.mbShield.x, G.mbShield.y, sign * G.mbShield.z);  // a two-glove high guard
		else if (stage == 5) goal = top ? point(.14, .55, sign * .07) : point(.22, .60, sign * .11);
		else if (top) goal = stage == 2 ? point(G.okHand.x, G.okHand.y, sign * G.okHand.z) : point(stage == 0 ? .17 : stage >= 2 ? .18 : .13, stage == 0 ? .40 : stage == 1 ? .55 : .98, sign * (stage >= 2 ? .05 : .18));
		else if (stage == 1) goal = point(.43 + crawlHand, .10, sign * .26);
		else if (stage == 0) goal = point(.06, .46, sign * .24);
		else if (stage == 3) goal = point(.24, 1.0, sign * .11);
		else goal = point(.22, .72, sign * .10);
		if (strike > 0 && j == hand && !(elbow && target)) {
			const Vec3 to = target ? strikeContact(*target, strikePart, shoulder, .055) : top ? point(.45, stage == 0 ? .42 : stage == 1 ? .59 : stage == 2 ? .95 : 1.42, 0) : point(-.24, stage == 0 ? .57 : .95, 0);
			goal = goal.lerp(to, strike);
		}
		if (strike > 0 && j == hand && top && !elbow) goal.y += js::sin(kPi * strike) * .20;
		// GRD-002: punches travel a hooking arc out and round, then land on the target.
		if (strike > 0 && j == hand && target && !elbow) goal += Rl * (sign * js::sin(kPi * std::min(1.0, strike)) * .14);
		Vec3 armHint = stage == 4 && !top && !(strike > 0 && j == hand) ? -F + U * .35 + Rl * (sign * .3) : Rl * sign + U * -.3;
		// ELB-HOOK-001: every ground elbow is thrown like a hook: it lifts out and up, then turns in with the shoulders,
		// and the point of the elbow lands with the arm folded and the forearm across the chest.
		if (elbow && strike > 0 && j == hand && target) {
			const double t = std::min(1.0, strike); const Vec3 out = Rl * sign, across = -out, C = strikeContact(*target, strikePart, shoulder, .045);
			Vec3 dir = C - shoulder; const double d = dir.length(); dir = dir.normalized();
			const double L0 = l[0] - .005, L1 = l[1] - .01;
			const Vec3 Ech = shoulder + (out * .75 + U * .55 + dir * .25).normalized() * L0, Eland = shoulder + dir * std::min(d, L0);
			auto fore = [&](const Vec3& E, double k) { return E + (across * (.55 + .25 * k) + (shoulder - E).normalized() * (.6 - .05 * k) + U * .15).normalized() * L1; };
			Vec3 E, fist; const Vec3 rest = goal;
			if (t < .45) { const double u = t / .45; E = shoulder + (Ech - shoulder).normalized() * L0; fist = rest.lerp(fore(Ech, 0), u); }
			else {
				const double u = (t - .45) / .55, ease = u * u * (3 - 2 * u);
				E = shoulder + (Ech - shoulder).normalized().lerp((Eland - shoulder).normalized(), ease).normalized() * std::min(L0, Ech.distanceTo(shoulder) * (1 - ease) + Eland.distanceTo(shoulder) * ease);
				fist = fore(E, ease);
			}
			goal = fist; armHint = (E - shoulder.lerp(fist, .5)).normalized();
		}
		limb(a, b, e, shoulder, goal, l[0], l[1], armHint);
	}
	for (auto& [n, v] : p) v.p.y = std::max(.05, v.p.y);
	limitJoints(p);  // JNT-001: no knee bends backward, no ankle twists or folds the wrong way
	return p;
}

} // namespace tttc
