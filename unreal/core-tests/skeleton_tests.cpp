// Full skeleton (skeleton/rig.ts, skeleton/drive.ts): replays traces recorded
// from the web game's own code (unreal/tools/golden-skeleton.mts).
#include "testkit.h"
#include "TTTCDrive.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
struct SReader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0;
	explicit SReader(const char* name) : f(std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); return t == "nan" ? std::nan("") : std::stod(t); }
	int i() { return std::stoi(s()); }
	Vec3 v() { double x = d(), y = d(); return {x, y, d()}; }
	Quat q() { double x = d(), y = d(), z = d(); return {x, y, z, d()}; }
	void eq() { if (s() != "=") fail("bad trace line"); }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{what + " at golden line " + std::to_string(lineNo) + ": " + line.substr(0, 120)}; }
	double tol = 1e-9;
	void near(double got, double want, const std::string& what) {
		const double t = tol + tol * std::abs(want);
		if (!(std::abs(got - want) <= t) && !(std::isnan(got) && std::isnan(want))) fail(what + " got " + std::to_string(got) + " want " + std::to_string(want));
	}
	void nearV(const Vec3& g, const Vec3& w, const std::string& what) { near(g.x, w.x, what); near(g.y, w.y, what); near(g.z, w.z, what); }
	void nearQ(const Quat& g, const Quat& w, const std::string& what) { near(g.x, w.x, what); near(g.y, w.y, what); near(g.z, w.z, what); near(g.w, w.w, what); }
};
const char* NAMES[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "leftForearm", "leftGlove", "rightUpperArm", "rightForearm", "rightGlove", "leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot"};
RigData loadRig(const std::string& proportions) {
	std::ifstream f(std::string(DATA_DIR) + "rig-" + proportions + ".txt");
	if (!f) throw TestFailure{"missing rig data " + proportions};
	std::stringstream all; all << f.rdbuf();
	RigData d; std::string err;
	if (!RigData::parse(all.str(), d, &err)) throw TestFailure{"rig data: " + err};
	return d;
}
}

TEST("skeleton: exported rig data loads with 105 joints and 163 skin bones") {
	for (const char* p : {"combat", "likeness"}) {
		RigData d = loadRig(p);
		CHECK_EQ(d.joints.size(), size_t(105));
		CHECK_EQ(d.attachments.size(), size_t(163));
		HumanoidRig rig(d);
		CHECK(rig.finite());
		CHECK(rig.get("leftUpperArm") > 0);
		CHECK(rig.get("noSuchJoint") < 0);
	}
}

TEST("golden: swing-twist, frame alignment, joint limits and the full skeleton drive match the web game") {
	RigData combat = loadRig("combat"), likeness = loadRig("likeness");
	HumanoidRig rigC(combat), rigL(likeness);
	auto rigOf = [&](const std::string& p) -> HumanoidRig& { return p == "likeness" ? rigL : rigC; };
	SReader r("skeleton.txt");
	int drives = 0, mats = 0;
	HumanoidRig* last = nullptr;
	while (r.next()) {
		const std::string op = r.s();
		if (op == "S") { const Quat q = r.q(); const Vec3 ax = r.v(); r.eq(); const SwingTwistResult st = swingTwist(q, ax); r.near(st.twistAngle, r.d(), "twist"); r.nearV(st.rotvec, r.v(), "rotvec"); }
		else if (op == "F") { const Vec3 a = r.v(), b = r.v(), c = r.v(), d = r.v(); r.eq(); r.nearQ(alignFrames(a, b, c, d), r.q(), "alignFrames"); }
		else if (op == "C") {
			HumanoidRig& rig = rigOf(r.s()); const int i = r.i(); rig.local[i] = r.q(); r.eq();
			const bool ch = rig.clamp(i); const JointAngles an = rig.angles(i);
			if (ch != (r.i() == 1)) r.fail("clamp changed " + rig.joints()[i].name);
			r.nearQ(rig.local[i], r.q(), "clamp " + rig.joints()[i].name);
			r.near(an.flex, r.d(), "flex"); r.near(an.abd, r.d(), "abd"); r.near(an.twist, r.d(), "twist");
		}
		else if (op == "A") {
			HumanoidRig& rig = rigOf(r.s()); const int i = r.i(); const double f = r.d(), ab = r.d(), tw = r.d(); r.eq();
			rig.setAngles(i, f, ab, tw); r.nearQ(rig.local[i], r.q(), "setAngles " + rig.joints()[i].name);
		}
		else if (op == "E") { const Vec3 a = r.v(), b = r.v(), e = r.v(); const Quat q = r.q(); const bool left = r.s() == "left"; r.eq(); r.nearV(elbowPole(a, b, e, q, left), r.v(), "elbowPole"); }
		else if (op == "K") { const Vec3 a = r.v(), b = r.v(), e = r.v(); JointPose foot{r.v(), Quat()}; foot.q = r.q(); r.eq(); r.nearV(kneePole(a, b, e, foot), r.v(), "kneePole"); }
		else if (op == "D") {
			const std::string prop = r.s(); HumanoidRig& rig = rigOf(prop); last = &rig;
			BodyPose pose;
			for (const char* n : NAMES) { JointPose jp; jp.p = r.v(); jp.q = r.q(); pose[n] = jp; }
			DriveOptions o;
			const std::string hl = r.s(), hr = r.s();
			if (hl != "-") { o.leftHand = *handShapeFromName(hl); o.rightHand = *handShapeFromName(hr); }
			o.floorY = r.d(); o.stance = r.i() == 1; o.followBlocks = r.i() == 1; o.toeContact = r.i() == 1;
			{ const std::string wf = r.s(); if (wf != "-") o.wristFollow = std::stod(wf); }
			if (r.i() == 1) o.facing = r.v();
			{ const std::string lf = r.s(); if (lf != "-") o.life = std::stod(lf); }
			if (r.i() == 1) o.lookAt = r.v();
			r.eq();
			const DriveReport rep = driveFromSegments(rig, pose, o);
			const std::string tag = "drive " + std::to_string(drives) + " (" + prop + ") ";
			r.near(rep.wristError[0], r.d(), tag + "wrist error"); r.near(rep.wristError[1], r.d(), tag + "wrist error");
			r.near(rep.ankleError[0], r.d(), tag + "ankle error"); r.near(rep.ankleError[1], r.d(), tag + "ankle error");
			r.nearV(rig.rootPosition, r.v(), tag + "root");
			for (size_t j = 0; j < rig.world.size(); j++) { r.nearQ(rig.world[j], r.q(), tag + rig.joints()[j].name + " rotation"); r.nearV(rig.position[j], r.v(), tag + rig.joints()[j].name + " position"); }
			drives++;
		}
		else if (op == "M") {
			r.eq(); std::vector<Mat4> m; last->nativeMatrices(m);
			for (size_t k = 0; k < m.size(); k++) for (int e = 0; e < 16; e++) r.near(m[k].e[e], r.d(), "skin matrix " + last->data().attachments[k].bone);
			mats++;
		}
		else r.fail("unknown op " + op);
	}
	CHECK_EQ(drives, 120);
	CHECK(mats >= 4);
}

