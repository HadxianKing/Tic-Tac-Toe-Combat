// Replays traces recorded from the web game's own code (unreal/tools/golden.mts)
// through the C++ port and checks every value matches.
#include "testkit.h"
#include "TTTCGrapple.h"
#include "TTTCArena.h"
#include "TTTCCamera.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
struct Reader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0;
	explicit Reader(const char* name) : f(std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); return t == "nan" ? std::nan("") : std::stod(t); }
	int i() { return std::stoi(s()); }
	bool b() { return s() == "1"; }
	Vec3 v() { double x = d(), y = d(); return {x, y, d()}; }
	void eq() { std::string t = s(); if (t != "=") throw TestFailure{"bad trace line " + std::to_string(lineNo)}; }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{what + " at golden line " + std::to_string(lineNo) + ": " + line.substr(0, 160)}; }
	void near(double got, double want, const char* what) {
		double tol = 1e-9 + 1e-9 * std::abs(want);
		if (!(std::abs(got - want) <= tol) && !(std::isnan(got) && std::isnan(want))) fail(std::string(what) + " got " + std::to_string(got) + " want " + std::to_string(want) + " diff " + std::to_string((got - want) * 1e9) + "e-9");
	}
	void nearV(const Vec3& g, const Vec3& w, const char* what) { near(g.x, w.x, what); near(g.y, w.y, what); near(g.z, w.z, what); }
	template <class A, class B> void same(const A& got, const B& want, const char* what) { if (!(got == want)) fail(what); }
};
IntentFlags intent(Reader& r) { IntentFlags f; f.down = r.b(); f.up = r.b(); f.striking = r.b(); f.away = r.b(); f.groundDefense = (GroundDefense)r.i(); return f; }
}

TEST("golden: grapple state machine matches the web game step by step") {
	Reader r("grapple.txt"); Grapple g; int steps = 0;
	Grapple::seed = 0x2f6b1d;
	while (r.next()) {
		std::string op = r.s(); bool ret = false;
		if (op == "case") { g = Grapple(); continue; }
		if (op == "F") g.forceTakedown(r.i());
		else if (op == "A") g.setAdvanced(r.i() ? AdvancedGround::KneeOnBelly : AdvancedGround::Mount);
		else if (op == "H") g.noteBottomHit();
		else if (op == "R") g.startRear(r.i());
		else if (op == "M") g.matReturn();
		else if (op == "S") { double dt = r.d(); bool close = r.b(), tied = r.b(); IntentFlags a = intent(r), b = intent(r); ret = g.updateStanding(dt, close, {a, b}, tied); }
		else if (op == "U") { double dt = r.d(); bool dmg = r.b(); double wall = r.d(); bool pas = r.b(); IntentFlags a = intent(r), b = intent(r); ret = g.updateGround(dt, {a, b}, dmg, wall, pas); }
		else r.fail("unknown op");
		r.next(); r.eq();
		r.same(ret, r.b(), "return"); r.same(g.top, r.i(), "top"); r.same(g.stage, r.i(), "stage");
		r.near(g.progress, r.d(), "progress"); r.near(g.sweep, r.d(), "sweep"); r.near(g.shot[0], r.d(), "shot0"); r.near(g.shot[1], r.d(), "shot1");
		r.near(g.quiet, r.d(), "quiet"); r.near(g.transition, r.d(), "transition"); r.near(g.cooldown, r.d(), "cooldown"); r.near(g.passive, r.d(), "passive");
		r.near(g.contested, r.d(), "contested"); r.near(g.regress, r.d(), "regress"); r.same(g.side, r.i(), "side"); r.same(g.hitOpening, r.b(), "hitOpening");
		r.same((int)g.defense, r.i(), "defense"); std::string pos = g.position(); r.same(pos.empty() ? std::string("-") : pos, r.s(), "position");
		r.near(g.damageScale(0), r.d(), "damage0"); r.near(g.damageScale(1), r.d(), "damage1"); r.same(g.canStrike(0), r.b(), "canStrike0"); r.same(g.canStrike(1), r.b(), "canStrike1");
		std::string last = g.last; for (auto& c : last) if (c == ' ') c = '_';
		r.same("\"" + last + "\"", r.s(), "last");
		steps++;
	}
	CHECK(steps > 1000);
}

