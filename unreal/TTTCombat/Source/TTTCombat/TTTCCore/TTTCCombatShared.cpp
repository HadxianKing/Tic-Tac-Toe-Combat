#include "TTTCCombatShared.h"
#include <cctype>
#include <map>

namespace tttc {

namespace {
// three.js-style mutable vector, so the port follows the web code's in-place updates.
struct V : Vec3 {
	V() = default;
	V(double X, double Y, double Z) : Vec3(X, Y, Z) {}
	V(const Vec3& v) : Vec3(v) {}
	V& addScaledVector(const Vec3& v, double s) { x += v.x * s; y += v.y * s; z += v.z * s; return *this; }
	V& add(const Vec3& v) { x += v.x; y += v.y; z += v.z; return *this; }
	V& sub(const Vec3& v) { x -= v.x; y -= v.y; z -= v.z; return *this; }
	V& multiplyScalar(double s) { x *= s; y *= s; z *= s; return *this; }
	V& normalize() { double l = length(); if (l == 0) l = 1; return multiplyScalar(1 / l); }
	V& setLength(double l) { return normalize().multiplyScalar(l); }
	V& setY(double v) { y = v; return *this; }
	V& copy(const Vec3& v) { x = v.x; y = v.y; z = v.z; return *this; }
	V& lerp(const Vec3& v, double a) { x += (v.x - x) * a; y += (v.y - y) * a; z += (v.z - z) * a; return *this; }
	V& applyQuaternion(const Quat& q) { Vec3 r = Vec3::applyQuaternion(q); x = r.x; y = r.y; z = r.z; return *this; }
	V clone() const { return *this; }
};
V crossv(const Vec3& a, const Vec3& b) { return V(a.cross(b)); }
const V UPV(0, 1, 0);
bool has(const std::string& s, const char* t) { return s.find(t) != std::string::npos; }
std::string lowerOf(const std::string& s) { std::string k(s); for (char& c : k) c = char(std::tolower(static_cast<unsigned char>(c))); return k; }
bool hasI(const std::string& s, const char* t) { return lowerOf(s).find(lowerOf(t)) != std::string::npos; }
bool ends(const std::string& s, const char* t) { const size_t n = std::char_traits<char>::length(t); return s.size() >= n && s.compare(s.size() - n, n, t) == 0; }
Quat axisAngle(const Vec3& a, double angle) { return Quat::fromAxisAngle(a, angle); }
// premultiply: q = a * q
void premul(Quat& q, const Quat& a) { q = a * q; }
// Quaternion.slerp in place, as three r186.
void slerpIn(Quat& q, const Quat& b, double t) { q = q.slerp(b, t); }
Quat eulerYXZ(double x, double y, double z) {
	const double c1 = js::cos(x / 2), c2 = js::cos(y / 2), c3 = js::cos(z / 2), s1 = js::sin(x / 2), s2 = js::sin(y / 2), s3 = js::sin(z / 2);
	return {s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3};
}
V shinEnd(const JointPose& shin, double y) { return V(shin.p).add(V(0, y, 0).applyQuaternion(shin.q)); }
const char* UPPER_CHAIN[10] = {"abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove"};
const char* TORSO_ARMS[11] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove"};
Vec3 highKickKnee(const Vec3& hip, const Vec3& ankle, const Vec3& hint) {
	V axis = V(ankle).sub(hip); const double d = axis.length(); axis.normalize();
	const double along = (.42 * .42 + d * d - .40 * .40) / (2 * d), perp = std::sqrt(std::max(0.0, .42 * .42 - along * along));
	V bend = V(hint).addScaledVector(axis, -hint.dot(axis)).normalize();
	if (bend.lengthSq() < .001) bend = V(0, 1, 0).addScaledVector(axis, -axis.y).normalize();
	return V(hip).addScaledVector(axis, along).addScaledVector(bend, perp);
}
void setLimb(BodyPose& p, const std::string& name, const Vec3& a, const Vec3& b, const Vec3& fwd, const Vec3& up) {
	p[name] = {V(a).lerp(b, .5), safeLimbQuat(a, b, &fwd, &up)};
}
}

double strikeReach(const std::string& s) {
	static const std::map<std::string, double> R{{"jab", 1.27}, {"cross", 1.17}, {"leadHook", 1.15}, {"rearHook", 1.05}, {"leadBodyPunch", 1.2}, {"rearBodyPunch", 1.1}, {"leadBodyHook", 1.1}, {"rearBodyHook", 1.0}};
	auto it = R.find(s); return it == R.end() ? std::nan("") : it->second;
}

double rangeAssist(const std::string& strike, double time, double gap) {
	const double reach = strike.empty() ? std::nan("") : strikeReach(strike);
	if (std::isnan(reach) || std::isnan(gap) || !std::isfinite(gap) || time >= ASSIST_WINDOW) return 0;
	const double shortBy = gap - reach;
	if (shortBy <= 0 || shortBy > ASSIST_RANGE) return 0;
	return shortBy / ASSIST_WINDOW;
}

CombatVector attackDrive(CombatVector command, const std::string& strike, double time, bool free, CombatVector toward, bool allowStiff, double gap, bool* same) {
	if (same) *same = false;
	const bool stiffKick = has(strike, "HighKick") || has(strike, "BodyKick");
	if (!free) { if (stiffKick) return {0, 0}; if (same) *same = true; return command; }
	const double assist = rangeAssist(strike, time, gap);
	if (assist > 0) return {command.x + toward.x * assist, command.z + toward.z * assist};
	if (stiffKick) return {0, 0};
	if ((has(strike, "Leap") || has(strike, "Gazelle") || has(strike, "Overhand")) && time < .36) return {toward.x * 1.8, toward.z * 1.8};
	if (strike == "rearExtended" && time < .32 && allowStiff) return {command.x + toward.x * .78, command.z + toward.z * .78};
	if ((strike == "leadKick" || strike == "rearKick") && time < .38) { const double drive = strike == "leadKick" ? .20 : 1.25; return {toward.x * drive, toward.z * drive}; }
	if (same) *same = true;
	return command;
}

double strikeContactRadius(const std::string& s) { return hasI(s, "elbow") ? .095 : (hasI(s, "knee") || hasI(s, "kick")) ? .12 : .105; }

StrikeContactSpec strikeContactSpec(const std::string& s) {
	if (hasI(s, "elbow")) return {"UpperArm", -.175};
	if (hasI(s, "knee")) return {"Shin", .20};
	if (has(s, "HighKick") || has(s, "BodyKick")) return {"Shin", -.16};
	if (hasI(s, "kick")) return {"Foot", 0};
	return {"Glove", 0};
}

KneePath kneeTrajectory(const Vec3& hip, const Vec3& oldKnee, const Vec3& target, const Vec3& dir, double w) {
	V goal = V(target).sub(hip); goal.setLength(std::min(.42, goal.length()));
	V knee = V(oldKnee).lerp(V(hip).add(goal), w).sub(hip).setLength(.42).add(hip);
	V ankle = knee.clone().addScaledVector(dir, -.22 * w).add(V(0, -.40 + .07 * w, 0));
	ankle.sub(knee).setLength(.40).add(knee);
	return {knee, ankle};
}

int strikeSideIndex(const std::string& s, bool southpaw) {
	const bool lead = s.rfind("lead", 0) == 0 || s == "jab" || s == "hook" || s == "shortPunch";
	return (lead ? 0 : 1) ^ (southpaw ? 1 : 0);
}

HighKickSequence highKickSequence(double phase) {
	auto f = [&](double a, double b) { return smoothstep(phase, a, b); };
	const double settle = 1 - f(.76, .91), step = f(.015, .15) * (1 - f(.91, .995));
	return {step, .045 * js::sin(kPi * f(.015, .15)) + .025 * js::sin(kPi * f(.91, .995)), f(0, .12) * (1 - f(.15, .31)), f(.01, .13) * (1 - f(.19, .35)),
		f(.13, .30) * settle, f(.12, .27) * settle, f(.18, .34) * settle, f(.19, .36), f(.18, .255) * (1 - f(.27, .36))};
}

Quat safeGloveQuat(const Vec3& fromElbow, const Vec3& toWrist, const Vec3& forwardDir, double pronationAngle) {
	V dir = V(toWrist).sub(fromElbow);
	const double len = dir.length();
	if (len < 1e-4) return Quat();
	dir.multiplyScalar(1 / len);
	V knuckle = V(forwardDir);
	knuckle.addScaledVector(dir, -knuckle.dot(dir));
	if (knuckle.lengthSq() < 1e-4) { knuckle = V(0, 0, 1); knuckle.addScaledVector(dir, -knuckle.dot(dir)); }
	knuckle.normalize();
	V lateral = crossv(dir, knuckle).normalize();
	V trueKnuckle = crossv(lateral, dir).normalize();
	if (pronationAngle != 0) { const Quat q = axisAngle(dir, pronationAngle); lateral.applyQuaternion(q); trueKnuckle.applyQuaternion(q); }
	return quatFromBasis(lateral, dir, trueKnuckle);
}

JointPose solveArticulatedFoot(const Vec3& ankle, const Vec3& knee, const Quat& shinQuat, const Vec3& groundPos, const Quat& groundQuat, bool isKicking, const std::string& strikeType, double kickExt, const Vec3& F, const Vec3& U) {
	if (!isKicking || kickExt <= 0.001) return {groundPos, groundQuat};
	V shinVec = V(ankle).sub(knee);
	const double sLen = shinVec.length();
	const V shinDir = sLen > 1e-4 ? V(shinVec.multiplyScalar(1 / sLen)) : V(F);
	V footPos = V(ankle);
	Quat footQuat;
	if (strikeType == "TEEP") { footPos.addScaledVector(F, 0.12).addScaledVector(U, -0.04); footQuat = shinQuat * axisAngle({0, 0, 1}, -kPi / 2.2); }
	else { footPos.addScaledVector(shinDir, 0.14); footQuat = shinQuat * axisAngle({0, 0, 1}, 0.12); }
	return {footPos, footQuat};
}

namespace {
void applyHeadKickUpperPose(BodyPose& p, int j, double w, const Vec3& dir, const Vec3& goalIn, const HighKickSequence& seq, double rawWeight) {
	const V up(0, 1, 0), lateral(-dir.z, 0, dir.x);
	const double sign = j == 0 ? -1 : 1;
	const V gaze = V(goalIn).sub(p["head"].p);
	if (gaze.lengthSq() > 1e-6) {
		const double yaw = js::atan2(-gaze.z, gaze.x), pitch = clampd(js::atan2(gaze.y, jsHypot({gaze.x, gaze.z})), -.30, .30);
		const Quat look = eulerYXZ(0, yaw, pitch);
		const double gazeWeight = std::max(rawWeight, seq.load);
		slerpIn(p["head"].q, look, gazeWeight); slerpIn(p["neck"].q, look, .55 * gazeWeight);
	}
	const V kickingHip = V(p["pelvis"].p).add(V(0, -.06, sign * .15).applyQuaternion(p["pelvis"].q));
	const V torsoFront = V(1, 0, 0).applyQuaternion(p["chest"].q);
	for (int k = 0; k < 2; k++) {
		const std::string side = k == 0 ? "left" : "right";
		const JointPose upper = p[side + "UpperArm"], glove = p[side + "Glove"];
		const double armActivity = std::max({w, seq.cross, seq.sweep, seq.load});
		V shoulder = V(upper.p).add(V(0, .175, 0).applyQuaternion(upper.q));
		if (k == j) shoulder.addScaledVector(dir, .035 * seq.load).addScaledVector(up, .025 * seq.load);
		const V outward = V(0, 0, k == 0 ? -1 : 1).applyQuaternion(p["chest"].q);
		const V goal = k == j ? kickingHip.clone().addScaledVector(up, -HEAD_KICK_APEX.armHipDrop).addScaledVector(lateral, sign * HEAD_KICK_APEX.armHipOut).addScaledVector(dir, -HEAD_KICK_APEX.armHipBack)
			: V(p["head"].p).addScaledVector(dir, .20).addScaledVector(up, -.14).addScaledVector(lateral, -sign * .20);
		V wristRest = V(p[side + "Forearm"].p).add(V(0, -.155, 0).applyQuaternion(p[side + "Forearm"].q));
		const V neutralOffset = V(glove.p).sub(wristRest);
		V end;
		if (k == j) {
			const V cross = V(p["head"].p).addScaledVector(dir, .155).addScaledVector(up, -.105).addScaledVector(lateral, -sign * .125);
			const V arc = V(p["head"].p).addScaledVector(dir, .23).addScaledVector(lateral, sign * .38).addScaledVector(up, -.30);
			end = wristRest.lerp(cross, seq.cross).lerp(goal, w * seq.arm).lerp(arc, seq.sweep * .73);
		} else end = wristRest.lerp(goal, std::max(w, seq.load * .75));
		V reach = end.clone().sub(shoulder);
		if (reach.length() > .65) end.copy(shoulder).add(reach.setLength(.65));
		if (reach.length() < .145) end.copy(shoulder).add(reach.lengthSq() > 1e-8 ? reach.setLength(.145) : up.clone().multiplyScalar(-.145));
		V neutralElbow = V(upper.p).add(V(0, -.175, 0).applyQuaternion(upper.q)).sub(shoulder).normalize();
		V bend = k == j ? V(lateral).multiplyScalar(sign).addScaledVector(dir, -.25) : outward.clone().addScaledVector(up, -.65);
		const Vec3 elbow = solve2BoneIK(shoulder, end, .35, .31, neutralElbow.lerp(bend.normalize(), smoothstep(armActivity, 0, .65)));
		setLimb(p, side + "UpperArm", shoulder, elbow, torsoFront, up);
		setLimb(p, side + "Forearm", elbow, end, torsoFront, up);
		const double active = smoothstep(armActivity, 0, .4);
		p[side + "Glove"] = {end.clone().addScaledVector(neutralOffset, 1 - active), glove.q.slerp(safeGloveQuat(elbow, end, k == j ? torsoFront : V(dir)), active)};
	}
}
}

void applyLegStrikePose(BodyPose& p, const std::string& strike, int j, double w, double phase, const Vec3& dir, const Vec3& forward, const std::function<Vec3()>& target, std::optional<double> turnWeightIn) {
	const double turnWeight = turnWeightIn ? *turnWeightIn : w;
	if (w <= 1e-6) return;
	const std::string s = j == 0 ? "left" : "right";
	const V up(0, 1, 0);
	const bool high = has(strike, "HighKick");
	std::optional<HighKickSequence> seq; if (high) seq = highKickSequence(phase);
	const double rawWeight = w;
	std::optional<V> originalAnkle; if (high) originalAnkle = shinEnd(p[s + "Shin"], -.20);
	if (seq) w *= seq->leg;
	const double sgn = j == 0 ? -1 : 1;
	if (hasI(strike, "knee")) {
		const double drive = .17 * w;
		for (const char* n : TORSO_ARMS) p[n].p = V(p[n].p).addScaledVector(dir, drive);
		const std::string support = j == 0 ? "right" : "left";
		const V supportHip = V(p["pelvis"].p).add(V(0, -.06, j == 0 ? .15 : -.15).applyQuaternion(p["pelvis"].q));
		const V supportAnkle = shinEnd(p[support + "Shin"], -.20);
		const Vec3 sk = solve2BoneIK(supportHip, supportAnkle, .42, .40, forward);
		setLimb(p, support + "Thigh", supportHip, sk, forward, up); setLimb(p, support + "Shin", sk, supportAnkle, forward, up);
	}
	const bool round = has(strike, "BodyKick") || high;
	const double lift = high ? 1 : .55;
	if (round) {
		const std::string support = j == 0 ? "right" : "left";
		V supportAnkle = shinEnd(p[support + "Shin"], -.20);
		const V stepOffset = seq ? V(dir).multiplyScalar(.105 * seq->step).addScaledVector(V(-dir.z, 0, dir.x), (j == 0 ? 1 : -1) * .025 * seq->step).addScaledVector(up, seq->stepLift) : V();
		supportAnkle.add(stepOffset);
		supportAnkle.y += .125 * w * lift;
		const V sideAxis = V(0, 0, j == 0 ? -1 : 1).applyQuaternion(p["pelvis"].q).setY(0).normalize();
		const V rollAxis = crossv(sideAxis, up).normalize();
		const V pivot = V(p["pelvis"].p);
		const Quat roll = axisAngle(rollAxis, .96 * w * lift);
		const Quat yaw = axisAngle(up, (j == 0 ? -1 : 1) * (high ? HEAD_KICK_APEX.pelvisYaw * std::min(turnWeight, rawWeight * seq->hips) - .23 * seq->load : 1.36 * w));
		const Quat twist = yaw * roll;
		JointPose& pelvis = p["pelvis"];
		premul(pelvis.q, twist);
		pelvis.p = V(pelvis.p).addScaledVector(dir, .14 * w).addScaledVector(up, .175 * w * lift);
		if (seq) pelvis.p = V(pelvis.p).addScaledVector(dir, .065 * seq->step * (1 - w)).addScaledVector(up, -.035 * seq->load);
		{
			const V sh = V(pelvis.p).add(V(0, -.06, j == 0 ? .15 : -.15).applyQuaternion(pelvis.q));
			V reach = sh.clone().sub(supportAnkle);
			if (reach.length() > .817) pelvis.p = V(pelvis.p).add(supportAnkle.clone().add(reach.setLength(.817)).sub(sh));
		}
		const V supportOffset = V(0, -.06, j == 0 ? .15 : -.15).applyQuaternion(pelvis.q), kickOffset = V(0, -.06, j == 0 ? -.15 : .15).applyQuaternion(pelvis.q);
		V headGoal = V(target()); headGoal.setY(target().y - HEAD_KICK_APEX.jawDrop);
		const V baseHip = V(pelvis.p);
		V best = baseHip.clone();
		double cost = std::max(0.0, baseHip.clone().add(kickOffset).distanceTo(headGoal) - .80);
		if (cost > .005 && w > .20) {
			for (double dx : {0.0, .045, .09, .135, .18}) for (double dy : {0.0, .045, .09, .135}) {
				V candidate = baseHip.clone().addScaledVector(dir, dx * w).addScaledVector(up, dy * w);
				const V sh = candidate.clone().add(supportOffset);
				V reach = sh.clone().sub(supportAnkle);
				if (reach.length() > .817) candidate.add(supportAnkle.clone().add(reach.setLength(.817)).sub(sh));
				const double error = std::max(0.0, candidate.clone().add(kickOffset).distanceTo(headGoal) - .80) + candidate.distanceTo(baseHip) * .035;
				if (error < cost && candidate.distanceTo(baseHip) < .23) { cost = error; best = candidate; }
			}
			pelvis.p = best;
		}
		if (seq && w < .05 && originalAnkle)
			for (int pass = 0; pass < 4; pass++)
				for (int which = 0; which < 2; which++) {
					const V& offset = which == 0 ? supportOffset : kickOffset;
					const V& ank = which == 0 ? supportAnkle : *originalAnkle;
					const V h = V(pelvis.p).add(offset);
					V r = h.clone().sub(ank);
					if (r.length() > .815) pelvis.p = V(pelvis.p).add(ank.clone().add(r.setLength(.815)).sub(h));
				}
		const V actualHip = V(pelvis.p).add(supportOffset);
		const Vec3 sk = solve2BoneIK(actualHip, supportAnkle, .42, .40, forward);
		setLimb(p, support + "Thigh", actualHip, sk, forward, up); setLimb(p, support + "Shin", sk, supportAnkle, forward, up);
		JointPose& supportFoot = p[support + "Foot"];
		const V toeDir = V(forward).applyQuaternion(yaw).setY(0).normalize();
		const V heelAxis = crossv(up, toeDir).normalize();
		supportFoot.p = V(supportFoot.p).add(stepOffset).addScaledVector(up, .06 * w);
		premul(supportFoot.q, yaw); premul(supportFoot.q, axisAngle(heelAxis, .60 * w));
		const Quat chestYaw = high ? axisAngle(up, (j == 0 ? -1 : 1) * (HEAD_KICK_APEX.chestYaw * std::min(turnWeight, rawWeight * seq->chest) - .48 * seq->load)) : yaw;
		const Quat counter = axisAngle(crossv(up, dir).normalize(), -(high ? .56 : .66) * w * lift + (seq ? seq->load : 0) * .105) * chestYaw;
		for (const char* n : UPPER_CHAIN) { p[n].p = V(p[n].p).sub(pivot).applyQuaternion(counter).add(pelvis.p); premul(p[n].q, counter); }
		if (high) {
			JointPose& a = p["abdomen"];
			V rest = V(a.p).sub(pelvis.p);
			const V old = V(a.p);
			const Quat q = pelvis.q.slerp(p["chest"].q, .57);
			const V upOld = V(0, 1, 0).applyQuaternion(a.q), upNew = V(0, 1, 0).applyQuaternion(q);
			rest.applyQuaternion(Quat::fromUnitVectors(upOld, upNew));
			a.p = V(pelvis.p).add(rest); a.q = q;
			const V fix = V(a.p).sub(old);
			for (int n = 1; n < 10; n++) p[UPPER_CHAIN[n]].p = V(p[UPPER_CHAIN[n]].p).add(fix);
			applyHeadKickUpperPose(p, j, w, dir, headGoal, *seq, rawWeight);
		}
	}
	if (!round && !(hasI(strike, "LowKick") || hasI(strike, "knee"))) {
		const double drive = (j == 0 ? .13 : .24) * w;
		for (const char* n : TORSO_ARMS) p[n].p = V(p[n].p).addScaledVector(dir, drive);
		const std::string support = j == 0 ? "right" : "left";
		const V sh = V(p["pelvis"].p).add(V(0, -.06, j == 0 ? .15 : -.15).applyQuaternion(p["pelvis"].q));
		const V ank = shinEnd(p[support + "Shin"], -.20);
		V offset = sh.clone().sub(ank);
		if (offset.length() > .817) { const V fix = ank.clone().add(offset.setLength(.817)).sub(sh); for (const char* n : TORSO_ARMS) p[n].p = V(p[n].p).add(fix); }
		const V h = V(p["pelvis"].p).add(V(0, -.06, j == 0 ? .15 : -.15).applyQuaternion(p["pelvis"].q));
		const Vec3 k = solve2BoneIK(h, ank, .42, .40, forward);
		setLimb(p, support + "Thigh", h, k, forward, up); setLimb(p, support + "Shin", k, ank, forward, up);
	}
	const V hip = V(p["pelvis"].p).add(V(0, -.06, j == 0 ? -.15 : .15).applyQuaternion(p["pelvis"].q));
	const V old = shinEnd(p[s + "Shin"], .20);
	Vec3 knee, ankle;
	const bool kick = hasI(strike, "kick");
	if (kick) {
		V rest = shinEnd(p[s + "Shin"], -.20);
		V goal = V(target()).addScaledVector(dir, -.025);
		const V lateral(-dir.z, 0, dir.x);
		if (high) goal.y -= HEAD_KICK_APEX.jawDrop;
		if (round) { goal.addScaledVector(lateral, (j == 0 ? -1 : 1) * (.5 - phase) * .45); goal.y += .045; }
		if (high) {
			const V v = goal.clone().sub(hip);
			V horizontal = v.clone().setY(0);
			if (horizontal.lengthSq() < 1e-8) horizontal.copy(dir);
			horizontal.normalize();
			const double headHeight = js::asin(clampd(v.y / HEAD_KICK_APEX.legReach, -1, 1));
			const double elevation = clampd(std::max(js::atan2(v.y, jsHypot({v.x, v.z})), headHeight), degToRad(HEAD_KICK_APEX.minElevation), degToRad(75));
			const V aim = horizontal.multiplyScalar(js::cos(elevation)).addScaledVector(up, js::sin(elevation));
			V from = rest.clone().sub(hip);
			const double restReach = clampd(from.length(), .08, .815);
			from.normalize();
			const double rise = smoothstep(w, .12, .88), extend = smoothstep(w, .36, .92);
			const Quat q = Quat().slerp(Quat::fromUnitVectors(from, aim), rise);
			const double reach = threeLerp(threeLerp(restReach, .49, smoothstep(w, 0, .46)), HEAD_KICK_APEX.legReach, extend);
			ankle = hip.clone().addScaledVector(from.applyQuaternion(q), reach);
			const V bend = V(forward).lerp(up, smoothstep(w, .06, .36)).lerp(V(lateral).multiplyScalar(j == 0 ? -1 : 1).addScaledVector(up, .15), extend);
			knee = highKickKnee(hip, ankle, bend);
		} else {
			V v = goal.sub(hip); v.setLength(std::min(.80, v.length()));
			V an = rest.lerp(hip.clone().add(v), w);
			V off = an.clone().sub(hip);
			if (off.length() > .815) an.copy(hip).add(off.setLength(.815));
			ankle = an;
			knee = solve2BoneIK(hip, ankle, .42, .40, V(0, 1, 0).addScaledVector(dir, .2));
		}
	} else {
		const KneePath kp = kneeTrajectory(hip, old, target(), dir, w);
		knee = kp.knee; ankle = kp.ankle;
	}
	setLimb(p, s + "Thigh", hip, knee, forward, up);
	setLimb(p, s + "Shin", knee, ankle, forward, up);
	JointPose foot{V(ankle).addScaledVector(dir, kick ? .08 * w : 0).add(V(0, -.035, 0)), p[s + "Foot"].q};
	if (high) {
		V neutralFoot = V(p[s + "Foot"].p).add(V(ankle).sub(*originalAnkle));
		foot.p = neutralFoot.lerp(foot.p, smoothstep(w, 0, .25));
		JointPose articulated = solveArticulatedFoot(ankle, knee, p[s + "Shin"].q, foot.p, foot.q, true, "ROUNDHOUSE", w, dir, up);
		articulated.q = p[s + "Shin"].q * axisAngle({0, 0, 1}, -1.18);
		const double footWeight = smoothstep(w, .25, .88);
		foot.p = V(foot.p).lerp(articulated.p, footWeight); foot.q = foot.q.slerp(articulated.q, footWeight);
	}
	p[s + "Foot"] = foot;
	(void)sgn;
}

Vec3 nearestLegTarget(const Vec3& a, const Vec3& b, const Vec3& attacker) { return a.distanceToSquared(attacker) < b.distanceToSquared(attacker) ? a : b; }

void alignLeadStance(BodyPose& p, double stanceTransition) {
	const double polarity = 1 - 2 * clampd(stanceTransition, 0, 1);
	const V up(0, 1, 0);
	const Quat pelvisTurn = axisAngle(up, -.64 * polarity), thoraxTurn = axisAngle(up, -.16 * polarity);
	const V pivot = V(p["pelvis"].p);
	const Quat gaze = p["head"].q, neck = p["neck"].q;
	premul(p["pelvis"].q, pelvisTurn);
	for (const char* n : UPPER_CHAIN) { p[n].p = V(p[n].p).sub(pivot).applyQuaternion(pelvisTurn).add(pivot); premul(p[n].q, pelvisTurn); }
	const V center = V(p["abdomen"].p);
	for (int n = 1; n < 10; n++) { p[UPPER_CHAIN[n]].p = V(p[UPPER_CHAIN[n]].p).sub(center).applyQuaternion(thoraxTurn).add(center); premul(p[UPPER_CHAIN[n]].q, thoraxTurn); }
	p["head"].q = gaze; slerpIn(p["neck"].q, neck, .65);
}

void applyHandStrikeTorsoPose(BodyPose& p, const std::string& strike, int j, double w, const Vec3& dir, bool tied) {
	const V up(0, 1, 0), axis = crossv(up, dir).normalize();
	const double sign = j == 0 ? -1 : 1;
	const bool active = !strike.empty() && w > 1e-6;
	const bool hook = !strike.empty() && (ends(strike, "Hook") || ends(strike, "Extended") || has(strike, "Overhand") || has(strike, "Elbow"));
	const bool body = !strike.empty() && (has(strike, "BodyPunch") || has(strike, "BodyHook"));
	if (!active && !tied) return;
	const double yaw = active ? (hook ? .78 : .60) * w * sign : 0, pitch = (tied ? .065 : 0) + (active ? (hook ? .14 : .075) * w : 0);
	const V pivot = V(p["pelvis"].p);
	const V drive = V(dir).multiplyScalar(active ? (tied ? .0 : .12) * w : 0).addScaledVector(up, body ? -.07 * w : 0);
	const Quat pelvisYaw = axisAngle(up, yaw * .24);
	const char* sides[2] = {"left", "right"};
	const V ankles[2] = {shinEnd(p["leftShin"], -.20), shinEnd(p["rightShin"], -.20)};
	if (!tied && active) {
		premul(p["pelvis"].q, pelvisYaw); p["pelvis"].p = V(p["pelvis"].p).add(drive);
		for (int pass = 0; pass < 5; pass++) for (int k = 0; k < 2; k++) {
			const V hip = V(p["pelvis"].p).add(V(0, -.06, k == 0 ? -.15 : .15).applyQuaternion(p["pelvis"].q));
			V reach = hip.clone().sub(ankles[k]);
			if (reach.length() > .815) p["pelvis"].p = V(p["pelvis"].p).add(ankles[k].clone().add(reach.setLength(.815)).sub(hip));
		}
		for (int k = 0; k < 2; k++) {
			const V hip = V(p["pelvis"].p).add(V(0, -.06, k == 0 ? -.15 : .15).applyQuaternion(p["pelvis"].q));
			const Vec3 knee = solve2BoneIK(hip, ankles[k], .42, .40, dir);
			setLimb(p, std::string(sides[k]) + "Thigh", hip, knee, dir, up); setLimb(p, std::string(sides[k]) + "Shin", knee, ankles[k], dir, up);
		}
	}
	const Quat gaze = p["head"].q;
	const Quat turn = axisAngle(up, yaw * .60) * axisAngle(axis, pitch);
	for (const char* n : UPPER_CHAIN) { p[n].p = V(p[n].p).sub(pivot).applyQuaternion(turn).add(p["pelvis"].p); premul(p[n].q, turn); }
	const Quat thorax = axisAngle(up, yaw * .40);
	const V center = V(p["abdomen"].p);
	for (int n = 1; n < 10; n++) { p[UPPER_CHAIN[n]].p = V(p[UPPER_CHAIN[n]].p).sub(center).applyQuaternion(thorax).add(center); premul(p[UPPER_CHAIN[n]].q, thorax); }
	slerpIn(p["head"].q, gaze, .92); slerpIn(p["neck"].q, gaze, .44);
	if (active && !tied) {
		const std::string side = j == 0 ? "left" : "right";
		const V shift = V(dir).multiplyScalar(.065 * w).addScaledVector(up, .018 * w);
		for (const char* n : {"UpperArm", "Forearm", "Glove"}) p[side + n].p = V(p[side + n].p).add(shift);
	}
}

ArmPath armStrikeTrajectory(const std::string& strike, int j, double w, double progress, const Vec3& dir, const Vec3& shoulder, Vec3 endIn, Vec3 elbowIn, const Vec3& target) {
	const V up(0, 1, 0);
	V end(endIn), elbow(elbowIn);
	if (has(strike, "Elbow")) {
		const V lateral(-dir.z, 0, dir.x);
		const double sign = j == 0 ? -1 : 1;
		V reach = V(target).sub(shoulder);
		const V apex = V(shoulder).add(reach.setLength(std::min(.35, reach.length())));
		const double phase = clampd(progress, 0, 1), arc = (.5 - phase) * .52;
		V sweep = apex.clone().addScaledVector(lateral, sign * arc); sweep.y = apex.y;
		const V direction = sweep.sub(shoulder).normalize();
		elbow.lerp(V(shoulder).addScaledVector(direction, .35), w);
		elbow.sub(shoulder).setLength(.35).add(shoulder);
		// ELB-HOOK-002: the forearm folds across the chest at about 45 degrees, so the arm lands bent with the point of the elbow leading.
		const V folded = V(shoulder).sub(elbow).normalize().multiplyScalar(.6).addScaledVector(lateral, -sign * .8).add(V(0, .05, 0)).normalize();
		end.copy(elbow).addScaledVector(folded, .31);
		V reachToWrist = end.clone().sub(shoulder);
		if (reachToWrist.length() < .145) {
			end.copy(shoulder).add(reachToWrist.lengthSq() > 1e-8 ? reachToWrist.setLength(.145) : up.clone().multiplyScalar(-.145));
			elbow = solve2BoneIK(shoulder, end, .35, .31, elbow.clone().sub(shoulder));
		}
	} else if (ends(strike, "Hook")) {
		const double phase = clampd(progress, 0, 1), sign = j == 0 ? -1 : 1;
		const V side(-dir.z, 0, dir.x);
		const double theta = threeLerp(1.32, -.74, smoothstep(phase, .12, .78));
		const V arc = V(dir).multiplyScalar(js::cos(theta)).addScaledVector(side, sign * js::sin(theta));
		V goal = V(shoulder).addScaledVector(arc, .49); goal.y = target.y;
		const V wanted = V(target).addScaledVector(dir, -.06).addScaledVector(side, sign * (.5 - phase) * .65);
		goal.lerp(wanted, .40); end.lerp(goal, w);
		V reach = end.clone().sub(shoulder);
		if (reach.length() > .535) end.copy(shoulder).add(reach.setLength(.535));
		elbow = solve2BoneIK(shoulder, end, .35, .31, side.clone().multiplyScalar(sign).addScaledVector(up, .30));
	} else {
		V goal = V(target).addScaledVector(dir, -.06);
		if (has(strike, "Uppercut")) goal.y -= .28 * (1 - w);
		if (strike == "rearOverhand") goal.y += .35 * js::sin(kPi * std::min(1.0, progress * 1.6));
		if (ends(strike, "Extended")) { const V side(-dir.z, 0, dir.x); const double sign = j == 0 ? -1 : 1; goal.addScaledVector(side, sign * (.5 - progress) * .85); }
		end.lerp(goal, w);
		V v = end.clone().sub(shoulder);
		if (v.length() > .65) end.copy(shoulder).add(v.setLength(.65));
		elbow = solve2BoneIK(shoulder, end, .35, .31, ends(strike, "Extended") ? V(-dir.z, 0, dir.x).multiplyScalar(j == 0 ? -1 : 1).add(V(0, -.15, 0)) : V(0, -1, j == 0 ? -.3 : .3));
	}
	return {end, elbow};
}

std::string handStrikeTarget(const std::string& s) {
	if ((has(s, "BodyPunch") || has(s, "BodyHook"))) return "abdomen";
	if (has(s, "Elbow") || (has(s, "Uppercut") || has(s, "Hook") || has(s, "Extended") || has(s, "Leap") || has(s, "Overhand")) || s == "jab" || s == "cross") return "head";
	return "chest";
}

void applyLegCheckPose(BodyPose& p, int j, const Vec3& d, const Vec3& forward) {
	const std::string s = j == 0 ? "left" : "right";
	const V up(0, 1, 0);
	const V hip = V(p["pelvis"].p).add(V(0, -.06, j == 0 ? -.15 : .15).applyQuaternion(p["pelvis"].q));
	const V lateral(-d.z, 0, d.x);
	V knee = hip.clone().addScaledVector(d, .30).addScaledVector(lateral, j == 0 ? -.10 : .10).addScaledVector(up, .21);
	V ankle = knee.clone().addScaledVector(up, -.36).addScaledVector(d, -.12);
	knee.sub(hip).setLength(.42).add(hip); ankle.sub(knee).setLength(.40).add(knee);
	setLimb(p, s + "Thigh", hip, knee, forward, up); setLimb(p, s + "Shin", knee, ankle, forward, up);
	p[s + "Foot"].p = ankle;
}

double leanIntoReach(BodyPose& p, const Vec3& dir, const Vec3 goals[2], double comfortable, double maxAngle) {
	auto sh = [&](const char* s) { const JointPose& u = p[std::string(s) + "UpperArm"]; return V(u.p).add(V(0, .175, 0).applyQuaternion(u.q)); };
	const double need = (sh("left").distanceTo(goals[0]) + sh("right").distanceTo(goals[1])) / 2 - comfortable;
	if (!(need > 0)) return 0;
	const double angle = std::min(maxAngle, js::asin(std::min(1.0, need / .55)));
	const V axis = crossv(V(0, 1, 0), V(dir).setY(0).normalize()).normalize();
	if (axis.lengthSq() < .5) return 0;
	const V pivot = V(p["pelvis"].p);
	auto turn = [&](const char* n, double a) { const Quat q = axisAngle(axis, a); p[n].p = V(p[n].p).sub(pivot).applyQuaternion(q).add(pivot); premul(p[n].q, q); };
	turn("abdomen", angle * .5);
	for (int n = 1; n < 10; n++) turn(UPPER_CHAIN[n], angle);
	return angle;
}

} // namespace tttc