#include "TTTCSkin.h"
namespace {
SkinData loadSkin(const std::string& file) {
	std::ifstream f(std::string(DATA_DIR) + file, std::ios::binary);
	if (!f) throw TestFailure{"missing skin data " + file};
	std::vector<uint8_t> bytes((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
	SkinData s; std::string err;
	if (!SkinData::parse(bytes.data(), bytes.size(), s, &err)) throw TestFailure{"skin data " + file + ": " + err};
	return s;
}
}

TEST("skin: both bodies load, every skin bone follows a skeleton bone, the likeness carries its shorts texture") {
	RigData combat = loadRig("combat");
	HumanoidRig rig(combat);
	SkinData anatomy = loadSkin("skin-anatomy.bin"), like = loadSkin("skin-likeness.bin");
	CHECK_EQ(anatomy.vertexCount, 17062u);
	CHECK_EQ(anatomy.boneNames.size(), size_t(163));
	CHECK(anatomy.texture.empty());
	CHECK(!like.texture.empty() && like.uvs.size() == size_t(like.vertexCount) * 2);
	CHECK_EQ(like.triangles.size(), size_t(2));
	CHECK(SkinnedBody(anatomy, rig).ok());
	CHECK(SkinnedBody(like, rig).ok());
	std::vector<uint8_t> junk(64, 7); SkinData bad;
	CHECK(!SkinData::parse(junk.data(), junk.size(), bad));
}

TEST("golden: CPU skinning of both bodies matches three.js on the web skeleton drive") {
	RigData combat = loadRig("combat"), likeness = loadRig("likeness");
	HumanoidRig rigC(combat), rigL(likeness);
	SkinData anatomy = loadSkin("skin-anatomy.bin"), like = loadSkin("skin-likeness.bin");
	SkinnedBody bodyA(anatomy, rigC), bodyL(like, rigL);
	SReader r("skin.txt");
	SkinnedBody* body = nullptr; int checked = 0;
	while (r.next()) {
		const std::string op = r.s();
		if (op == "P") {
			const std::string file = r.s(), prop = r.s();
			HumanoidRig& rig = prop == "likeness" ? rigL : rigC;
			body = file == "skin-likeness.bin" ? &bodyL : &bodyA;
			BodyPose pose; for (const char* n : NAMES) { JointPose jp; jp.p = r.v(); jp.q = r.q(); pose[n] = jp; }
			DriveOptions o; o.life = r.d();
			driveFromSegments(rig, pose, o);
			body->update(rig);
		} else if (op == "V") {
			const int i = r.i(); const Vec3 want = r.v();
			r.nearV({body->positions[i * 3], body->positions[i * 3 + 1], body->positions[i * 3 + 2]}, want, "vertex " + std::to_string(i));
			checked++;
		} else r.fail("unknown op");
	}
	CHECK_EQ(checked, 1800);
}
