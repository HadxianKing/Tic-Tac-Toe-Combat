#include <cmath>
// crowd.ts (TTTCCrowd), the live game's fight engine: whole matches replayed tick by
// tick from runs recorded headless from the web code (unreal/tools/golden-crowd.mts).
// Debugging: CROWD_ALL=1 lists up to 80 differences instead of stopping at the first;
// CROWD_FILE=path replays another recording; CROWD_EXACT=1 demands equal bits (with a
// recording written at 17 digits, the port matches the web bit for bit).
#include "testkit.h"
#include "TTTCCrowd.h"
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
struct GReader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0; std::string scenario;
	explicit GReader(const char* name) : f(std::getenv("CROWD_FILE") ? std::string(std::getenv("CROWD_FILE")) : std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); if (t == "nan") return std::nan(""); if (t == "inf") return INFINITY; if (t == "-inf") return -INFINITY; return std::stod(t); }
	int i() { return std::stoi(s()); }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{scenario + ": " + what + " at golden line " + std::to_string(lineNo)}; }
	int soft = 0;
	void near(double got, double want, const std::string& what) {
		const bool exact = std::getenv("CROWD_EXACT") != nullptr;
		if ((exact ? got != want : !(std::abs(got - want) <= 1e-9 + 1e-9 * std::abs(want))) && !(std::isnan(got) && std::isnan(want))) {
			if (std::getenv("CROWD_ALL") && soft++ < 80) { std::fprintf(stderr, "MISMATCH %s got %.12g want %.12g\n", what.c_str(), got, want); return; }
			fail(what + " got " + std::to_string(got) + " want " + std::to_string(want));
		}
	}
	void same(int got, int want, const std::string& what) { if (got != want) fail(what + " got " + std::to_string(got) + " want " + std::to_string(want)); }
};
const char* ORDER[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove", "leftThigh", "rightThigh", "leftShin", "rightShin", "leftFoot", "rightFoot"};
const std::vector<std::string> SKINS = {"classic", "boxer", "muay-thai", "kickboxer", "bjj", "wrestler", "topknot", "undercut", "chinstrap", "mustache", "hadxian"};
std::string jsonish(const std::string& v) { std::string o = "\""; for (char c : v) o += c == ' ' ? '_' : c == '"' ? '\'' : c; return o + "\""; }
}

void loadCelebrationsForTests();  // celebration_tests.cpp

