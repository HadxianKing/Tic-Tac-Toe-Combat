// gait.ts (TTTCGait), replayed from traces recorded from the web game's own code
// (unreal/tools/golden-gait.mts).
#include "testkit.h"
#include "TTTCGait.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
struct GReader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0;
	explicit GReader(const char* name) : f(std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); return t == "nan" ? std::nan("") : std::stod(t); }
	int i() { return std::stoi(s()); }
	Vec3 v() { double x = d(), y = d(); return {x, y, d()}; }
	void eq() { if (s() != "=") fail("bad trace line"); }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{what + " at golden line " + std::to_string(lineNo) + ": " + line.substr(0, 100)}; }
	void near(double got, double want, const std::string& what) { if (!(std::abs(got - want) <= 1e-9 + 1e-9 * std::abs(want))) fail(what + " got " + std::to_string(got) + " want " + std::to_string(want)); }
	void nearV(const Vec3& g, const Vec3& w, const std::string& what) { near(g.x, w.x, what); near(g.y, w.y, what); near(g.z, w.z, what); }
};
const char* ORDER[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove", "leftThigh", "rightThigh", "leftShin", "rightShin", "leftFoot", "rightFoot"};
BodyPose readPose(GReader& r) { BodyPose P; for (const char* n : ORDER) { JointPose j; j.p = r.v(); double x = r.d(), y = r.d(), z = r.d(); j.q = Quat(x, y, z, r.d()); P[n] = j; } return P; }
void checkPose(GReader& r, const BodyPose& P, const std::string& tag) {
	for (const char* n : ORDER) { const JointPose& j = P.at(n); r.nearV(j.p, r.v(), tag + n); r.near(j.q.x, r.d(), tag + n); r.near(j.q.y, r.d(), tag + n); r.near(j.q.z, r.d(), tag + n); r.near(j.q.w, r.d(), tag + n); }
}
}

TEST("golden: foot planting, walking limits and ground footprints match the web game (gait.ts)") {
	GReader r("gait.txt");
	CannonGaitState g; int steps = 0, ground = 0;
	while (r.next()) {
		const std::string op = r.s();
		if (op == "A") { const double t = r.d(), w = r.d(); r.eq(); r.near(swingArc(t, w), r.d(), "swingArc"); }
		else if (op == "W") { Walk in{r.d(), r.d()}; const Vec3 a = r.v(), b = r.v(); const double mg = r.d(), ar = r.d(); r.eq(); const Walk o = clampWalk(in, a, b, mg, ar); r.near(o.x, r.d(), "clampWalk"); r.near(o.z, r.d(), "clampWalk"); }
		else if (op == "T") { Walk in{r.d(), r.d()}; Walk ov{r.d(), r.d()}; const Vec3 a = r.v(), b = r.v(); const double mx = r.d(); r.eq(); const Walk o = limitTie(in, ov, a, b, mx); r.near(o.x, r.d(), "limitTie"); r.near(o.z, r.d(), "limitTie"); }
		else if (op == "I") { const BodyPose P = readPose(r); const Vec3 root = r.v(); const double facing = r.d(); g = initCannonGait(P, root, Quat::fromAxisAngle({0, 1, 0}, facing)); }
		else if (op == "S") {
			r.d(); BodyPose P = readPose(r); const Vec3 root = r.v(); const double facing = r.d(); const Vec3 vel = r.v();
			applyCannonGait(P, g, root, Quat::fromAxisAngle({0, 1, 0}, facing), vel, 1.0 / 120);
			r.next(); r.eq(); checkPose(r, P, "gait step " + std::to_string(steps) + " ");
			if (g.plan.swinging() != r.i()) r.fail("swinging foot"); if (g.plan.completed != r.i()) r.fail("completed steps");
			steps++;
		} else if (op == "G") {
			const BodyPose P = readPose(r); const Vec3 from = r.v(), to = r.v(); const double ar = r.d(); Vec3 vel = r.v(), v2 = r.v(); r.eq();
			const std::vector<GroundObstacle> obs = groundFootprint(P);
			for (const GroundObstacle& o : obs) { r.nearV(o.a, r.v(), "obstacle"); r.nearV(o.b, r.v(), "obstacle"); r.near(o.radius, r.d(), "obstacle"); }
			r.nearV(resolveGroundMovement(from, to, obs, ar), r.v(), "resolveGroundMovement");
			Vec3 root = from; BodyPose pose = P;
			const bool ej = ejectFromGround(root, &pose, vel, obs, ar);
			if (ej != (r.i() == 1)) r.fail("ejectFromGround");
			r.nearV(root, r.v(), "eject root"); r.nearV(vel, r.v(), "eject velocity"); r.nearV(pose.at("head").p, r.v(), "eject pose");
			Vec3 r2 = to; const bool cl = clipGroundRoot(from, r2, nullptr, v2, obs, ar);
			if (cl != (r.i() == 1)) r.fail("clipGroundRoot");
			r.nearV(r2, r.v(), "clip root"); r.nearV(v2, r.v(), "clip velocity");
			ground++;
		} else r.fail("unknown op " + op);
	}
	CHECK_EQ(steps, 480); CHECK_EQ(ground, 60);
}
