#include "TTTCCelebrations.h"
#include <sstream>
#include <tuple>

namespace tttc {

namespace {
struct Direct { std::string vrm, ours, tip; };  // tip empty for none
const std::vector<Direct>& direct() {
	static const std::vector<Direct> d = [] {
		std::vector<Direct> v = {{"hips", "hips", "spine"}, {"spine", "spine1", "chest"}, {"chest", "chest1", "upperChest"}, {"upperChest", "upperChest", "neck"},
			{"neck", "neck1", "head"}, {"head", "head", ""}, {"jaw", "jaw", ""}};
		for (const std::string s : {"left", "right"}) {
			auto c = [&](std::string n) { n[0] = static_cast<char>(std::toupper(static_cast<unsigned char>(n[0]))); return s + n; };
			for (const auto& t : std::vector<std::tuple<std::string, std::string>>{{"eye", ""}, {"shoulder", "upperArm"}, {"upperArm", "lowerArm"}, {"lowerArm", "hand"},
				{"hand", "middleProximal"}, {"thumbMetacarpal", "thumbProximal"}, {"thumbProximal", "thumbDistal"}, {"thumbDistal", ""}, {"upperLeg", "lowerLeg"},
				{"lowerLeg", "foot"}, {"foot", "toes"}})
				v.push_back({c(std::get<0>(t)), c(std::get<0>(t)), std::get<1>(t).empty() ? "" : c(std::get<1>(t))});
			for (const std::string f : {"index", "middle", "ring", "little"})
				v.push_back({c(f + "Proximal"), c(f + "Proximal"), c(f + "Intermediate")}), v.push_back({c(f + "Intermediate"), c(f + "Intermediate"), c(f + "Distal")}),
					v.push_back({c(f + "Distal"), c(f + "Distal"), ""});
		}
		return v;
	}();
	return d;
}
const std::string* toSkeleton(const std::string& vrm) { for (const Direct& e : direct()) if (e.vrm == vrm) return &e.ours; return nullptr; }
const SourceBone* bone(const SourceFrame& f, const std::string& n) { auto it = f.find(n); return it == f.end() ? nullptr : &it->second; }
bool endsWith(const std::string& s, const char* w) { const size_t m = std::char_traits<char>::length(w); return s.size() >= m && s.compare(s.size() - m, m, w) == 0; }

struct State { std::unique_ptr<HumanoidRig> rig; std::map<std::string, CelebrationClip> clips; };
State& state() { static State s; return s; }
}

ClipBinding bindSource(const HumanoidRig& rig, const SourceFrame& rest, const Vec3& srcForward, const Vec3& srcUp) {
	const Vec3 f = srcForward.normalized(), u = srcUp.normalized(), right = srcForward.cross(srcUp).normalized();
	ClipBinding b;
	b.basis = quatFromRows(f.x, f.y, f.z, u.x, u.y, u.z, right.x, right.y, right.z);  // setFromRotationMatrix(makeBasis(f, u, right).transpose())
	const auto& J = rig.joints();
	auto ourPos = [&](const std::string& n) { return J[rig.get(n)].restPos; };
	for (const Direct& d : direct()) {
		const SourceBone* r = bone(rest, d.vrm);
		if (!r || !rig.has(d.ours)) continue;
		Vec3 ourDir, srcDir;
		const std::string* ourTip = d.tip.empty() ? nullptr : toSkeleton(d.tip);
		const SourceBone* rt = d.tip.empty() ? nullptr : bone(rest, d.tip);
		if (rt && ourTip && rig.has(*ourTip)) { srcDir = (rt->p - r->p).applyQuaternion(b.basis); ourDir = ourPos(*ourTip) - ourPos(d.ours); }
		Quat c;
		if (srcDir.lengthSq() > 1e-8 && ourDir.lengthSq() > 1e-8) {
			const std::string s = d.vrm.rfind("left", 0) == 0 ? "left" : "right";
			const SourceBone* ip = bone(rest, s + "IndexProximal"); const SourceBone* lp = bone(rest, s + "LittleProximal");
			if (endsWith(d.vrm, "Hand") && ip && lp) {
				const Vec3 sa = (ip->p - lp->p).applyQuaternion(b.basis), oa = ourPos(s + "IndexProximal") - ourPos(s + "LittleProximal");
				c = alignFrames(ourDir, oa, srcDir, sa);
			} else c = Quat::fromUnitVectors(ourDir.normalized(), srcDir.normalized());
		}
		b.correction[d.vrm] = c;
	}
	const Vec3 hips = rest.at("hips").p.applyQuaternion(b.basis);
	double floor = INFINITY; bool any = false;
	for (const char* n : {"leftFoot", "rightFoot"}) if (const SourceBone* fb = bone(rest, n)) { floor = std::min(floor, fb->p.applyQuaternion(b.basis).y); any = true; }
	if (!any) floor = 0;
	const int foot = rig.get("leftFoot"); const double ours = J[0].restPos.y - J[foot].restPos.y;
	b.hipsScale = ours / std::max(.1, hips.y - floor); b.restHips = hips; b.restFloor = floor; b.ankleHeight = rig.data().nativeRestPos[foot].y;
	return b;
}

void applySourceFrame(HumanoidRig& rig, const ClipBinding& b, const SourceFrame& rest, const SourceFrame& frame, const Vec3& origin, const Quat& facing, double weight) {
	const Quat inv = b.basis.conjugate();
	std::map<std::string, Quat> target;
	for (const Direct& d : direct()) {
		const SourceBone* r = bone(rest, d.vrm); const SourceBone* f = bone(frame, d.vrm); auto c = b.correction.find(d.vrm);
		if (!r || !f || c == b.correction.end() || !rig.has(d.ours)) continue;
		const Quat delta = b.basis * (f->q * r->q.conjugate()) * inv;
		target[d.ours] = facing * delta * c->second;
	}
	const double w = clampd(weight, 0, 1); const std::vector<Quat> keep = rig.world;
	auto get = [&](const std::string& n) -> const Quat* { auto it = target.find(n); return it == target.end() ? nullptr : &it->second; };
	const Quat hips = get("hips") ? *get("hips") : facing;
	Vec3 hp = bone(frame, "hips") ? bone(frame, "hips")->p.applyQuaternion(b.basis) : b.restHips;
	hp.y -= b.restFloor; hp = hp * b.hipsScale;
	Vec3 restXZ = b.restHips; restXZ.y = 0; restXZ = restXZ * b.hipsScale; hp -= restXZ;
	hp.y += b.ankleHeight; rig.rootPosition = origin + hp.applyQuaternion(facing);
	rig.local[0] = keep[0].slerp(hips, w); rig.forward();
	auto fill = [&](const std::string& n, const Quat* a, const Quat* c, double t) { if (a && c) { const Quat v = a->slerp(*c, t); target[n] = v; } };
	auto either = [&](const char* x, const char* y) { return get(x) ? get(x) : get(y); };
	fill("spine", &hips, get("spine1"), .5);
	fill("chest", get("spine1"), either("chest1", "upperChest"), .5);
	if (!get("chest1") && get("upperChest")) fill("chest1", get("spine1"), get("upperChest"), .75);
	if (!get("upperChest") && get("chest1")) { const Quat v = *get("chest1"); target["upperChest"] = v; }
	fill("neck", either("upperChest", "chest1"), either("neck1", "head"), .5);
	if (!get("neck1") && get("head")) fill("neck1", either("upperChest", "chest1"), get("head"), .66);
	fill("neck2", get("neck1"), get("head"), .5);
	const auto& J = rig.joints();
	for (size_t i = 1; i < J.size(); i++) {
		const std::string& n = J[i].name; const int parent = J[i].parent;
		Quat q; const Quat* t = get(n);
		if (t) q = *t;
		else {
			// /^(left|right)(bigToe|toe\d)Proximal$/: toes copy the source toe bend.
			std::string sideName; bool toes = false;
			for (const char* s : {"left", "right"}) if (n.rfind(s, 0) == 0) {
				const std::string rest_ = n.substr(std::char_traits<char>::length(s));
				if (endsWith(rest_, "Proximal")) { const std::string mid = rest_.substr(0, rest_.size() - 8); toes = mid == "bigToe" || (mid.size() == 4 && mid.rfind("toe", 0) == 0 && std::isdigit(static_cast<unsigned char>(mid[3]))); }
				sideName = s;
			}
			const SourceBone* ft = toes ? bone(frame, sideName + "Toes") : nullptr; const SourceBone* rtb = toes ? bone(rest, sideName + "Toes") : nullptr;
			const SourceBone* ff = toes ? bone(frame, sideName + "Foot") : nullptr; const SourceBone* rf = toes ? bone(rest, sideName + "Foot") : nullptr;
			if (toes && ft && rtb && get(sideName + "Foot") && ff && rf) {
				const Quat tq = b.basis * (ft->q * rtb->q.conjugate()) * inv, fq = b.basis * (ff->q * rf->q.conjugate()) * inv;
				q = rig.world[parent] * (fq.conjugate() * tq);
			} else q = rig.world[parent];
		}
		rig.setWorld(static_cast<int>(i), w < 1 ? keep[i].slerp(q, w) : q);
	}
	rig.forward();
	for (const std::string s : {"left", "right"}) {
		auto c = [&](const char* nm) { return rig.get(s + nm); };
		const Quat hand = rig.world[c("Hand")], foot = rig.world[c("Foot")];
		shareTwist(rig, c("LowerArm"), c("LowerArmTwist"), hand, .45); rig.setWorld(c("Hand"), hand);
		shareTwist(rig, c("LowerLeg"), c("LowerLegTwist"), foot, .35); rig.setWorld(c("Foot"), foot);
	}
	rig.forward();
}

bool loadCelebrations(const RigData& combatRig, const std::string& text, std::string* error) {
	State& S = state(); S.rig = std::make_unique<HumanoidRig>(combatRig); S.clips.clear();
	std::istringstream lines(text); std::string line, id; std::vector<std::string> names; CelebrationClip* clip = nullptr;
	auto row = [&](std::istringstream& s, SourceFrame& f) {
		for (const std::string& n : names) { SourceBone b; if (!(s >> b.q.x >> b.q.y >> b.q.z >> b.q.w >> b.p.x >> b.p.y >> b.p.z)) return false; f[n] = b; }
		return true;
	};
	while (std::getline(lines, line)) {
		if (line.empty() || line[0] == '#') continue;
		std::istringstream s(line); std::string tag; s >> tag;
		if (tag == "CLIP") { s >> id; clip = &S.clips[id]; names.clear(); }
		else if (tag == "BONES") { std::string n; while (s >> n) names.push_back(n); }
		else if (tag == "REST" && clip) { if (!row(s, clip->rest)) { if (error) *error = "bad rest row in " + id; return false; } }
		else if (tag == "F" && clip) { SourceFrame f; if (!row(s, f)) { if (error) *error = "bad frame row in " + id; return false; } clip->frames.push_back(f); }
	}
	return true;
}
bool celebrationsLoaded() { return state().rig != nullptr; }

std::optional<BodyPose> celebrationPose(const std::string& id, const BodyPose& p, const Vec3& forward, double phase, const Vec3& rootPosition, bool blocksRig, RigSnapshot* skeleton) {
	State& S = state(); if (!S.rig) return std::nullopt;
	HumanoidRig& rig = *S.rig;
	const double yaw = js::atan2(-forward.z, forward.x); const Vec3 origin = rootPosition.flat();
	const Quat facing = Quat::fromAxisAngle(Vec3(0, 1, 0), yaw);
	if (isSkeletonMove(id)) {
		poseMove(rig, id, phase, origin, facing);
		if (!rig.finite()) return std::nullopt;
		if (skeleton) *skeleton = snapshot(rig);
		return segmentsFromSkeleton(rig);
	}
	auto it = S.clips.find(id);
	if (it != S.clips.end() && !it->second.frames.empty() && !blocksRig) {
		CelebrationClip& c = it->second;
		if (!c.binding) c.binding = bindSource(rig, c.rest);
		const double t = clampd(phase, 0, 1), w = std::min({1.0, t * 8, (1 - t) * 8});
		const size_t k = static_cast<size_t>(std::floor(t * 30 + .5));
		DriveOptions o; o.leftHand = o.rightHand = HandShape::Relaxed;
		driveFromSegments(rig, p, o);
		applySourceFrame(rig, *c.binding, c.rest, c.frames[k], origin, facing, w);
		if (rig.finite()) { if (skeleton) *skeleton = snapshot(rig); return segmentsFromSkeleton(rig); }
	}
	// The Blocks view maps the clip onto the arms only (rig-retarget.ts mapImportedArms): not ported.
	return std::nullopt;
}

} // namespace tttc
