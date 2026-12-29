#include "TTTCDrive.h"
#include <array>
#include <limits>

namespace tttc {

namespace {
constexpr double D = kPi / 180;
constexpr double HALF_UPPER_ARM = .175, HALF_FOREARM = .155, HALF_THIGH = .21, HALF_SHIN = .20, BALL_REACH = .15;
const Vec3 COMBAT_SOCKET{.01, .06, .21};
const Vec3 UP{0, 1, 0};

struct Shape { double finger[4], thumb[4], spread; };
const Shape& shapeOf(HandShape h) {
	static const Shape S[6] = {
		{{6, 85, 100, 65}, {30, 30, 50, 40}, 0},  // fist
		{{4, 70, 88, 52}, {22, 24, 38, 28}, 0},   // guard
		{{2, 28, 38, 22}, {8, 12, 14, 10}, 2},    // relaxed
		{{0, 4, 4, 2}, {0, 8, 2, 0}, 4},          // open
		{{4, 48, 62, 38}, {26, 36, 22, 16}, 1},   // grip
		{{0, -8, 0, 0}, {-10, 40, 0, 0}, 14},     // spread
	};
	return S[int(h)];
}
const char* FINGERS[4] = {"Index", "Middle", "Ring", "Little"};
const double SPREAD_SIGN[4] = {-1, 0, .6, 1.2};

Vec3 endOf(const JointPose& f, double half) { return f.p + Vec3(0, half, 0).applyQuaternion(f.q); }
JointPose seg(const BodyPose& pose, const std::string& name) { auto it = pose.find(name); return it == pose.end() ? JointPose{} : it->second; }
std::string sideName(bool left) { return left ? "left" : "right"; }

struct ToeTip { int joint, base; double restHeight, length; };
struct Binding { Vec3 hipsFromPelvis; Vec3 shoulderRest[2]; Quat gloveRest[2]; std::vector<ToeTip> toeTips; };

int J(const HumanoidRig& rig, const std::string& n) { return rig.get(n); }

Binding bindingOf(const HumanoidRig& rig) {
	Binding b;
	auto pos = [&](const std::string& n) { return rig.joints()[J(rig, n)].restPos; };
	const Vec3 center = pos("leftUpperLeg").lerp(pos("rightUpperLeg"), .5) + Vec3(0, .06, 0);
	b.shoulderRest[0] = pos("leftUpperArm") - pos("upperChest");
	b.shoulderRest[1] = pos("rightUpperArm") - pos("upperChest");
	for (int k = 0; k < 2; k++) { const HandFrame& f = rig.handFrame(k == 0); b.gloveRest[k] = quatFromBasis(f.x, f.y, f.z); }
	const char* toes[5] = {"BigToe", "Toe2", "Toe3", "Toe4", "Toe5"};
	for (int k = 0; k < 2; k++) for (const char* t : toes) {
		const std::string stem = sideName(k == 0) + t;
		const int base = J(rig, stem + "Proximal"), distal = rig.has(stem + "Distal") ? J(rig, stem + "Distal") : base;
		b.toeTips.push_back({distal, base, rig.data().nativeRestPos[distal].y, std::max(.016, rig.joints()[distal].restOffset.length() * 1.6)});
	}
	b.hipsFromPelvis = rig.joints()[0].restPos - center;
	return b;
}

struct TwoBone { Vec3 mid, u, p; double reach; };
TwoBone twoBone(const Vec3& root, const Vec3& target, double l1, double l2, const Vec3& pole) {
	Vec3 toTarget = target - root;
	const double dist = clampd(toTarget.length(), std::abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
	const Vec3 u = toTarget.lengthSq() > 1e-10 ? toTarget.normalized() : Vec3(0, -1, 0);
	const double cs = clampd((l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist), -1, 1);
	Vec3 p = pole + u * (-pole.dot(u));
	if (p.lengthSq() < 1e-8) { p = Vec3(1, 0, 0) + u * (-u.x); if (p.lengthSq() < 1e-8) p = Vec3(0, 0, 1); }
	p = p.normalized();
	return {root + u * (l1 * cs) + p * (l1 * std::sqrt(1 - cs * cs)), u, p, dist};
}

double twistOf(const Quat& q, const Vec3& axis) { return swingTwist(q, axis).twistAngle; }

double solveLimb(HumanoidRig& rig, int upper, int twistBone, int lower, int /*lowerTwist*/, int endJoint, const Vec3& target, const Vec3& poleHint, bool clampJoints = true) {
	const int parent = rig.joints()[upper].parent;
	const Quat pw = rig.world[parent];
	const Vec3 shoulder = rig.position[upper];
	const double l1 = rig.restVector(upper, lower).length(), l2 = rig.restVector(lower, endJoint).length();
	const Vec3 restUpper = rig.restVector(upper, lower).applyQuaternion(pw), restHinge = rig.frame(lower).flex.applyQuaternion(pw);
	Vec3 pole = poleHint - shoulder;
	const Vec3 axis = (target - shoulder).normalized(), side = pole + axis * (-pole.dot(axis));
	if (side.length() < .02 * l1) { Vec3 k = restHinge + axis * (-restHinge.dot(axis)); if (k.lengthSq() > 1e-6) pole = axis.cross(k.normalized()); }
	const TwoBone tb = twoBone(shoulder, target, l1, l2, pole);
	const Vec3 hinge = tb.p.cross(tb.u).normalized();
	rig.setWorld(upper, alignFrames(restUpper, restHinge, tb.mid - shoulder, hinge) * pw, clampJoints);
	const Vec3 upTwist = rig.frame(upper).twist;
	const double tw = twistOf(rig.local[upper], upTwist);
	rig.local[upper] = rig.local[upper] * Quat::fromAxisAngle(upTwist, -tw * .5);
	if (clampJoints) rig.clamp(upper);
	rig.forward(upper);
	rig.setWorld(twistBone, rig.world[upper] * Quat::fromAxisAngle(rig.frame(twistBone).twist, tw * .5), clampJoints);
	rig.forward(twistBone);
	const Quat tw2 = rig.world[twistBone];
	const Vec3 elbow = rig.position[lower];
	const Vec3 restLower = rig.restVector(lower, endJoint).applyQuaternion(tw2), restHinge2 = rig.frame(lower).flex.applyQuaternion(tw2);
	rig.setWorld(lower, alignFrames(restLower, restHinge2, target - elbow, hinge) * tw2, clampJoints);
	rig.forward(lower);
	return rig.position[endJoint].distanceTo(target);
}

void applyLife(HumanoidRig& rig, const BodyPose& pose, double t, double weight) {
	const Quat cq = seg(pose, "chest").q;
	Vec3 right = Vec3(0, 0, 1).applyQuaternion(cq), fwd = Vec3(1, 0, 0).applyQuaternion(cq);
	fwd.y = 0; if (fwd.lengthSq() < 1e-6) return; fwd = fwd.normalized(); right = fwd.cross(UP).normalized();
	auto turn = [&](const char* n, const Vec3& axis, double deg) { const int i = J(rig, n); rig.setWorld(i, Quat::fromAxisAngle(axis, deg * D * weight) * rig.world[i], false); };
	const double breath = js::sin(2 * kPi * t / LIFE.breathPeriod), sway = js::sin(2 * kPi * .23 * t) * .7 + js::sin(2 * kPi * .37 * t + 1.3) * .3;
	const double yaw = js::sin(2 * kPi * .29 * t + .4) * .7 + js::sin(2 * kPi * .61 * t) * .3, pitch = js::sin(2 * kPi * .43 * t + 2.1);
	const char* chain[9] = {"spine", "spine1", "chest", "chest1", "upperChest", "neck", "neck1", "neck2", "head"};
	const double shares[3] = {.35, .35, .3};
	for (int n = 0; n < 3; n++) for (int k = n; k < 9; k++) turn(chain[k], right, -LIFE.hinge * shares[n]);
	for (int k = 3; k < 9; k++) turn(chain[k], right, LIFE.breath * breath * .5);
	for (int k = 1; k < 9; k++) turn(chain[k], fwd, LIFE.sway * sway * .25);
	turn("neck2", right, LIFE.hinge * .5); turn("head", right, LIFE.hinge * .5 + LIFE.headPitch * pitch); turn("head", UP, LIFE.headYaw * yaw);
	rig.forward();
}

void footClear(HumanoidRig& rig, bool left, double floorY, const Binding& b) {
	const int foot = J(rig, sideName(left) + "Foot");
	const std::vector<ToeTip> tips(b.toeTips.begin() + (left ? 0 : 5), b.toeTips.begin() + (left ? 5 : 10));
	const Vec3 fr = rig.data().nativeRestPos[foot];
	std::vector<Vec3> sole{Vec3(fr.x - .035, .004, fr.z) - fr};
	for (const ToeTip& t : tips) { Vec3 v = rig.data().nativeRestPos[t.base]; v.y = .004; sole.push_back(v - fr); }
	auto low = [&]() {
		rig.forward(foot);
		double y = std::numeric_limits<double>::infinity();
		for (const Vec3& v : sole) y = std::min(y, rig.position[foot].y + v.applyQuaternion(rig.world[foot]).y);
		for (const ToeTip& t : tips) { const Vec3 dd = (rig.position[t.joint] - rig.position[rig.joints()[t.joint].parent]).normalized(); y = std::min(y, rig.position[t.joint].y + dd.y * t.length); }
		return y;
	};
	const double floor = floorY + .008;
	if (low() >= floor) return;
	const Vec3 ankle = rig.position[foot];
	Vec3 toward;
	for (const ToeTip& t : tips) toward += rig.position[t.joint];
	toward = toward * (1.0 / double(tips.size())) - ankle;
	const Quat start = rig.world[foot];
	Quat best = start; double bestY = low();
	Vec3 lateral = toward.cross(UP);
	if (lateral.lengthSq() < .05 * toward.lengthSq()) { const Vec3 shin = ankle - rig.position[rig.joints()[foot].parent]; lateral = toward.cross(shin); if (lateral.lengthSq() < 1e-8) lateral = Vec3(1, 0, 0); }
	lateral = lateral.normalized();
	for (double sign : {1.0, -1.0}) {
		const Vec3 axis = lateral * sign;
		auto at = [&](double a) { rig.setWorld(foot, Quat::fromAxisAngle(axis, a) * start, false); return low(); };
		for (double a = .1; a <= 1.6; a += .1) {
			const double y = at(a);
			if (y >= floor) {
				double lo = a - .1, hi = a;
				for (int k = 0; k < 8; k++) { const double m = (lo + hi) / 2; if (at(m) < floor) lo = m; else hi = m; }
				const Quat q = Quat::fromAxisAngle(axis, hi) * start;
				if (bestY < floor || best.angleTo(start) > q.angleTo(start)) { best = q; bestY = floor; }
				break;
			}
			if (y > bestY) { bestY = y; best = rig.world[foot]; }
		}
	}
	rig.setWorld(foot, best, false); rig.forward(foot);
}

void toeContact(HumanoidRig& rig, double floorY, const Binding& b) {
	for (const ToeTip& t : b.toeTips) {
		const int base = t.base;
		const double limit = rig.range(base).flex[0];
		auto tipY = [&]() { rig.forward(base); const Vec3 dd = (rig.position[t.joint] - rig.position[rig.joints()[t.joint].parent]).normalized(); return rig.position[t.joint].y + dd.y * t.length; };
		const double floor = floorY + std::max(.004, t.restHeight - .012);
		rig.local[base] = Quat();
		if (tipY() >= floor) continue;
		double lo = 0, hi = limit;
		rig.setAngles(base, hi); if (tipY() < floor) continue;
		for (int k = 0; k < 8; k++) { const double mid = (lo + hi) / 2; rig.setAngles(base, mid); if (tipY() < floor) lo = mid; else hi = mid; }
		rig.setAngles(base, hi); rig.forward(base);
	}
}
} // namespace

std::optional<HandShape> handShapeFromName(const std::string& n) {
	if (n == "fist") return HandShape::Fist;
	if (n == "guard") return HandShape::Guard;
	if (n == "relaxed") return HandShape::Relaxed;
	if (n == "open") return HandShape::Open;
	if (n == "grip") return HandShape::Grip;
	if (n == "spread") return HandShape::Spread;
	return std::nullopt;
}

void shareTwist(HumanoidRig& rig, int lower, int lowerTwist, const Quat& target, double share) {
	const Quat rel = rig.world[lower].conjugate() * target;
	const double tw = twistOf(rel, rig.frame(lower).twist);
	rig.local[lower] = rig.local[lower] * Quat::fromAxisAngle(rig.frame(lower).twist, tw * share); rig.clamp(lower); rig.forward(lower);
	rig.setWorld(lowerTwist, rig.world[lower] * Quat::fromAxisAngle(rig.frame(lowerTwist).twist, tw * share)); rig.forward(lowerTwist);
}

Vec3 elbowPole(const Vec3& shoulder, const Vec3& wrist, const Vec3& elbow, const Quat& chestQ, bool left) {
	Vec3 axis = wrist - shoulder; if (axis.lengthSq() < 1e-8) return elbow; axis = axis.normalized();
	Vec3 bend = elbow - shoulder; bend = bend + axis * (-bend.dot(axis));
	Vec3 out = Vec3(0, 0, left ? -1 : 1).applyQuaternion(chestQ); out = out + axis * (-out.dot(axis));
	if (out.lengthSq() > 1e-6) { out = out.normalized(); const double o = bend.dot(out); if (o < 0) bend = bend + out * (-2 * o); }
	return shoulder.lerp(wrist, .5) + (bend.lengthSq() > 1e-8 ? bend : Vec3(0, -1, 0).applyQuaternion(chestQ) * .05);
}

Vec3 kneePole(const Vec3& hip, const Vec3& ankle, const Vec3& knee, const JointPose& foot) {
	Vec3 axis = ankle - hip; if (axis.lengthSq() < 1e-8) return knee; axis = axis.normalized();
	Vec3 block = knee - hip; block = block + axis * (-block.dot(axis));
	Vec3 toe = Vec3(1, 0, 0).applyQuaternion(foot.q); toe = toe + axis * (-toe.dot(axis));
	const double planted = 1 - smoothstep(foot.p.y, .10, .22), w = .8 * planted * smoothstep(toe.length(), .35, .7);
	const double len = std::max(block.length(), .05);
	// The web code scales the normalised block vector in place and may add it to itself.
	Vec3 dir; bool alias = false;
	if (block.lengthSq() > 1e-8) { dir = block.normalized() * (1 - w); alias = true; }
	else dir = toe.normalized() * (1 - w);
	const Vec3 add = toe.lengthSq() > 1e-8 ? toe.normalized() : alias ? dir : block;
	dir = dir + add * w;
	if (dir.lengthSq() < 1e-8) return knee;
	return hip.lerp(ankle, .5) + dir.normalized() * len;
}

void applyHandShape(HumanoidRig& rig, bool left, HandShape shape, double weight) {
	const Shape& s = shapeOf(shape);
	const double w = clampd(weight, 0, 1);
	const std::string side = sideName(left);
	auto j = [&](const std::string& n) { return J(rig, side + n); };
	auto bindOf = [&](int i) { return rig.joints()[i].bind; };
	for (int f = 0; f < 4; f++) {
		const std::string fn = FINGERS[f];
		const double spread = s.spread * SPREAD_SIGN[f] * D;
		const int meta = j(fn + "Metacarpal"), prox = j(fn + "Proximal"), mid = j(fn + "Intermediate"), dist = j(fn + "Distal");
		rig.setAnatomical(meta, s.finger[0] * D * w + bindOf(meta) * (1 - w));
		rig.setAngles(prox, (s.finger[1] * D - bindOf(prox)) * w, spread * w);
		rig.setAngles(mid, (s.finger[2] * D - bindOf(mid)) * w);
		rig.setAngles(dist, (s.finger[3] * D - bindOf(dist)) * w);
	}
	rig.setAngles(j("ThumbMetacarpal"), s.thumb[0] * D * w, s.thumb[1] * D * w);
	rig.setAngles(j("ThumbProximal"), (s.thumb[2] * D - bindOf(j("ThumbProximal"))) * w);
	rig.setAngles(j("ThumbDistal"), (s.thumb[3] * D - bindOf(j("ThumbDistal"))) * w);
}

StanceFeet stanceFeet(const BodyPose& pose, const std::optional<Vec3>& facing, double heelRaise, double weight) {
	const JointPose& L = seg(pose, "leftFoot");
	const JointPose& R = seg(pose, "rightFoot");
	StanceFeet out{{L.p, L.q, 0}, {R.p, R.q, 0}};
	Vec3 fwd;
	if (facing) fwd = *facing;
	else for (const char* k : {"pelvis", "chest"}) if (pose.count(k)) fwd += Vec3(1, 0, 0).applyQuaternion(pose.at(k).q);
	fwd.y = 0; if (fwd.lengthSq() < 1e-6) return out; fwd = fwd.normalized();
	const Vec3 right = fwd.cross(UP).normalized();
	const bool leadLeft = L.p.dot(fwd) >= R.p.dot(fwd);
	const double rearSign = leadLeft ? 1 : -1;
	for (int k = 0; k < 2; k++) {
		StanceFoot& f = k == 0 ? out.left : out.right;
		const double planted = (1 - smoothstep(f.p.y, .10, .22)) * weight; if (planted <= 0) continue;
		Vec3 toe = Vec3(1, 0, 0).applyQuaternion(f.q); toe.y = 0; if (toe.lengthSq() < 1e-6) continue; toe = toe.normalized();
		const bool lead = (k == 0) == leadLeft;
		const double yaw = (lead ? STANCE_YAW.lead : STANCE_YAW.rear) * D * rearSign;
		const double now = js::atan2(toe.dot(right), toe.dot(fwd)), delta = (yaw - now) * planted;
		f.q = Quat::fromAxisAngle(UP, -delta) * f.q;
		if (!lead && heelRaise > 0) {
			const Vec3 sideAx = Vec3(0, 0, 1).applyQuaternion(f.q);
			const double a = heelRaise * D * planted;
			auto down = [&](double sg) { return Vec3(1, 0, 0).applyQuaternion(Quat::fromAxisAngle(sideAx, sg * a) * f.q).y; };
			f.q = Quat::fromAxisAngle(sideAx, down(1) < down(-1) ? a : -a) * f.q;
			f.lift = BALL_REACH * js::sin(a);
		}
	}
	return out;
}

DriveReport driveFromSegments(HumanoidRig& rig, const BodyPose& pose, const DriveOptions& options) {
	const Binding b = bindingOf(rig);
	for (auto& q : rig.local) q = Quat();
	const JointPose& pelvis = seg(pose, "pelvis");
	const JointPose& abdomen = seg(pose, "abdomen");
	const JointPose& chest = seg(pose, "chest");
	const JointPose& neck = seg(pose, "neck");
	const JointPose& head = seg(pose, "head");
	rig.rootPosition = pelvis.p + b.hipsFromPelvis.applyQuaternion(pelvis.q);
	rig.local[0] = pelvis.q; rig.forward();
	const std::array<std::pair<const char*, Quat>, 9> spine{{
		{"spine", pelvis.q.slerp(abdomen.q, .5)}, {"spine1", abdomen.q},
		{"chest", abdomen.q.slerp(chest.q, .35)}, {"chest1", abdomen.q.slerp(chest.q, .7)}, {"upperChest", chest.q},
		{"neck", chest.q.slerp(neck.q, .5)}, {"neck1", neck.q}, {"neck2", neck.q.slerp(head.q, .5)}, {"head", head.q}}};
	for (auto& [n, q] : spine) rig.setWorld(J(rig, n), q);
	rig.forward();
	double upright = smoothstep(UP.applyQuaternion(pelvis.q).y, .75, .92) * smoothstep(pelvis.p.y, .45, .65);
	{
		const double knee = std::min(endOf(seg(pose, "leftThigh"), -HALF_THIGH).y, endOf(seg(pose, "rightThigh"), -HALF_THIGH).y);
		const Vec3 ahead = Vec3(1, 0, 0).applyQuaternion(pelvis.q).flat();
		const double agree = options.facing && ahead.lengthSq() > 1e-6 ? ahead.normalized().dot(options.facing->flat().normalized()) : 1;
		upright *= smoothstep(knee, .16, .28) * smoothstep(agree, .1, .5);
	}
	if (upright > 0 && options.life && std::isfinite(*options.life)) applyLife(rig, pose, *options.life, upright);
	if (options.lookAt) for (int k = 0; k < 2; k++) {
		const int e = J(rig, sideName(k == 0) + "Eye");
		Vec3 v = *options.lookAt - rig.position[e];
		if (v.lengthSq() > 1e-6) { const Vec3 fw = Vec3(1, 0, 0).applyQuaternion(rig.world[e]); rig.setWorld(e, Quat::fromUnitVectors(fw, v.normalized()) * rig.world[e]); }
	}
	DriveReport report;
	auto solveArm = [&](bool left, int k) {
		const std::string side = sideName(left);
		auto P = [&](const char* n) { return J(rig, side + n); };
		const JointPose& upper = seg(pose, side + "UpperArm");
		const JointPose& fore = seg(pose, side + "Forearm");
		const JointPose& glove = seg(pose, side + "Glove");
		const Vec3 socket = (endOf(upper, HALF_UPPER_ARM) - chest.p).applyQuaternion(chest.q.conjugate());
		const Vec3 sr = options.socketRest ? *options.socketRest : COMBAT_SOCKET;
		Vec3 delta = socket - Vec3(sr.x, sr.y, left ? -sr.z : sr.z);
		if (delta.length() > .08) delta = delta.withLength(.08);
		const int uc = J(rig, "upperChest"), clav = P("Shoulder"), arm = P("UpperArm");
		const Vec3 desired = (b.shoulderRest[k] + delta).applyQuaternion(rig.world[uc]) + rig.position[uc];
		const Vec3 v0 = rig.position[arm] - rig.position[clav], v1 = desired - rig.position[clav];
		rig.setWorld(clav, Quat::fromUnitVectors(v0.normalized(), v1.normalized()) * rig.world[clav]); rig.forward(clav);
		const Vec3 wrist = endOf(fore, -HALF_FOREARM);
		const Vec3 elbow = options.followBlocks ? endOf(upper, -HALF_UPPER_ARM) : elbowPole(rig.position[arm], wrist, endOf(upper, -HALF_UPPER_ARM), chest.q, left);
		report.wristError[k] = solveLimb(rig, arm, P("UpperArmTwist"), P("LowerArm"), P("LowerArmTwist"), P("Hand"), wrist, elbow);
		const Quat gloveWorld = glove.q * b.gloveRest[k].conjugate();
		shareTwist(rig, P("LowerArm"), P("LowerArmTwist"), gloveWorld, .45);
		rig.setWorld(P("Hand"), rig.world[P("LowerArmTwist")].slerp(gloveWorld, options.wristFollow ? *options.wristFollow : .6)); rig.forward(P("Hand"));
		applyHandShape(rig, left, left ? options.leftHand : options.rightHand); rig.forward(P("Hand"));
		return wrist;
	};
	Vec3 wrists[2];
	wrists[0] = solveArm(true, 0); wrists[1] = solveArm(false, 1);
	for (int pass = 0; pass < 2; pass++) {
		const int k = report.wristError[0] >= report.wristError[1] ? 0 : 1;
		if (report.wristError[k] < .01) break;
		const std::string side = sideName(k == 0);
		const Vec3 sh = rig.position[J(rig, side + "UpperArm")], pivot = rig.position[J(rig, "chest")];
		const double l = rig.restVector(J(rig, side + "UpperArm"), J(rig, side + "LowerArm")).length() + rig.restVector(J(rig, side + "LowerArm"), J(rig, side + "Hand")).length() - .004;
		const Vec3 want = wrists[k] - (wrists[k] - sh).withLength(l);
		const Vec3 a = sh - pivot, bb = want - pivot;
		if (a.lengthSq() < 1e-6 || bb.lengthSq() < 1e-6) break;
		const Quat turn = Quat::fromUnitVectors(a.normalized(), bb.normalized());
		for (const char* n : {"chest1", "upperChest"}) { const int i = J(rig, n); rig.setWorld(i, Quat().slerp(turn, .5) * rig.world[i]); rig.forward(i); }
		wrists[0] = solveArm(true, 0); wrists[1] = solveArm(false, 1);
	}
	for (size_t s = 5; s < spine.size(); s++) { const int i = J(rig, spine[s].first); rig.setWorld(i, spine[s].second); rig.forward(i); }
	std::optional<StanceFeet> stance;
	if (options.stance && upright > 0) stance = stanceFeet(pose, options.facing, options.life ? LIFE.heelRaise : 0, upright);
	for (int k = 0; k < 2; k++) {
		const bool left = k == 0;
		const std::string side = sideName(left);
		auto P = [&](const char* n) { return J(rig, side + n); };
		const JointPose& thigh = seg(pose, side + "Thigh");
		const JointPose& shin = seg(pose, side + "Shin");
		JointPose foot = seg(pose, side + "Foot");
		if (stance) { const StanceFoot& sf = left ? stance->left : stance->right; foot = {sf.p, sf.q}; }
		Vec3 ankle = endOf(shin, -HALF_SHIN);
		if (stance) ankle.y += left ? stance->left.lift : stance->right.lift;
		const double footHeight = rig.data().nativeRestPos[P("Foot")].y * (options.followBlocks ? .75 : 1.2);
		if (options.toeContact) ankle.y = std::max(ankle.y, options.floorY + footHeight);
		const Vec3 knee = options.followBlocks ? endOf(thigh, -HALF_THIGH) : kneePole(rig.position[P("UpperLeg")], ankle, endOf(thigh, -HALF_THIGH), foot);
		const bool freeLeg = options.followBlocks;
		auto solve = [&](const Vec3& pole, bool clampJoints = true) { return solveLimb(rig, P("UpperLeg"), P("UpperLegTwist"), P("LowerLeg"), P("LowerLegTwist"), P("Foot"), ankle, pole, clampJoints); };
		report.ankleError[k] = solve(knee, !freeLeg);
		// MAT-002: turn the knee about the hip-to-ankle line to a bend the hip can make.
		if (!freeLeg && report.ankleError[k] > .04) {
			const Vec3 hp = rig.position[P("UpperLeg")];
			Vec3 ax = ankle - hp;
			if (ax.lengthSq() > 1e-6) {
				ax = ax.normalized();
				const Vec3 mid = hp + ax * ((knee - hp).dot(ax));
				Vec3 arm = knee - mid; if (arm.lengthSq() < 1e-6) arm = Vec3(0, 1, 0) + ax * (-ax.y);
				double bestErr = report.ankleError[k]; Vec3 bestPole = knee;
				const double fl = options.floorY + .07;
				for (double deg : {30.0, -30.0, 60.0, -60.0, 90.0, -90.0, 120.0, -120.0, 150.0, -150.0, 180.0}) {
					const Vec3 c = mid + arm.applyQuaternion(Quat::fromAxisAngle(ax, deg * kPi / 180));
					const double e = solve(c);
					const double kp = rig.position[P("LowerLeg")].y;
					if (e < bestErr - .005 && (!options.toeContact || kp >= fl || e < .02)) { bestErr = e; bestPole = c; if (e < .01) break; }
				}
				report.ankleError[k] = solve(bestPole);
			}
		}
		// GRP-010: a knee never sinks into the mat.
		{
			// MAT-005: on the ground (followBlocks) too, a skin knee pushed under the mat mid-move turns up off it, by at most 60 degrees.
			const double fl = options.floorY + (options.followBlocks ? .05 : .07);
			const Vec3 kp = rig.position[P("LowerLeg")];
			if (options.toeContact && kp.y < fl) {
				const Vec3 hp = rig.position[P("UpperLeg")];
				Vec3 ax = ankle - hp;
				if (ax.lengthSq() > 1e-6) {
					ax = ax.normalized();
					const Vec3 mid = hp + ax * ((kp - hp).dot(ax)), arm = kp - mid;
					std::optional<Vec3> best;
					for (double deg : options.followBlocks ? std::vector<double>{15, -15, 30, -30, 45, -45, 60, -60} : std::vector<double>{20, -20, 40, -40, 60, -60, 80, -80, 100, -100}) {
						const Vec3 c = mid + arm.applyQuaternion(Quat::fromAxisAngle(ax, deg * kPi / 180));
						if (c.y >= fl) { best = c; break; }
					}
					if (best) report.ankleError[k] = solve(*best);
				}
			}
		}
		// MAT-001: swing the leg up about the hip until the ankle is over the floor.
		if (options.toeContact) {
			rig.forward(P("UpperLeg"));
			const double fa = options.floorY + footHeight;
			const Vec3 hp = rig.position[P("UpperLeg")], ap = rig.position[P("Foot")];
			if (ap.y < fa - .005 && hp.y > fa) {
				const Vec3 v = ap - hp; const double len = v.length(); Vec3 h(v.x, 0, v.z); const double dy = fa - hp.y;
				const double hl = std::sqrt(std::max(0.0, len * len - dy * dy));
				if (h.lengthSq() > 1e-8) { Vec3 w = h.normalized() * hl; w.y = dy; rig.setWorld(P("UpperLeg"), Quat::fromUnitVectors(v.normalized(), w.normalized()) * rig.world[P("UpperLeg")], false); rig.forward(P("UpperLeg")); }
			}
		}
		shareTwist(rig, P("LowerLeg"), P("LowerLegTwist"), foot.q, .35);
		rig.setWorld(P("Foot"), foot.q); rig.forward(P("Foot"));
	}
	if (options.toeContact) { rig.forward(); footClear(rig, true, options.floorY, b); footClear(rig, false, options.floorY, b); toeContact(rig, options.floorY, b); }
	rig.forward();
	return report;
}

} // namespace tttc