TEST("golden: shared wrestling arbitration matches the web game") {
	Reader r("wrestling.txt"); int n = 0;
	while (r.next()) {
		double dt = r.d(); std::array<double, 2> p{r.d(), r.d()}; bool tied = r.b(), close = r.b();
		std::array<IntentFlags, 2> it; for (auto& f : it) { f.down = r.b(); f.up = r.b(); f.striking = r.b(); f.away = r.b(); }
		std::array<double, 2> w{r.d(), r.d()}; bool al = r.b(); r.eq();
		auto res = wrestlingStep(dt, p, tied, close, it, w, al);
		r.near(res.shot[0], r.d(), "shot0"); r.near(res.shot[1], r.d(), "shot1"); r.same(res.winner, r.i(), "winner"); r.same(res.stalemate, r.b(), "stalemate"); n++;
	}
	CHECK(n == 1500);
}

TEST("golden: match scoring, lives, teams and standings match the web game") {
	Reader r("arena.txt"); std::optional<ArenaMatch> m; int n = 0;
	while (r.next()) {
		std::string op = r.s();
		if (op == "case") { int c = r.i(), l = r.i(); bool t = r.b(); m.emplace(c, l, t); continue; }
		if (op == "T") m->finishByTime();
		else { int at = r.i(), k = r.i(); std::vector<int> ids(k); for (auto& x : ids) x = r.i(); m->downMany(ids, at); }
		r.next(); r.eq();
		r.same(m->done, r.b(), "done"); std::string w = r.s(); r.same(m->winner ? std::to_string(*m->winner) : std::string("-"), w, "winner");
		for (int i = 0; i < m->count; i++) r.same(m->knockdowns[i], r.i(), "knockdowns");
		for (int i = 0; i < m->count; i++) r.same(m->scored[i], r.i(), "scored");
		for (int i = 0; i < m->count; i++) r.same((bool)m->eliminated[i], r.b(), "eliminated");
		auto st = m->standings(); for (int i = 0; i < m->count; i++) r.same(st[i].fighter, r.i(), "standings order");
		n++;
	}
	CHECK(n > 1000);
}

TEST("golden: referee movement, target queue and clearing match the web game") {
	Reader r("referee.txt"); RefereePolicy ref; int N = 0; double radius = 0; int n = 0;
	while (r.next()) {
		std::string first = r.s();
		if (first == "case") { ref = RefereePolicy(); N = r.i(); radius = r.d(); if (r.b()) ref.view = r.v(); continue; }
		double dt = std::stod(first); std::vector<Vec3> p(N); for (auto& v : p) v = r.v();
		std::vector<bool> down(N), el(N); for (int i = 0; i < N; i++) down[i] = r.b(); for (int i = 0; i < N; i++) el[i] = r.b();
		std::vector<double> hp(N); for (auto& h : hp) h = r.d(); int rn = r.i(); std::vector<double> rec(rn); for (auto& x : rec) x = r.d();
		r.eq(); ref.update(dt, p, down, radius, el, hp, rec);
		r.nearV(ref.position, r.v(), "position"); r.same(ref.target, r.i(), "target"); r.same(ref.waving, r.b(), "waving"); r.near(ref.arrivalTime, r.d(), "arrival"); n++;
	}
	CHECK(n > 2000);
}

