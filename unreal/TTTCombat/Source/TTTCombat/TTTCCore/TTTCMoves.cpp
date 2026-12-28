#include "TTTCMoves.h"
#include <map>
#include <optional>

namespace tttc {

namespace {
struct Angles { double v[3] = {0, 0, 0}; int n = 1; };
struct MoveKey {
	double t; std::optional<double> height, forward, pitch; bool grounded = false; std::optional<HandShape> hands;
	std::vector<std::pair<std::string, Angles>> joints;  // in authoring order; "both" keys mirror
};
Angles A(double f) { Angles a; a.v[0] = f; a.n = 1; return a; }
Angles A(double f, double b) { Angles a; a.v[0] = f; a.v[1] = b; a.n = 2; return a; }
using J = std::vector<std::pair<std::string, Angles>>;
const J& stand() { static const J s = {{"bothUpperLeg", A(8)}, {"bothLowerLeg", A(14)}, {"bothFoot", A(6)}, {"bothShoulder", A(0)}, {"bothUpperArm", A(10, -20)}, {"bothLowerArm", A(60)}}; return s; }
MoveKey K(double t, J joints, std::optional<HandShape> hands, bool grounded = false, std::optional<double> height = {}, std::optional<double> pitch = {}, std::optional<double> forward = {}) {
	MoveKey k; k.t = t; k.joints = std::move(joints); k.hands = hands; k.grounded = grounded; k.height = height; k.pitch = pitch; k.forward = forward; return k;
}
const std::map<std::string, std::vector<MoveKey>>& moves() {
	using H = HandShape;
	static const std::map<std::string, std::vector<MoveKey>> m = {
		{"backflip", {
			K(0, stand(), H::Fist, true),
			K(.16, {{"bothUpperLeg", A(75)}, {"bothLowerLeg", A(100)}, {"bothFoot", A(28)}, {"spine", A(12)}, {"spine1", A(10)}, {"bothUpperArm", A(-55, -10)}, {"bothLowerArm", A(25)}}, H::Open, true, -.24, -12),
			K(.30, {{"bothUpperLeg", A(-5)}, {"bothLowerLeg", A(4)}, {"bothFoot", A(-42)}, {"spine", A(-14)}, {"spine1", A(-10)}, {"chest", A(-6)}, {"bothUpperArm", A(165, 10)}, {"bothLowerArm", A(8)}}, H::Open, false, .18, 28),
			K(.48, {{"bothUpperLeg", A(122)}, {"bothLowerLeg", A(140)}, {"bothFoot", A(-20)}, {"spine", A(16)}, {"spine1", A(14)}, {"chest", A(10)}, {"bothUpperArm", A(70, 5)}, {"bothLowerArm", A(95)}, {"neck", A(18)}}, H::Grip, false, .78, 180),
			K(.66, {{"bothUpperLeg", A(48)}, {"bothLowerLeg", A(50)}, {"bothFoot", A(-10)}, {"spine", A(4)}, {"bothUpperArm", A(110, 30)}, {"bothLowerArm", A(30)}}, H::Open, false, .48, 300),
			K(.82, {{"bothUpperLeg", A(62)}, {"bothLowerLeg", A(82)}, {"bothFoot", A(26)}, {"spine", A(10)}, {"bothUpperArm", A(60, 25)}, {"bothLowerArm", A(35)}}, H::Open, true, {}, 360),
			K(1, stand(), H::Fist, true, {}, 360),
		}},
		{"handstand", {
			K(0, stand(), H::Fist, true),
			K(.22, {{"leftUpperLeg", A(70)}, {"leftLowerLeg", A(60)}, {"rightUpperLeg", A(-25)}, {"rightLowerLeg", A(5)}, {"spine", A(10)}, {"bothUpperArm", A(170, 5)}, {"bothLowerArm", A(5)}, {"bothHand", A(-60)}}, H::Open, true, {}, -45, .25),
			K(.45, {{"leftUpperLeg", A(30)}, {"leftLowerLeg", A(20)}, {"rightUpperLeg", A(-30)}, {"rightLowerLeg", A(4)}, {"spine", A(-10)}, {"bothUpperArm", A(176, 6)}, {"bothLowerArm", A(0)}, {"bothHand", A(-75)}, {"bothFoot", A(-40)}, {"neck", A(-20)}}, H::Spread, true, {}, -178, .55),
			K(.62, {{"bothUpperLeg", A(0, 8)}, {"bothLowerLeg", A(0)}, {"spine", A(-8)}, {"bothUpperArm", A(178, 6)}, {"bothLowerArm", A(0)}, {"bothHand", A(-78)}, {"bothFoot", A(-45)}, {"neck", A(-22)}}, H::Spread, true, {}, -180, .55),
			K(.9, {{"bothUpperLeg", A(-6, 10)}, {"bothLowerLeg", A(0)}, {"spine", A(-12)}, {"bothUpperArm", A(178, 6)}, {"bothLowerArm", A(0)}, {"bothHand", A(-78)}, {"bothFoot", A(-48)}, {"neck", A(-22)}}, H::Spread, true, {}, -182, .55),
			K(1, {{"bothUpperLeg", A(-6, 10)}, {"bothLowerLeg", A(0)}, {"spine", A(-12)}, {"bothUpperArm", A(178, 6)}, {"bothLowerArm", A(0)}, {"bothHand", A(-78)}, {"bothFoot", A(-48)}, {"neck", A(-22)}}, H::Spread, true, {}, -182, .55),
		}},
	};
	return m;
}
constexpr double D = kPi / 180;
double ease(double x) { return x * x * (3 - 2 * x); }
std::vector<std::pair<std::string, Angles>> expand(const J& j) {
	std::vector<std::pair<std::string, Angles>> out;
	auto put = [&](const std::string& k, const Angles& v) { for (auto& e : out) if (e.first == k) { e.second = v; return; } out.push_back({k, v}); };
	for (const auto& [k, v] : j) { if (k.rfind("both", 0) == 0) { const std::string n = k.substr(4); put("left" + n, v); put("right" + n, v); } else put(k, v); }
	return out;
}
const Angles* find(const std::vector<std::pair<std::string, Angles>>& j, const std::string& n) { for (auto& e : j) if (e.first == n) return &e.second; return nullptr; }
// Lowest point of the hands and feet (palms, soles, toe tips).
double lowestContact(const HumanoidRig& rig) {
	double y = INFINITY;
	for (const char* s : {"left", "right"}) for (const char* n : {"Hand", "MiddleProximal", "Foot", "BigToeDistal", "Toe3Distal", "LowerLeg"}) {
		const int i = rig.get(std::string(s) + n); if (i < 0) continue;
		const std::string nn = n;
		const double off = nn == "Foot" ? rig.data().nativeRestPos[rig.get(std::string(s) + "Foot")].y : nn == "LowerLeg" ? .06 : .015;
		y = std::min(y, rig.position[i].y - off);
	}
	return y;
}
}

bool isSkeletonMove(const std::string& name) { return moves().count(name) > 0; }

void poseMove(HumanoidRig& rig, const std::string& name, double t, const Vec3& origin, const Quat& facing, double floorY) {
	const std::vector<MoveKey>& keys = moves().at(name);
	const double x = clampd(t, 0, 1);
	size_t k = 0; while (k < keys.size() - 2 && x > keys[k + 1].t) k++;
	const MoveKey& a = keys[k]; const MoveKey& b = keys[k + 1];
	const double u = ease(clampd((x - a.t) / std::max(1e-6, b.t - a.t), 0, 1));
	auto lerp = [&](const std::optional<double>& p, const std::optional<double>& q) { return threeLerp(p.value_or(0), q.value_or(0), u); };
	const auto ja = expand(a.joints), jb = expand(b.joints);
	for (Quat& q : rig.local) q = Quat();
	const Vec3 side(0, 0, 1);
	rig.local[0] = facing * Quat::fromAxisAngle(side, lerp(a.pitch, b.pitch) * D);
	const auto& J = rig.joints(); const int foot = rig.get("leftFoot");
	rig.rootPosition = origin + Vec3(lerp(a.forward, b.forward), J[0].restPos.y - J[foot].restPos.y + rig.data().nativeRestPos[foot].y + lerp(a.height, b.height), 0).applyQuaternion(facing);
	std::vector<std::string> names; for (auto& e : ja) names.push_back(e.first);
	for (auto& e : jb) if (std::find(names.begin(), names.end(), e.first) == names.end()) names.push_back(e.first);
	for (const std::string& n : names) {
		if (!rig.has(n)) continue;
		const int i = rig.get(n); const Angles* p = find(ja, n); const Angles* q = find(jb, n);
		const Angles zero = A(0); const Angles& P = p ? *p : zero; const Angles& Q = q ? *q : zero;
		auto comp = [&](int c) { const std::optional<double> pv = c < P.n ? std::optional<double>(P.v[c]) : std::nullopt, qv = c < Q.n ? std::optional<double>(Q.v[c]) : std::nullopt; return lerp(pv, qv) * D; };
		const double flex = comp(0), abd = comp(1), twist = comp(2);
		if (J[i].bind != 0 && !std::isnan(J[i].bind)) rig.setAnatomical(i, flex, abd, twist); else rig.setAngles(i, flex, abd, twist);
	}
	rig.forward();
	const HandShape hands = u < .5 ? a.hands.value_or(HandShape::Guard) : b.hands ? *b.hands : a.hands.value_or(HandShape::Guard);
	applyHandShape(rig, true, hands); applyHandShape(rig, false, hands);
	rig.forward();
	const double plant = (a.grounded ? 1 - u : 0) + (b.grounded ? u : 0);
	if (plant > 0) { const double low = lowestContact(rig); rig.rootPosition.y += (floorY - low) * plant; rig.forward(); }
}

BodyPose segmentsFromSkeleton(const HumanoidRig& rig) {
	const Vec3 UP(0, 1, 0), FWD(1, 0, 0);
	const auto& Jt = rig.joints();
	auto Ji = [&](const std::string& n) { return rig.get(n); };
	auto P = [&](const std::string& n) { return rig.position[Ji(n)]; };
	auto W = [&](const std::string& n) { return rig.world[Ji(n)]; };
	auto scaled = [&](const std::string& n, const Vec3& v) { return Jt[Ji(n)].scaled(v).applyQuaternion(W(n)); };
	BodyPose out;
	const Vec3 hipsCenter = Jt[0].restPos - (Jt[Ji("leftUpperLeg")].restPos.lerp(Jt[Ji("rightUpperLeg")].restPos, .5) + Vec3(0, .06, 0));
	out["pelvis"] = {P("hips") - hipsCenter.applyQuaternion(W("hips")), W("hips")};
	out["abdomen"] = {P("chest1") + scaled("chest1", Vec3(.025, 0, 0)), W("spine1")};
	out["chest"] = {P("upperChest") + scaled("upperChest", Vec3(.045, .065, 0)), W("upperChest")};
	out["neck"] = {P("neck1"), W("neck1")};
	out["head"] = {P("head") + scaled("head", Vec3(.035, .075, 0)), W("head")};
	for (const char* sc : {"left", "right"}) {
		const std::string side = sc;
		auto limb = [&](const char* name, const char* a, const char* b, const char* anterior) {
			const Vec3 top = P(side + a), bottom = P(side + b), dir = top - bottom;
			out[side + name] = {top.lerp(bottom, .5), alignFrames(UP, FWD, dir, FWD.applyQuaternion(W(side + anterior)))};
		};
		limb("UpperArm", "UpperArm", "LowerArm", "UpperArmTwist"); limb("Forearm", "LowerArm", "Hand", "LowerArmTwist");
		limb("Thigh", "UpperLeg", "LowerLeg", "UpperLegTwist"); limb("Shin", "LowerLeg", "Foot", "LowerLegTwist");
		const HandFrame& f = rig.handFrame(side == "left");
		const Quat gq = W(side + "Hand") * quatFromBasis(f.x, f.y, f.z);
		out[side + "Glove"] = {P(side + "Hand") + Vec3(0, .0465, 0).applyQuaternion(gq), gq};
		const Quat fq = W(side + "Foot");
		out[side + "Foot"] = {P(side + "Foot") - Vec3(-.045, .035, 0).applyQuaternion(fq), fq};
	}
	return out;
}

} // namespace tttc
