// clinch-motion.ts, melee-contact.ts, official-contact.ts and referee-blast.ts
// (TTTCClinchMotion, TTTCContacts), replayed from traces recorded from the web
// game's own code (unreal/tools/golden-crowdparts.mts).
#include "testkit.h"
#include "TTTCClinchMotion.h"
#include "TTTCContacts.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
struct PReader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0;
	explicit PReader(const char* name) : f(std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); if (t == "nan" || t == "-") return std::nan(""); if (t == "inf") return INFINITY; if (t == "-inf") return -INFINITY; return std::stod(t); }
	int i() { return std::stoi(s()); }
	Vec3 v() { double x = d(), y = d(); return {x, y, d()}; }
	void eq() { if (s() != "=") fail("bad trace line"); }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{what + " at golden line " + std::to_string(lineNo) + ": " + line.substr(0, 80)}; }
	void near(double got, double want, const std::string& what) { if (!(std::abs(got - want) <= 1e-9 + 1e-9 * std::abs(want)) && !(std::isnan(got) && std::isnan(want))) fail(what + " got " + std::to_string(got) + " want " + std::to_string(want)); }
	void nearV(const Vec3& g, const Vec3& w, const std::string& what) { near(g.x, w.x, what); near(g.y, w.y, what); near(g.z, w.z, what); }
	// zone names may hold spaces ("left thigh", "referee head"): read words until a number.
	std::string zone() { std::string z = s(); std::streampos at = ss.tellg(); std::string t; while (ss >> t && !t.empty() && (std::isalpha(static_cast<unsigned char>(t[0])))) { z += " " + t; at = ss.tellg(); } ss.clear(); ss.seekg(at); return z; }
	void contact(const Contact& c, const std::string& what) {
		const bool want = i() == 1; if (c.hit != want) fail(what + " hit");
		if (want) { if (c.zone != zone()) fail(what + " zone " + c.zone); near(c.distance, d(), what + " distance"); near(c.time, d(), what + " time"); }
	}
};
const char* PARTS[8] = {"pelvis", "abdomen", "chest", "head", "leftThigh", "rightThigh", "leftShin", "rightShin"};
}

TEST("golden: the web game's clinch coupling, clinch contest, rear entry, body hit lanes, referee contact and referee blast match") {
	PReader r("crowdparts.txt");
	ClinchContest C; Vec3 ax; double e0 = 0, e1 = 0;
	RefereeBlast B(0); std::vector<double> maxHP, health; int N = 0; std::vector<Vec3> pos;
	int counts[8] = {0};
	while (r.next()) {
		const std::string op = r.s();
		if (op == "K") {
			Motion a{r.d(), r.d()}, b{r.d(), r.d()}; const Vec3 axis = r.v(); r.eq(); const CoupledClinch o = coupleClinch(a, b, axis);
			r.near(o.red.x, r.d(), "couple red"); r.near(o.red.z, r.d(), "couple red"); r.near(o.blue.x, r.d(), "couple blue"); r.near(o.blue.z, r.d(), "couple blue");
			r.near(o.rotation, r.d(), "couple rotation"); r.near(o.translation, r.d(), "couple translation"); if (o.interaction != r.s()) r.fail("interaction " + o.interaction); counts[0]++;
		} else if (op == "P") { const double t = r.d(); r.eq(); r.near(strikePhase(t), r.d(), "strikePhase"); }
		else if (op == "C") { C = ClinchContest(); ax = r.v(); e0 = r.d(); e1 = r.d(); }
		else if (op == "c") {
			const double dt = r.d(); Motion a{r.d(), r.d()}, b{r.d(), r.d()}; const bool ext = r.i() == 1, blk = r.i() == 1; r.eq();
			const ContestStep o = C.step(dt, a, b, ax, ext, blk, e0, e1);
			if (o.release != (r.i() == 1)) r.fail("contest release"); if (o.drive != r.i()) r.fail("contest drive");
			r.near(C.retreat, r.d(), "retreat"); r.near(C.follow, r.d(), "follow"); r.near(C.angle, r.d(), "angle"); if (C.leader != r.i()) r.fail("leader");
			if (C.changed != (r.i() == 1)) r.fail("changed"); r.near(C.drive, r.d(), "drive"); counts[1]++;
		} else if (op == "R") { const Vec3 a = r.v(), v = r.v(), f = r.v(); r.eq(); if (rearApproach(a, v, f) != (r.i() == 1)) r.fail("rearApproach"); counts[2]++; }
		else if (op == "B") {
			BodyPose P; for (const char* p : PARTS) P[p] = JointPose{r.v(), Quat()};
			const Vec3 pt = r.v(); std::string pv = r.s(); Sample prev; bool hasPrev = pv != "-";
			if (hasPrev) { const double x = std::stod(pv), y = r.d(); prev.point = Vec3(x, y, r.d()); }
			std::string st = r.s(); if (st == "-") st.clear(); const bool gr = r.i() == 1; r.eq();
			const BodyContact o = contactAgainstBody(pt, P, hasPrev ? &prev : nullptr, .105, st, gr);
			if (static_cast<int>(o.sample.targets.size()) != r.i()) r.fail("target count " + st);
			for (const ContactTarget& t : o.sample.targets) { if (t.zone != r.zone()) r.fail("target zone " + t.zone); r.nearV(t.center, r.v(), "target center"); r.near(t.radius, r.d(), "target radius"); }
			r.contact(o.hit, "body contact " + st); counts[3]++;
		} else if (op == "O") {
			const Vec3 b = r.v(), a = r.v(), at = r.v(), f = r.v(); r.eq();
			r.contact(officialContact(b, a, at), "official contact"); r.nearV(officialSpacing(f, at), r.v(), "officialSpacing"); counts[4]++;
		} else if (op == "X") {
			N = r.i(); const Vec3 c = r.v(); maxHP.assign(N, 0); health.assign(N, 0); pos.assign(N, Vec3());
			for (double& m : maxHP) m = r.d(); for (double& h : health) h = r.d(); for (Vec3& p : pos) p = r.v();
			B = RefereeBlast(N); B.start(c, 0);
		} else if (op == "x") {
			const double dt = r.d(); std::vector<bool> live(N); for (int k = 0; k < N; k++) live[k] = r.i() == 1; for (Vec3& p : pos) p = r.v(); r.eq();
			const std::vector<int> v = B.tick(dt, pos, health, maxHP, live);
			if (static_cast<int>(v.size()) != r.i()) r.fail("blast victims"); for (int k : v) if (k != r.i()) r.fail("blast victim");
			for (double h : health) r.near(h, r.d(), "blast health"); for (double p : B.pending) r.near(p, r.d(), "blast pending");
			for (double m : B.remaining) r.near(m, r.d(), "blast remaining"); for (bool h : B.hit) if (h != (r.i() == 1)) r.fail("blast hit");
			r.near(B.radius(), r.d(), "blast radius"); if (B.visible() != (r.i() == 1)) r.fail("blast visible"); counts[5]++;
		} else r.fail("unknown op " + op);
	}
	CHECK(counts[0] == 400 && counts[1] == 3600 && counts[2] == 200 && counts[3] == 300 && counts[4] == 200 && counts[5] == 2000);
}