TEST("golden: clearance path and post-KO roam target match the web game") {
	Reader r("clearance.txt"); int n = 0;
	while (r.next()) {
		std::string op = r.s();
		if (op == "C") {
			Vec3 self = r.v(), pr = r.v(), of = r.v(); double radius = r.d(); int k = r.i(); std::vector<Vec3> o(k); for (auto& v : o) v = r.v(); r.eq();
			r.nearV(clearanceDirection(self, pr, of, radius, o), r.v(), "clearance");
		} else {
			int N = r.i(); std::vector<bool> live(N); for (int i = 0; i < N; i++) live[i] = r.b();
			std::vector<int> tm; bool hasT = r.b(); if (hasT) { tm.resize(N); for (auto& t : tm) t = r.i(); }
			int i = r.i(); double roll = r.d(); bool ar = r.b(); int w = r.i(); r.eq();
			std::vector<Vec3> pos(N); r.same(selectRoamTarget(i, pos, live, hasT ? &tm : nullptr, roll, ar, w), r.i(), "roam");
		}
		n++;
	}
	CHECK(n == 1600);
}

TEST("golden: camera views, screen-relative stick and clinch side match the web game") {
	Reader r("camera.txt"); int n = 0;
	while (r.next()) {
		std::string op = r.s();
		if (op == "M") {
			Vec3 p = r.v(), o = r.v(); double fb = r.d(), cur = r.d(), goal = r.d(), dt = r.d(); Input2 in{r.d(), r.d()}; double az = r.d();
			bool cin = r.b(), locked = r.b(); int side = r.i(); double anchor = r.d(); int prev = r.i(); std::string g = r.s(); bool top = r.b(); Vec3 fw = r.v(); bool tied = r.b(); int lock = r.i(); r.eq();
			r.near(combatAzimuth(p, o, fb), r.d(), "combatAzimuth"); r.near(smoothAzimuth(cur, goal, dt), r.d(), "smoothAzimuth"); r.nearV(cameraDirection(az), r.v(), "cameraDirection");
			Input2 sm = screenMovement(in, az); r.near(sm.x, r.d(), "screen.x"); r.near(sm.z, r.d(), "screen.z");
			r.same(sideForView(cur, goal), r.i(), "sideForView"); r.same(clinchSideForView(cur, goal, prev), r.i(), "clinchSideForView");
			r.near(followGoal(cur, cin, locked, side, anchor), r.d(), "followGoal"); r.near(trackingYaw(cur, goal, dt, cin), r.d(), "trackingYaw");
			Input2 cl = clinchScreenMovement(in, p, o, side); r.near(cl.x, r.d(), "clinch.x"); r.near(cl.z, r.d(), "clinch.z");
			Input2 cm = combatMovement(in, p, o, tied, az, lock); r.near(cm.x, r.d(), "combat.x"); r.near(cm.z, r.d(), "combat.z");
			Input2 gm = groundScreenMovement(in, fw, top, g, az, lock); r.near(gm.x, r.d(), "ground.x"); r.near(gm.z, r.d(), "ground.z");
		} else if (op == "F") {
			int k = r.i(); std::vector<Vec3> pts(k); for (auto& v : pts) v = r.v(); double asp = r.d(), fov = r.d(); Vec3 dir = r.v(); double mar = r.d(); r.eq();
			Frame f = combatFrame(pts, asp, fov, dir, mar); r.nearV(f.center, r.v(), "frame.center"); r.near(f.distance, r.d(), "frame.distance");
		} else {
			FighterEye e; e.position = r.v(); e.rotation = {r.d(), r.d(), r.d(), r.d()}; e.fallback = r.v(); e.hasTarget = r.b(); if (e.hasTarget) e.target = r.v(); r.eq();
			EyeView v = fighterEyeView(e); r.nearV(v.eye, r.v(), "eye"); r.nearV(v.direction, r.v(), "direction"); r.nearV(v.focus, r.v(), "focus");
		}
		n++;
	}
	CHECK(n == 2100);
}