TEST("golden: whole matches of the live game's fight engine replay tick for tick (crowd.ts): duels, clinch, ground game, crowds, referee, arcade blast, teams") {
	loadCelebrationsForTests();  // the live game loads its motion files before a match
	GReader r("crowd.txt");
	std::unique_ptr<Crowd> C; int scenarios = 0, ticks = 0, poses = 0;
	std::vector<std::string> failures; bool skipping = false;
	while (r.next()) {
		const std::string op = r.s();
		if (skipping && op != "S") continue;
		skipping = false;
		try {
		if (op == "S") {
			r.scenario = r.s(); const int count = r.i(); const std::string mode = r.s(); r.i();
			CrowdOptions o; const std::string size = r.s(); o.size = size == "small" ? ArenaSize::Small : size == "large" ? ArenaSize::Large : ArenaSize::Medium;
			o.lives = r.i(); o.teams = r.i() == 1; o.referee = r.i() == 1; o.arcadeReferee = r.i() == 1; o.watch = r.i() == 1; o.refHunt = r.i() == 1; o.duration = r.d(); o.celebrate = r.i() == 1;
			for (int k = 0; k <= count; k++) { CrowdSlot sl; sl.skin = r.s(); sl.toughness = r.d(); o.roster.push_back(sl); o.toughness.push_back(sl.toughness); }
			Grapple::seed = 0x2f6b3c1d;
			C = std::make_unique<Crowd>(count, o.roster[1].skin, o.roster[0].skin, SKINS, mode, o); scenarios++;
		} else if (op == "T") {
			Stick in{r.d(), r.d()}; const std::string gesture = r.s(), acts = r.s(); r.s();
			if (acts != "-") { std::istringstream as(acts); std::string a; while (std::getline(as, a, ',')) {
				const size_t c1 = a.find(':'), c2 = a.find(':', c1 + 1); C->action(a.substr(0, c1), a.substr(c1 + 1, c2 - c1 - 1), a.substr(c2 + 1) == "1"); } }
			C->step(in, gesture); ticks++;
			const std::string t = std::to_string(ticks);
			r.same(C->ticks, r.i(), "ticks"); r.same(C->playerTarget, r.i(), "playerTarget"); r.same(C->arenaTakedowns, r.i(), "takedowns");
			int kds = 0; for (int k : C->koCount) kds += k; r.same(kds, r.i(), "knockdowns"); r.same(C->hits, r.i(), "hits"); r.same(C->refHits, r.i(), "refHits");
			r.same(C->rearEntries, r.i(), "rearEntries"); r.same(C->groundPairs(), r.i(), "groundPairs"); r.same(C->activeTies(), r.i(), "activeTies");
			r.same(C->match.done, r.i(), "done");
			{ const std::string want = r.s(); if (jsonish(C->last) != want) r.fail("last got " + jsonish(C->last) + " want " + want); }
			for (int k = 0; k < C->count(); k++) {
				const VendorFighter& f = C->fighters[k]; const std::string who = " fighter " + std::to_string(k) + " tick " + t;
				r.near(f.rootPosition.x, r.d(), "root x" + who); r.near(f.rootPosition.z, r.d(), "root z" + who); r.near(f.facingAngle, r.d(), "facing" + who);
				r.near(C->health[k], r.d(), "health" + who); r.same(C->targets[k], r.i(), "target" + who); r.same(C->ties[k], r.i(), "tie" + who);
			}
			if (r.i() == 1) {
				for (int k = 0; k < C->count(); k++) for (const char* nm : ORDER) {
					const JointPose& j = C->fighters[k].currentPoseTarget.at(nm); const std::string who = std::string(" ") + nm + " fighter " + std::to_string(k) + " tick " + t;
					r.near(j.p.x, r.d(), "pose" + who); r.near(j.p.y, r.d(), "pose" + who); r.near(j.p.z, r.d(), "pose" + who);
					r.near(j.q.x, r.d(), "quat" + who); r.near(j.q.y, r.d(), "quat" + who); r.near(j.q.z, r.d(), "quat" + who); r.near(j.q.w, r.d(), "quat" + who);
				}
				// The camera's body points are a set: the web lists them in each pose object's key order.
				std::vector<Vec3> pts = C->bodyPoints(); r.same(static_cast<int>(pts.size()), r.i(), "body points tick " + t);
				std::vector<Vec3> want(pts.size()); for (Vec3& w : want) { const double x = r.d(), y = r.d(); w = Vec3(x, y, r.d()); }
				// Sort on values rounded to 1e-8, so a mirrored pair whose x and y tie (a symmetric celebration) sorts the same way
				// on both sides even though the recorded trace rounds to 12 digits.
				auto key = [](double v) { return std::llround(v * 1e8); };
				auto less = [&](const Vec3& a, const Vec3& b) { return key(a.x) != key(b.x) ? key(a.x) < key(b.x) : key(a.y) != key(b.y) ? key(a.y) < key(b.y) : a.z < b.z; };
				std::sort(pts.begin(), pts.end(), less); std::sort(want.begin(), want.end(), less);
				for (size_t k = 0; k < pts.size(); k++) { r.near(pts[k].x, want[k].x, "body point tick " + t); r.near(pts[k].y, want[k].y, "body point tick " + t); r.near(pts[k].z, want[k].z, "body point tick " + t); }
				poses++;
			} else { r.s(); r.i(); }
		} else r.fail("unknown op " + op);
		} catch (const TestFailure& e) { failures.push_back(e.what); skipping = true; }
	}
	for (const auto& f : failures) std::fprintf(stderr, "     %s\n", f.c_str());
	CHECK(failures.empty());
	CHECK(scenarios == 14 && ticks == 9000 && poses == 900);
}
