// combat-shared.ts and defense.ts (TTTCCombatShared, TTTCDefense), replayed from
// traces recorded from the web game's own code (unreal/tools/golden-combat.mts).
#include "testkit.h"
#include "TTTCCombatShared.h"
#include "TTTCDefense.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
struct CReader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0;
	explicit CReader(const char* name) : f(std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); if (t == "nan" || t == "-") return std::nan(""); if (t == "inf") return INFINITY; if (t == "-inf") return -INFINITY; return std::stod(t); }
	int i() { return std::stoi(s()); }
	Vec3 v() { double x = d(), y = d(); return {x, y, d()}; }
	void eq() { if (s() != "=") fail("bad trace line"); }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{what + " at golden line " + std::to_string(lineNo) + ": " + line.substr(0, 80)}; }
	void near(double got, double want, const std::string& what) { if (!(std::abs(got - want) <= 1e-9 + 1e-9 * std::abs(want)) && !(std::isnan(got) && std::isnan(want))) fail(what + " got " + std::to_string(got) + " want " + std::to_string(want)); }
	void nearV(const Vec3& g, const Vec3& w, const std::string& what) { near(g.x, w.x, what); near(g.y, w.y, what); near(g.z, w.z, what); }
};
const char* ORDER[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove", "leftThigh", "rightThigh", "leftShin", "rightShin", "leftFoot", "rightFoot"};
BodyPose readPose(CReader& r) { BodyPose P; for (const char* n : ORDER) { JointPose j; j.p = r.v(); double x = r.d(), y = r.d(), z = r.d(); j.q = Quat(x, y, z, r.d()); P[n] = j; } return P; }
void checkPose(CReader& r, const BodyPose& P, const std::string& tag) {
	for (const char* n : ORDER) { const JointPose& j = P.at(n); r.nearV(j.p, r.v(), tag + n); r.near(j.q.x, r.d(), tag + n); r.near(j.q.y, r.d(), tag + n); r.near(j.q.z, r.d(), tag + n); r.near(j.q.w, r.d(), tag + n); }
}
}

TEST("golden: the web game's strike posing, stance correction, guard and defence helpers match (combat-shared.ts, defense.ts)") {
	CReader r("combat.txt");
	int poses = 0;
	while (r.next()) {
		const std::string op = r.s();
		if (op == "Q") { const double ph = r.d(); r.eq(); const HighKickSequence q = highKickSequence(ph); for (double v : {q.step, q.stepLift, q.load, q.cross, q.leg, q.hips, q.chest, q.arm, q.sweep}) r.near(v, r.d(), "highKickSequence"); }
		else if (op == "N") {
			const std::string st = r.s(); r.eq();
			r.near(strikeContactRadius(st), r.d(), "contact radius " + st);
			const StrikeContactSpec sp = strikeContactSpec(st); if (sp.part != r.s()) r.fail("contact part " + st); r.near(sp.offsetY, r.d(), "contact offset");
			if (strikeSideIndex(st, false) != r.i() || strikeSideIndex(st, true) != r.i()) r.fail("side index " + st);
			if (handStrikeTarget(st) != r.s()) r.fail("hand target " + st);
			r.near(guardChip(true, st), r.d(), "guardChip"); r.near(guardChip(false, st), r.d(), "guardChip"); r.near(baseStrikeDamage(st), r.d(), "damage " + st);
		} else if (op == "D") {
			const std::string st = r.s(); CombatVector cmd{r.d(), r.d()}; const double t = r.d(); const bool free = r.i() == 1; CombatVector tw{r.d(), r.d()}; const bool stiff = r.i() == 1; const double gap = r.d(); r.eq();
			const CombatVector o = attackDrive(cmd, st, t, free, tw, stiff, gap);
			r.near(o.x, r.d(), "attackDrive " + st); r.near(o.z, r.d(), "attackDrive " + st); r.near(rangeAssist(st, t, gap), r.d(), "rangeAssist " + st);
		} else if (op == "L") {
			BodyPose P = readPose(r); const std::string st = r.s(); const int j = r.i(); const double w = r.d(), ph = r.d(); const Vec3 dir = r.v(), fwd = r.v(), tgt = r.v(); const double tw = r.d(); r.eq();
			applyLegStrikePose(P, st, j, w, ph, dir, fwd, [&] { return tgt; }, std::isnan(tw) ? std::nullopt : std::optional<double>(tw));
			checkPose(r, P, "leg strike " + st + " "); poses++;
		} else if (op == "H") {
			BodyPose P = readPose(r); std::string st = r.s(); if (st == "-") st.clear(); const int j = r.i(); const double w = r.d(); const Vec3 dir = r.v(); const bool tied = r.i() == 1; r.eq();
			applyHandStrikeTorsoPose(P, st, j, w, dir, tied); checkPose(r, P, "hand torso " + st + " "); poses++;
		} else if (op == "A") {
			const std::string st = r.s(); const int j = r.i(); const double w = r.d(), pr = r.d(); const Vec3 dir = r.v(), sh = r.v(), e0 = r.v(), l0 = r.v(), tgt = r.v(); r.eq();
			const ArmPath a = armStrikeTrajectory(st, j, w, pr, dir, sh, e0, l0, tgt);
			r.nearV(a.end, r.v(), "arm end " + st); r.nearV(a.elbow, r.v(), "arm elbow " + st);
		} else if (op == "S") { BodyPose P = readPose(r); const double t = r.d(); r.eq(); alignLeadStance(P, t); checkPose(r, P, "lead stance "); poses++; }
		else if (op == "C") { BodyPose P = readPose(r); const int j = r.i(); const Vec3 d = r.v(), fwd = r.v(); r.eq(); applyLegCheckPose(P, j, d, fwd); checkPose(r, P, "leg check "); poses++; }
		else if (op == "R") {
			BodyPose P = readPose(r); const Vec3 dir = r.v(); const Vec3 g[2] = {r.v(), r.v()}; const double cf = r.d(), ma = r.d(); r.eq();
			r.near(leanIntoReach(P, dir, g, cf, ma), r.d(), "lean angle"); checkPose(r, P, "lean "); poses++;
		} else if (op == "K") { const Vec3 hip = r.v(), old = r.v(), tg = r.v(), d = r.v(); const double w = r.d(); r.eq(); const KneePath k = kneeTrajectory(hip, old, tg, d, w); r.nearV(k.knee, r.v(), "knee"); r.nearV(k.ankle, r.v(), "ankle"); }
		else if (op == "M") { const Vec3 a = r.v(), b = r.v(); const double rad = r.d(), cl = r.d(); r.eq(); const CombatVector m = defensiveMove(a, b, rad, cl); r.near(m.x, r.d(), "defensiveMove"); r.near(m.z, r.d(), "defensiveMove"); }
		else if (op == "G") { const Vec3 hd = r.v(), ab = r.v(), d = r.v(); const int side = r.i(); std::string inc = r.s(); if (inc == "-") inc.clear(); r.eq(); r.nearV(guardGoal(hd, ab, d, side, inc), r.v(), "guardGoal"); }
		else if (op == "I") {
			const Vec3 b0 = r.v(), a0 = r.v(); const double ht = r.d(); const Vec3 c = r.v(); const double rad = r.d(); r.eq();
			const bool got = guardInterception({b0, {}}, {a0, {}}, ht, {{"a", c, rad}});
			if (got != (r.i() == 1)) r.fail("guardInterception");
		} else r.fail("unknown op " + op);
	}
	CHECK(poses > 300);
}