#include "TTTCActions.h"
TEST("golden: buttons, stick, gestures and clinch entry match the web game") {
	Reader r("actions.txt"); Actions A; int n = 0;
	auto opt = [](const std::string& s) { return s == "-" ? std::string() : s; };
	while (r.next()) {
		std::string op = r.s();
		if (op == "V") {
			double x = r.d(), y = r.d(), dead = r.d(); std::string a = r.s(); bool close = r.b(), cl = r.b(); std::string g = r.s(); bool h = r.b(); double ts = r.d(); r.eq();
			Stick sv = stickVector(x, y, dead); r.near(sv.x, r.d(), "stick.x"); r.near(sv.z, r.d(), "stick.z");
			r.same(stickGesture(x, y), r.s(), "stickGesture"); r.same(attackGesture(x, y, ts), r.s(), "attackGesture"); r.same(contextualStrike(a, close, cl, g, h), r.s(), "contextualStrike");
			n++; continue;
		}
		if (op == "case") { A = Actions(); continue; }
		if (op == "P") { std::string a = r.s(), g = r.s(); bool h = r.b(); std::string ov = opt(r.s()); A.press(a, g, h, ov); }
		else if (op == "U") { double dt = r.d(), gap = r.d(); bool st = r.b(), cs = r.b(), pr = r.b(); A.update(dt, gap, st, cs, pr); }
		r.next(); if (r.line == "K") { A.noteHighKickContact(); r.next(); }
		r.eq();
		r.same(A.mode, r.s(), "mode"); r.same(A.punch, opt(r.s()), "punch"); r.same(A.queued, opt(r.s()), "queued");
		r.near(A.time, r.d(), "time"); r.near(A.modeTime, r.d(), "modeTime"); r.same(A.close, r.b(), "close"); r.same(A.clinchRange, r.s(), "clinchRange");
		r.same(A.extending, r.b(), "extending"); std::string last = A.last; for (auto& c : last) if (c == ' ') c = '_'; r.same("\"" + last + "\"", r.s(), "last");
		r.same(A.count, r.i(), "count"); r.near(A.duration(), r.d(), "duration"); r.near(A.envelope(), r.d(), "envelope"); r.near(A.highKickTurnWeight(), r.d(), "turnWeight");
		n++;
	}
	CHECK(n > 10000);
}

#include "TTTCGrapplePoses.h"
TEST("golden: paired ground positions and pose blending match the web game (grapple-poses.ts)") {
	static const char* const NAMES[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "leftForearm", "leftGlove", "rightUpperArm", "rightForearm", "rightGlove",
		"leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot"};
	Reader r("grapple-poses.txt"); int n = 0; BodyPose lastBase, lastOut;
	auto readPose = [&]() { BodyPose P; for (const char* k : NAMES) { JointPose J; J.p = r.v(); J.q = {r.d(), r.d(), r.d(), r.d()}; P[k] = J; } return P; };
	auto checkPose = [&](const BodyPose& got) {
		for (const char* k : NAMES) {
			const JointPose& g = got.at(k); r.nearV(g.p, r.v(), k);
			Quat w{r.d(), r.d(), r.d(), r.d()};
			// q and -q are the same rotation
			double dot = g.q.x * w.x + g.q.y * w.y + g.q.z * w.z + g.q.w * w.w; if (dot < 0) w = {-w.x, -w.y, -w.z, -w.w};
			r.near(g.q.x, w.x, k); r.near(g.q.y, w.y, k); r.near(g.q.z, w.z, k); r.near(g.q.w, w.w, k);
		}
	};
	while (r.next()) {
		std::string op = r.s();
		if (op == "G") {
			BodyPose base = readPose(); Vec3 anchor = r.v(), fw = r.v(); int stage = r.i(); bool top = r.b(); double strike = r.d(); int hand = r.i();
			std::optional<BodyPose> tg; if (r.b()) tg = readPose();
			double crawl = r.d(); bool knee = r.b(); int side = r.i(); bool elbow = r.b(); r.eq();
			lastOut = grapplePose(base, anchor, fw, stage, top, strike, hand, tg ? &*tg : nullptr, crawl, knee, side, elbow);
			lastBase = base; checkPose(lastOut);
		} else { double t = r.d(); r.eq(); checkPose(blendPose(lastBase, lastOut, t)); }
		n++;
	}
	CHECK(n == 500);
}

