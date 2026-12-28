// The standing fighter (vendor RagdollFighter.update + MMAStrikerStyle), replayed from
// traces recorded from the web game's own code (unreal/tools/golden-fighter.mts).
#include "testkit.h"
#include "TTTCVendorFighter.h"
#include <fstream>
#include <sstream>
#include <memory>
using namespace tttc;

namespace {
struct FReader {
	std::ifstream f; std::string line; std::istringstream ss; int lineNo = 0;
	explicit FReader(const char* name) : f(std::string(GOLDEN_DIR) + name) { if (!f) throw TestFailure{std::string("missing golden file ") + name}; }
	bool next() { if (!std::getline(f, line)) return false; lineNo++; ss.clear(); ss.str(line); return true; }
	std::string s() { std::string t; ss >> t; return t; }
	double d() { std::string t = s(); return t == "nan" ? std::nan("") : std::stod(t); }
	int i() { return std::stoi(s()); }
	[[noreturn]] void fail(const std::string& what) { throw TestFailure{what + " at golden line " + std::to_string(lineNo) + ": " + line.substr(0, 100)}; }
	void near(double got, double want, const std::string& what) { if (!(std::abs(got - want) <= 1e-9 + 1e-9 * std::abs(want))) fail(what + " got " + std::to_string(got) + " want " + std::to_string(want)); }
	void same(const std::string& got, const std::string& want, const std::string& what) { if (got != want) fail(what + " got " + got + " want " + want); }
};
const char* NAMES[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "leftForearm", "leftGlove", "rightUpperArm", "rightForearm", "rightGlove", "leftThigh", "leftShin", "leftFoot", "rightThigh", "rightShin", "rightFoot"};
void checkPose(FReader& r, const BodyPose& P, const std::string& tag) {
	for (const char* n : NAMES) {
		const JointPose& j = P.at(n);
		r.near(j.p.x, r.d(), tag + n); r.near(j.p.y, r.d(), tag + n); r.near(j.p.z, r.d(), tag + n);
		r.near(j.q.x, r.d(), tag + n); r.near(j.q.y, r.d(), tag + n); r.near(j.q.z, r.d(), tag + n); r.near(j.q.w, r.d(), tag + n);
	}
}
}

TEST("golden: standing fighter footwork, strikes, slips, stamina and its 17-block pose match the web game") {
	FReader r("fighter.txt");
	std::unique_ptr<VendorFighter> f;
	std::optional<Vec3> target;
	int cases = 0, steps = 0, poses = 0;
	while (r.next()) {
		const std::string op = r.s();
		if (op == "case") {
			const bool player = r.i() == 1, southpaw = r.i() == 1; const double speed = r.d(), chin = r.d(), stam = r.d(); const bool locked = r.i() == 1; const double radius = r.d(), clock = r.d();
			f = std::make_unique<VendorFighter>(player, player ? -1.35 : 1.35, 0, speed, chin, stam, southpaw);
			f->arenaRadius = radius; f->hasArenaRadius = true; f->clockMs = clock;
			f->hasTarget = locked;
			target.reset(); if (locked) target = Vec3(player ? 1.35 : -1.35, 1.2, 0);
			f->currentPoseTarget = f->combatPose(0, f->idleTimer);
			r.next(); if (r.s() != "=") r.fail("bad case pose");
			checkPose(r, f->currentPoseTarget, "spawn ");
			cases++;
			continue;
		}
		if (op != ">") r.fail("unknown op " + op);
		const double dt = r.d();
		const std::string c = r.s();
		if (c == "M") { const double x = r.d(), z = r.d(); const bool sp = r.i() == 1; f->move(x, z, sp); }
		else if (c == "T") f->throwStrike(r.s());
		else if (c == "G") { const std::string st = r.s(); f->triggerStrike(st, r.d()); }
		else if (c == "S") { const double d = r.d(); f->slip(d, r.s()); }
		else if (c == "B") f->setBlocking(r.i() == 1);
		else if (c == "C") f->crouch(r.i() == 1);
		else if (c == "J") f->jump();
		else if (c == "W") f->switchStance();
		else if (c == "F") { f->flinchTimer = .38; f->flinchIntensity = .65; f->flinchIsHead = r.i() == 1; f->flinchSide = r.i(); }
		else if (c == "U") { f->stumbleTimer = r.d(); f->state = "STUMBLE"; }
		else if (c == "R") { f->isRocked = true; f->rockTimer = r.d(); }
		else if (c == "K") f->triggerFlashKnockdown();
		else if (c == "H") { f->headHealth = r.d(); f->bodyHealth = r.d(); f->legHealth = r.d(); f->headDamageTimer = r.d(); f->bodyDamageTimer = r.d(); f->legDamageTimer = r.d(); }
		else if (c == "P") { const double x = r.d(), y = r.d(); target = Vec3(x, y, r.d()); }
		f->update(dt, f->hasTarget ? target : std::nullopt);
		f->clockMs += dt * 1000;
		r.next(); if (r.s() != "=") r.fail("bad state line");
		const std::string tag = "case " + std::to_string(cases) + " step " + std::to_string(steps) + " ";
		r.same(f->state, r.s(), tag + "state"); r.same(f->strikeType.empty() ? std::string("-") : f->strikeType, r.s(), tag + "strike");
		r.near(f->strikeProgress, r.d(), tag + "progress"); r.near(f->strikeCooldown, r.d(), tag + "cooldown"); r.near(f->stanceTransition, r.d(), tag + "stance");
		r.near(f->rootPosition.x, r.d(), tag + "root"); r.near(f->rootPosition.y, r.d(), tag + "root"); r.near(f->rootPosition.z, r.d(), tag + "root");
		r.near(f->rootVelocity.x, r.d(), tag + "velocity"); r.near(f->rootVelocity.y, r.d(), tag + "velocity"); r.near(f->rootVelocity.z, r.d(), tag + "velocity");
		r.near(f->facingAngle, r.d(), tag + "facing"); r.near(f->walkCycle, r.d(), tag + "walk"); r.near(f->idleTimer, r.d(), tag + "idle");
		r.same(f->jumpState, r.s(), tag + "jump"); r.near(f->jumpCompression, r.d(), tag + "jump dip");
		r.near(f->stamina.current, r.d(), tag + "stamina"); r.near(f->stamina.maxStamina, r.d(), tag + "stamina cap"); r.near(f->headHealth, r.d(), tag + "head");
		if ((f->isMoving ? 1 : 0) != r.i()) r.fail(tag + "moving"); if (f->comboCount != r.i()) r.fail(tag + "combo");
		r.near(f->slipTimer, r.d(), tag + "slip");
		{ std::streampos at = r.ss.tellg(); const std::string peek = r.s(); if (peek != "-") { r.ss.clear(); r.ss.seekg(at); checkPose(r, f->currentPoseTarget, tag); poses++; } }
		steps++;
	}
	CHECK_EQ(cases, 30);
	CHECK(poses > 1000);
}