#include "TTTCRecovery.h"
TEST("golden: get-up key poses and timing match the web game (recovery.ts)") {
	static const char* const NAMES[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "leftForearm", "leftGlove", "rightUpperArm", "rightForearm", "rightGlove",
		"leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot"};
	Reader r("recovery.txt"); int n = 0; BodyPose start; std::vector<BodyPose> frames;
	auto readPose = [&]() { BodyPose P; for (const char* k : NAMES) { JointPose J; J.p = r.v(); J.q = {r.d(), r.d(), r.d(), r.d()}; P[k] = J; } return P; };
	auto checkPose = [&](const BodyPose& got) {
		for (const char* k : NAMES) {
			const JointPose& g = got.at(k); r.nearV(g.p, r.v(), k); Quat w{r.d(), r.d(), r.d(), r.d()};
			if (g.q.x * w.x + g.q.y * w.y + g.q.z * w.z + g.q.w * w.w < 0) w = {-w.x, -w.y, -w.z, -w.w};
			r.near(g.q.x, w.x, k); r.near(g.q.y, w.y, k); r.near(g.q.z, w.z, k); r.near(g.q.w, w.w, k);
		}
	};
	while (r.next()) {
		if (r.s() == "F") { BodyPose st = readPose(); start = readPose(); Vec3 fw = r.v(); r.eq(); frames = recoveryFrames(st, fw); for (auto& f : frames) checkPose(f); }
		else { double e = r.d(); r.eq(); std::string stg = recoveryStage(e); for (auto& c : stg) if (c == ' ') c = '_'; r.same("\"" + stg + "\"", r.s(), "stage"); checkPose(recoveryPose(start, frames, e)); }
		n++;
	}
	CHECK(n == 480);
}

#include "TTTCBodyVolumes.h"
TEST("golden: overlap alarm, mat depth and the ground pair resolvers match the web game (body-volumes.ts)") {
	static const char* const NAMES[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "leftForearm", "leftGlove", "rightUpperArm", "rightForearm", "rightGlove",
		"leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot"};
	Reader r("body-volumes.txt"); int n = 0, fixes = 0;
	auto readPose = [&]() { BodyPose P; for (const char* k : NAMES) { JointPose J; J.p = r.v(); J.q = {r.d(), r.d(), r.d(), r.d()}; P[k] = J; } return P; };
	auto checkPose = [&](const BodyPose& got) {
		for (const char* k : NAMES) {
			const JointPose& g = got.at(k); r.nearV(g.p, r.v(), k); Quat w{r.d(), r.d(), r.d(), r.d()};
			if (g.q.x * w.x + g.q.y * w.y + g.q.z * w.z + g.q.w * w.w < 0) w = {-w.x, -w.y, -w.z, -w.w};
			r.near(g.q.x, w.x, k); r.near(g.q.y, w.y, k); r.near(g.q.z, w.z, k); r.near(g.q.w, w.w, k);
		}
	};
	auto checkO = [&](const std::vector<Overlap>& got) {
		r.same((int)got.size(), r.i(), "overlap count");
		for (const Overlap& o : got) { r.same(o.part, r.s(), "overlap part"); r.same(o.into, r.s(), "overlap into"); r.near(o.depth, r.d(), "overlap depth"); }
	};
	while (r.next()) {
		r.s(); BodyPose A = readPose(), B = readPose(); Vec3 fw = r.v(); r.eq();
		checkO(overlaps(A, B)); checkO(overlaps(B, A)); MatDepth m = matDepth(A); r.near(m.depth, r.d(), "mat"); r.same(m.part.empty() ? std::string("-") : m.part, r.s(), "mat part");
		checkO(selfOverlaps(B));
		r.next(); r.eq();
		int cnt = settlePair(A, B, fw); r.same(cnt, r.i(), "settle count"); fixes += cnt;
		Vec3 an = r.v(); double cap = r.d(); std::vector<BodyPose*> poses{&A, &B};
		r.near(keepInsideCage(poses, an, cap), r.d(), "cage slide"); r.nearV(an, r.v(), "cage anchor");
		checkPose(A); checkPose(B);
		n++;
	}
	CHECK(n == 160); CHECK(fixes > 100);
}

#include "TTTCCombos.h"
TEST("golden: combos (gestures, matching, planning) and clinch grips match the web game") {
	Reader r("combos-grips.txt"); int n = 0; std::vector<Combo> combos; GestureHistory h; GripBook gb(2);
	auto readCombo = [&]() { Combo c; c.id = r.s(); c.button = r.s(); c.relative = r.b(); int nd = r.i(); for (int i = 0; i < nd; i++) c.directions.push_back(r.s()); int ns = r.i(); for (int i = 0; i < ns; i++) c.steps.push_back(r.s()); return c; };
	while (r.next()) {
		std::string op = r.s();
		if (op == "S") {
			double x = r.d(), z = r.d(); ComboContext ctx; ctx.ground = r.b(); ctx.top = r.b(); ctx.tied = r.b(); ctx.close = r.b(); ctx.gap = r.d();
			std::string st = r.s(), m = r.s(); bool gnd = r.b(), cg = r.b(); Combo A = readCombo(), B = readCombo(); r.eq();
			std::string sec = sector(x, z); r.same(sec.empty() ? std::string("-") : sec, r.s(), "sector"); r.same(validDirections(A.directions), r.b(), "validDirections");
			r.same(planComboStep(st, ctx), r.s(), "plan"); r.same(sequenceStrikeAllowed(st, m, gnd, cg), r.b(), "strikeAllowed");
			r.same(sameTrigger(A, B), r.b(), "same"); r.same(overlappingTrigger(A, B), r.b(), "overlap"); r.same(validCombo(A), r.b(), "validCombo");
		} else if (op == "case") {
			int k = r.i(); combos.clear(); for (int i = 0; i < k; i++) combos.push_back(readCombo()); h = GestureHistory(); continue;
		} else if (op == "H") {
			double x = r.d(), z = r.d(), t = r.d(); std::string a = r.s(); int f = r.i(); r.eq(); h.update(x, z, t);
			auto seq = h.sequence(); r.same((int)seq.size(), r.i(), "seq len"); for (auto& d : seq) r.same(d, r.s(), "seq");
			const Combo* m = h.match(a, t, combos, f); r.same(m ? (int)(m - combos.data()) : -1, r.i(), "match");
		} else if (op == "T") {
			std::string g = r.s(); bool o = r.b(); Landmarks l; l.head = r.v(); l.neck = r.v(); l.chest = r.v(); l.abdomen = r.v(); l.leftWrist = r.v(); l.rightWrist = r.v(); l.leftBiceps = r.v(); l.rightBiceps = r.v();
			Vec3 d = r.v(); int lead = r.i(); Vec3 el = r.v(), fo = r.v(); double gap = r.d(); std::string sk = r.s(), stk = r.s(); r.eq();
			auto t1 = gripTargets(g, o, l, d, lead), t2 = rangedGripTargets(g, o, l, el, fo, d, gap, lead);
			for (auto& v : t1) r.nearV(v, r.v(), "gripTargets"); for (auto& v : t2) r.nearV(v, r.v(), "rangedGripTargets");
			r.same(styleGrip(sk), r.s(), "styleGrip"); r.near(retreatWindow(g, lead, 1 - lead), r.d(), "retreatWindow");
			r.same(maintainedGripStrikeAllowed(g, o, stk), r.b(), "strike allowed"); r.near(holderExitWindow(g, o), r.d(), "exit");
		} else if (op == "book") { gb = GripBook(2); continue; }
		else {
			int i = r.i(); std::string g = r.s(); bool rs = r.b(); r.eq(); int ret = 0;
			if (rs) gb.reset(i); else ret = gb.choose(i, g) ? 1 : 0;
			r.same(ret, r.i(), "choose"); r.near(gb.retreat(0, 1), r.d(), "retreat01"); r.near(gb.retreat(1, 0), r.d(), "retreat10");
			auto res = gb.resolution(0, 1); r.same(res.owner, r.i(), "owner"); r.same(res.grip, r.s(), "grip"); r.same(res.kind, r.s(), "kind");
		}
		n++;
	}
	CHECK(n > 10000);
}
