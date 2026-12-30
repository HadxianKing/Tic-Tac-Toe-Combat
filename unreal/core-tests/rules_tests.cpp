// Ports of the pure rule tests in simulator/lab.test.ts (same names, same numbers).
#include "testkit.h"
#include "TTTCGrapple.h"
#include "TTTCArena.h"
#include "TTTCCamera.h"
using namespace tttc;

static IntentFlags gi(bool down = false, bool up = false, bool striking = false) { IntentFlags f; f.down = down; f.up = up; f.striking = striking; return f; }
static IntentFlags striking(IntentFlags f) { f.striking = true; return f; }

TEST("grapple contested takedown, interrupted hold, all four escape stages and inactivity") {
	Grapple g; for (int i = 0; i < 240; i++) g.updateStanding(1.0 / 60, true, {gi(true), gi(false, true)}); CHECK(!g.active());
	for (int i = 0; i < 60; i++) g.updateStanding(1.0 / 60, true, {gi(true), gi()}); CHECK_EQ(g.position(), "half-guard"); CHECK_EQ(g.top, 0);
	for (int i = 0; i < 60; i++) g.updateGround(1.0 / 60, {gi(true), gi(false, true)}, true); CHECK_EQ(g.progress, 0.0);
	for (const char* expected : {"turtle", "one-knee", "rear-body-lock", ""}) {
		for (int i = 0; i < 51; i++) g.updateGround(1.0 / 60, {gi(true, false, true), gi(false, true)}, true);
		CHECK_EQ(g.position(), std::string(expected));
	}
	CHECK(!g.active());
	Grapple h; h.updateStanding(3, true, {gi(), gi(true)}); CHECK_EQ(h.top, 1); CHECK_EQ(h.damageScale(0), .6); CHECK_EQ(h.damageScale(1), 1.0);
	h.updateGround(10, {gi(), gi(true)}, false); CHECK(h.active());
}

TEST("three-life match, teams, enemy eligibility and positive standings (rules part)") {
	ArenaMatch m(4, 3, true);
	for (int k = 0; k < 3; k++) m.down(1, 0); CHECK(m.eliminated[1]); CHECK(!m.done);
	for (int k = 0; k < 3; k++) m.down(3, 2); CHECK(m.done); CHECK(m.winner && *m.winner == 0);
	CHECK(m.standings()[0].livesRemaining && *m.standings()[0].livesRemaining == 3);
}

TEST("referee travels before clearing fighters; queued downed fighter is next") {
	RefereePolicy r; std::vector<Vec3> p{{2, 0, 2}, {2.5, 0, 2}, {-2, 0, -2}}; std::vector<bool> down{true, false, true};
	r.update(.01, p, down, 5); CHECK(!r.retreat(1, p, {false, true, false}).has_value());
	for (int n = 0; n < 180; n++) r.update(1.0 / 60, p, down, 5);
	int first = r.target; CHECK(r.waving); down[first] = false;
	for (int n = 0; n < 300; n++) r.update(1.0 / 60, p, down, 5);
	CHECK(r.target != first); CHECK(r.waving);
}

TEST("wall-assisted escape doubles progress without overriding a held-down top") {
	Grapple g; g.updateStanding(3, true, {gi(true), gi()});
	for (int i = 0; i < 30; i++) g.updateGround(1.0 / 60, {gi(true), gi(false, true)}, true, 2); CHECK_EQ(g.progress, 0.0);
	for (int i = 0; i < 26; i++) g.updateGround(1.0 / 60, {gi(), gi(false, true)}, true, 2); CHECK_EQ(g.position(), "turtle");
	CHECK_EQ(turnDamageScale(.6), .30); CHECK_EQ(turnDamageScale(.1), 1.0);
}

TEST("one-second shot, uninterrupted attempt, per-position ten-second inactivity") {
	Grapple g; g.updateStanding(.74, true, {gi(true), gi()}); CHECK(!g.active());
	g.updateStanding(.02, false, {gi(true), gi()}); CHECK_EQ(g.shot[0], 0.0);
	g.updateStanding(1, true, {gi(true), gi()}); CHECK_EQ(g.position(), "half-guard");
	g.updateGround(8, {gi(true), gi(false, true)}, false); CHECK_EQ(g.quiet, 8.0);
	g.updateGround(.85, {gi(), gi(false, true)}, false); CHECK_EQ(g.position(), "turtle"); CHECK_EQ(g.quiet, 0.0);
	g.updateGround(1.9, {gi(true), gi(false, true)}, false); CHECK_EQ(g.position(), "turtle");
	g.updateGround(.1, {gi(true), gi(false, true)}, false); CHECK_EQ(g.position(), "rear-body-lock");
}

TEST("arcade official 50 health, five second down, blast and protection, score attribution") {
	ArcadeOfficial a; CHECK(a.hit(2, 25)); CHECK(a.hit(3, 25)); CHECK_EQ(a.down, 5.0); CHECK(!a.hit(1, 20));
	CHECK(!a.tick(4.9).has_value()); auto t = a.tick(.1); CHECK(t && *t == 3); CHECK_EQ(a.health, 50.0); CHECK(!a.hit(0, 25));
	a.tick(5); CHECK(a.vulnerable());
	CHECK_EQ(blastHealth(100, true), 50.0); CHECK_EQ(blastHealth(50, true), 25.0); CHECK_EQ(blastHealth(9, true), 0.0); CHECK_EQ(blastHealth(9, false), 9.0);
	ArenaMatch m(4, 1); m.downMany({0, 1, 2}, 3); CHECK_EQ(m.scored[3], 3); CHECK(m.winner && *m.winner == 3);
}

TEST("post-KO roam chooses only eligible opponent, optional referee sentinel") {
	std::vector<Vec3> p{{0, 0, 0}, {1, 0, 0}, {2, 0, 0}, {3, 0, 0}}; std::vector<int> teams{0, 1, 0, 1};
	CHECK_EQ(selectRoamTarget(0, p, {true, true, true, false}, &teams, .99, false), 1);
	CHECK_EQ(selectRoamTarget(0, p, {true, true, true, false}, nullptr, .99, true), 4);
}

TEST("mount and back control escape to turtle, rear lock can return to turtle") {
	Grapple g; g.forceTakedown(0);
	for (int n = 0; n < 60; n++) g.updateGround(1.0 / 60, {gi(true), gi()}, false); CHECK_EQ(g.position(), "mount");
	for (int n = 0; n < 120; n++) g.updateGround(1.0 / 60, {gi(true), gi(false, true)}, false); CHECK_EQ(g.position(), "turtle");
	for (int n = 0; n < 60; n++) g.updateGround(1.0 / 60, {gi(true), gi()}, false); CHECK_EQ(g.position(), "back-control"); CHECK(!g.canStrike(1));
	for (int n = 0; n < 51; n++) g.updateGround(1.0 / 60, {gi(), gi(false, true)}, false); CHECK_EQ(g.position(), "turtle");
	for (int n = 0; n < 120; n++) g.updateGround(1.0 / 60, {gi(true), gi(false, true)}, false); CHECK_EQ(g.position(), "rear-body-lock");
	for (int n = 0; n < 60; n++) g.updateGround(1.0 / 60, {gi(true), gi()}, false); CHECK_EQ(g.position(), "turtle");
}

TEST("landed ground strikes create escape openings only with bottom rise; top strikes do full damage") {
	Grapple g; g.forceTakedown(0); CHECK_EQ(g.damageScale(0), 1.0); CHECK_EQ(g.damageScale(1), .6); g.noteBottomHit();
	g.updateGround(.45, {gi(true), gi()}, true); CHECK_EQ(g.position(), "half-guard");
	g.updateGround(.01, {gi(true), gi(false, true)}, false); CHECK_EQ(g.position(), "turtle"); CHECK_EQ(g.damageScale(0), 1.0);
	g.noteBottomHit(); g.updateGround(.45, {gi(true), gi(false, true)}, true); CHECK_EQ(g.position(), "one-knee");
	g.noteBottomHit(); g.updateGround(.45, {gi(true), gi(false, true)}, true); CHECK_EQ(g.position(), "rear-body-lock");
	g.noteBottomHit(); CHECK(g.updateGround(.45, {gi(true), gi(false, true)}, true)); CHECK(!g.active());
	Grapple h; h.forceTakedown(0); h.updateGround(1, {gi(true), gi()}, false); CHECK_EQ(h.damageScale(0), 1.0);
}

TEST("mixed rosters ... player is on smaller team (team split part)") {
	for (int n = 2; n <= 21; n++) { auto t = teamAssignments(n); CHECK_EQ(t[0], 0); int z = 0; for (int x : t) z += x == 0; CHECK_EQ(z, n / 2); }
}

TEST("knee on belly shares the advanced tier and returns to turtle; rear return starts at turtle timer") {
	Grapple g; g.setAdvanced(AdvancedGround::KneeOnBelly); g.forceTakedown(0);
	g.updateGround(1, {gi(true), gi()}, false); CHECK_EQ(g.position(), "knee-on-belly"); CHECK_EQ(g.snapshot().stageLimit, 2.0);
	g.updateGround(2, {gi(true), gi(false, true)}, false); CHECK_EQ(g.position(), "turtle");
	g.startRear(0); CHECK_EQ(g.position(), "rear-body-lock"); g.matReturn(); CHECK_EQ(g.position(), "turtle"); CHECK_EQ(g.snapshot().stageLimit, 2.0);
}

TEST("shared wrestling arbitration: open rotation, counter-shot stalemate, early defense and latched range drift") {
	IntentFlags idle = gi(), down = gi(true), up = gi(false, true), away = gi(); away.away = true;
	std::array<double, 2> s{0, 0};
	for (int k = 0; k < 120; k++) { auto r = wrestlingStep(1.0 / 60, s, true, true, {down, down}); CHECK(r.stalemate); s = r.shot; }
	CHECK(s[0] == 0 && s[1] == 0);
	CHECK(!wrestlingConsumesMovement(down, false, 0)); CHECK(wrestlingConsumesMovement(down, true, 0));
	for (int k = 0; k < 20; k++) s = wrestlingStep(1.0 / 60, s, true, true, {down, idle}).shot;
	for (auto d : {down, up, away}) { auto r = wrestlingStep(1.0 / 60, s, true, true, {down, d}); CHECK(r.shot[0] == 0 && r.shot[1] == 0); }
	auto a = wrestlingStep(.4, {0, 0}, true, true, {down, idle}); a = wrestlingStep(.6, a.shot, true, false, {down, idle}); CHECK_EQ(a.winner, 0);
	CHECK_EQ(wrestlingStep(1, {0, 0}, true, false, {down, idle}).winner, -1);
	auto b = wrestlingStep(.3, {.4, 0}, false, false, {down, idle}); CHECK(b.shot[0] == 0 && b.shot[1] == 0);
	CHECK_EQ(wrestlingStep(.3, {.75, 0}, true, true, {down, up}).winner, 0);
}

TEST("passive paired ground never triggers referee; resisting neutral stalemate does") {
	Grapple g; g.forceTakedown(0); for (int i = 0; i < 1200; i++) g.updateGround(1.0 / 60, {gi(true), gi()}, false, 1, true); CHECK(g.active()); CHECK_EQ(g.quiet, 0.0);
	Grapple h; h.forceTakedown(0); for (int i = 0; i < 600; i++) h.updateGround(1.0 / 60, {gi(true), gi(false, true)}, false); CHECK(!h.active());
}

TEST("ground cover and hold reduce top damage without triggering rise, turtle protection weaker") {
	Grapple g; g.forceTakedown(0); IntentFlags cover = gi(); cover.groundDefense = GroundDefense::Cover;
	g.updateGround(.1, {gi(), cover}, false); CHECK_NEAR(g.damageScale(0), .65, 1e-8); CHECK_EQ(g.progress, 0.0);
	CHECK(groundDefenseIntent("guard", .5, "half-guard") == GroundDefense::Hold); CHECK(groundDefenseIntent("down", -.5, "half-guard") == GroundDefense::None);
	CHECK(groundDefenseFactor(GroundDefense::Cover, "turtle") > groundDefenseFactor(GroundDefense::Cover, "half-guard"));
}

TEST("down intent preserves brief initial rotation, then recloses until released; feedback uses actual shot") {
	ClinchDownIntent d; CHECK(!d.step(.2, true, false, gi(true))); CHECK(d.step(.5, true, false, gi(true))); CHECK(!d.step(.1, true, true, gi(true)));
	CHECK(d.step(.1, true, false, gi(true))); CHECK(!d.step(.1, true, false, gi()));
	CHECK_EQ(standingFeedback(.5, true, true, gi(true), gi()).progress, .5); CHECK(standingFeedback(0, true, true, gi(true), gi(false, true)).contested);
}

TEST("training behavior intent separates grappler, clinch striker and ground-and-pound") {
	CHECK(!trainingBehavior("grappler").standingStrike); CHECK(!trainingBehavior("grappler").groundStrike);
	CHECK(!trainingBehavior("clinch-attacker").seekShot); CHECK(trainingBehavior("clinch-attacker").standingStrike); CHECK(trainingBehavior("ground-pound").forceGroundStrike);
}

TEST("AUD-G07 reversal pilot takes two uninterrupted seconds despite top strikes, cancels on top up, swaps roles once") {
	Grapple g; g.forceTakedown(0); g.updateGround(.5, {gi(), gi()}, false);
	for (int n = 0; n < 119; n++) g.updateGround(1.0 / 60, {striking(gi(true)), gi(true)}, true); CHECK_EQ(g.top, 0);
	g.updateGround(1.0 / 60, {gi(false, true), gi(true)}, false); CHECK_EQ(g.sweep, 0.0);
	for (int n = 0; n < 120; n++) g.updateGround(1.0 / 60, {striking(gi(true)), gi(true)}, true);
	CHECK_EQ(g.top, 1); CHECK_EQ(g.position(), "half-guard"); CHECK_EQ(g.sweep, 0.0); CHECK_EQ(g.transition, 0.0);
}

TEST("AUD-G08 reversal landings use existing positions; the mount upa passes the guard to half guard") {
	struct C { int stage; AdvancedGround adv; const char* landing; };
	for (C c : {C{1, AdvancedGround::Mount, "turtle"}, C{4, AdvancedGround::KneeOnBelly, "half-guard"}, C{5, AdvancedGround::Mount, "half-guard"}}) {
		Grapple g; g.setAdvanced(c.adv); g.forceTakedown(0); g.stage = c.stage; g.transition = 1;
		for (int n = 0; n < 60; n++) g.updateGround(1.0 / 30, {gi(true), gi(true)}, true);
		CHECK_EQ(g.top, 1); CHECK_EQ(g.position(), std::string(c.landing));
	}
	// REV-001 (owner 2026-12-29): the mount upa lands in the guard and passes to half guard.
	Grapple m; m.setAdvanced(AdvancedGround::Mount); m.forceTakedown(0); m.stage = 4; m.transition = 1; CHECK_EQ(m.sweepLanding(), 0);
	for (int n = 0; n < 60; n++) m.updateGround(1.0 / 30, {gi(true), gi(true)}, true);
	CHECK_EQ(m.top, 1); CHECK_EQ(m.position(), "half-guard"); CHECK(m.last.find("guard") != std::string::npos);
}

TEST("screen movement and follow camera at cardinal angles") {
	for (double a : {0.0, kPi / 2, kPi, -kPi / 2}) {
		Vec3 red(-std::cos(a), 0, std::sin(a)), blue(0, 0, 0); double yaw = combatAzimuth(red, blue);
		Input2 right = screenMovement({1, 0}, yaw), up = screenMovement({0, -1}, yaw); Vec3 toward = (blue - red).normalized();
		CHECK(right.x * toward.x + right.z * toward.z > .999); CHECK(std::abs(up.x * toward.x + up.z * toward.z) < 1e-6);
	}
	CHECK(std::abs(smoothAzimuth(kPi - .01, -kPi + .01, .1) - (kPi - .01)) < .03);
}

TEST("Arcade responds faster than Cinematic, shortest arc and bounded rotation") {
	double arcade = trackingYaw(0, 1, .1, false), cinema = trackingYaw(0, 1, .1, true);
	CHECK(arcade > cinema && cinema > 0); CHECK(arcade <= .5 && cinema <= .18 + 1e-8);
	CHECK(std::abs(trackingYaw(kPi - .01, -kPi + .01, .1, false) - (kPi - .01)) < .03);
}

TEST("side lock preserves chosen ordering; unlocked arena view permits exchange without discontinuity") {
	for (int side : {1, -1}) for (int i = 0; i <= 360; i++) { double yaw = i * kPi / 180; for (bool cin : {false, true}) CHECK_EQ(sideForView(yaw, followGoal(yaw, cin, true, side, 0)), side); }
	CHECK_EQ(sideForView(0, followGoal(0, false, false, 1, 0)), 1);
	CHECK_EQ(sideForView(kPi, followGoal(kPi, false, false, 1, 0)), -1);
	for (int i = 1; i <= 360; i++) CHECK(std::abs(angleDelta(followGoal((i - 1) * kPi / 180, false, false, 1, 0), followGoal(i * kPi / 180, false, false, 1, 0))) < .03);
}

TEST("close camera zooms in with full-body margin (distance part)") {
	auto pair = [](double gap) { std::vector<Vec3> v; for (double x : {-gap / 2, gap / 2}) { v.push_back({x, .06, 0}); v.push_back({x, 1.85, 0}); v.push_back({x + .2, .9, .15}); } return v; };
	for (double aspect : {.9, 1.8}) { Vec3 dir = cameraDirection(0); CHECK(combatFrame(pair(.72), aspect, 48, dir).distance < combatFrame(pair(4.5), aspect, 48, dir).distance); }
}

TEST("fighter POV follows native head position and gaze with stable floor clearance") {
	for (double yaw : {0.0, .75, kPi, -2.2}) for (double pitch : {-.8, 0.0, .8}) {
		// Euler(0,yaw,pitch,'YXZ') = qY(yaw) * qX(0) * qZ(pitch)
		Quat rot = Quat::fromAxisAngle({0, 1, 0}, yaw) * Quat::fromAxisAngle({0, 0, 1}, pitch);
		Vec3 head(1, 1.65, 2), forward = Vec3(1, 0, 0).applyQuaternion(rot);
		FighterEye e; e.position = head; e.rotation = rot; e.fallback = {1, 0, 0};
		EyeView v = fighterEyeView(e);
		CHECK(v.direction.dot(forward) > .99); CHECK((v.eye - head).dot(forward) > .17); CHECK(v.eye.distanceTo(head) < .23); CHECK(v.focus.distanceTo(v.eye) > 1.99);
		double backYaw = std::atan2(-v.direction.x, -v.direction.z); Input2 walk = screenMovement({0, -1}, backYaw); Vec3 heading = forward.flat().normalized();
		CHECK(walk.x * heading.x + walk.z * heading.z > .99);
	}
	FighterEye f; f.position = {0, .07, 0}; f.rotation = Quat::fromAxisAngle({0, 0, 1}, -kPi / 2); f.fallback = {0, 0, -1};
	EyeView fl = fighterEyeView(f); CHECK(fl.eye.y >= .10); CHECK(std::isfinite(fl.direction.x) && std::isfinite(fl.direction.y) && std::isfinite(fl.direction.z));
	CHECK(firstPersonFov(.65) > firstPersonFov(2)); CHECK(firstPersonFov(2) > 48);
}

TEST("CLN-004 clinch stick side follows the live camera with a small dead band") {
	CHECK_EQ(clinchSideForView(0, 0, 0), 1); CHECK_EQ(clinchSideForView(kPi, 0, 0), -1);
	for (double a = 0; a < kPi * 2; a += .3) { CHECK_EQ(clinchSideForView(a, a, 1), 1); CHECK_EQ(clinchSideForView(a + kPi, a, -1), -1); }
	CHECK_EQ(clinchSideForView(kPi / 2 + .1, 0, 1), 1); CHECK_EQ(clinchSideForView(kPi / 2 - .1, 0, -1), -1);
}

TEST("CLN-004 a mostly sideways stick in a clinch pulls straight away instead of circling") {
	Vec3 p, q(1, 0, 0);
	for (double z : {0.0, .4, .7}) { Input2 v = clinchScreenMovement({-1, z}, p, q, 1); CHECK(std::abs(v.z) < 1e-9 && v.x < -.99); }
	Input2 d = clinchScreenMovement({0, 1}, p, q, 1); CHECK(std::abs(d.x) < 1e-9);
}

// GRP-018 checked at the rules level (the web test runs it through the arena; the
// sequence of positions comes from Grapple alone).
static std::string regressRun(int st, AdvancedGround adv) {
	Grapple g; g.setAdvanced(adv); g.forceTakedown(0); g.stage = st; g.transition = 1;
	std::string seq = g.position();
	for (int k = 0; k < 600; k++) {
		g.updateGround(1.0 / 120, {gi(false, true), gi()}, false);
		std::string s = g.active() ? g.position() : "standing";
		if (seq.size() < s.size() || seq.compare(seq.size() - s.size(), s.size(), s) != 0) seq += " > " + s;
		if (!g.active()) break;
		g.transition = 1;  // the arena waits for each blend to finish before the next step back
	}
	return seq;
}
TEST("GRP-018 joystick up steps back through every ground sequence (rules level)") {
	CHECK_EQ(regressRun(4, AdvancedGround::KneeOnBelly), "knee-on-belly > half-guard > standing");
	CHECK_EQ(regressRun(4, AdvancedGround::Mount), "mount > half-guard > standing");
	CHECK_EQ(regressRun(5, AdvancedGround::Mount), "back-control > turtle > rear-body-lock > standing");
	CHECK_EQ(regressRun(2, AdvancedGround::Mount), "one-knee > rear-body-lock > standing");
}

#include "TTTCCameraRig.h"
// The web test 'portrait and landscape camera fit' and 'wide arena camera frame' check
// that every body point lands on screen; the same check on the ported camera rig.
TEST("camera rig keeps both fighters on screen in Arcade, Cinematic, Fixed and Ref cam, portrait and landscape") {
	for (double aspect : {440.0 / 956, 16.0 / 9})
		for (CameraMode m : {CameraMode::Arcade, CameraMode::Cinematic, CameraMode::Fixed, CameraMode::Referee})
			for (double gap : {.7, 1.6, 3.5}) for (double yaw : {0.0, 1.0, 2.5, -2.0}) {
				CameraRig rig; rig.mode = m; rig.aspect = aspect;
				Vec3 a(-gap / 2 * std::cos(yaw), 0, gap / 2 * std::sin(yaw)), b = -a;
				CameraInputs in; in.player = a; in.opponent = b; in.arenaRadius = 3.5;
				for (const Vec3& c : {a, b}) for (double y : {.06, .9, 1.85}) in.bodyPoints.push_back(c + Vec3(0, y, 0));
				in.hasRefereeView = true; in.refereePosition = Vec3(0, 0, -2); in.refereeFocus = (a + b) * .5;
				auto pose = rig.fit(1.0 / 60, true, in); CHECK(pose.has_value());
				for (int k = 0; k < 120; k++) pose = rig.fit(1.0 / 60, false, in);
				Projection pr{pose->fov, aspect, pose->nearPlane, 50}; bool all = true;
				for (auto& p : in.bodyPoints) { Vec3 v = projectPoint(p, pose->eye, pose->focus, pr); if (!(std::abs(v.x) < .95 && std::abs(v.y) < .95 && v.z < 1)) all = false; }
				// Ref cam backs away until both fit or it reaches the cage (CAM-003), as in the web game:
				// in portrait a wide pair seen side on can stay partly cut at the cage.
				if (m == CameraMode::Referee) CHECK(all || (pose->eye - pose->focus).flat().length() > 3.0);
				else CHECK(all);
			}
}

#include "TTTCImpact.h"
TEST("practice hit deduplication, recovery delay and knockdown") {
	PracticeHealth h; CHECK(h.land(0, 1, "body", 20)); CHECK_EQ(h.health[1], 80.0); CHECK(!h.land(0, 1, "body", 20));
	h.tick(1.9); CHECK_EQ(h.health[1], 80.0); h.tick(.2); CHECK(h.health[1] > 80);
	for (int i = 2; i < 8; i++) h.land(0, i, "body", 20); CHECK_EQ(h.health[1], 0.0); CHECK_EQ(h.knockdowns[1], 1);
	h.tick(1.9); CHECK_EQ(h.health[1], 0.0); CHECK(!h.canRise(1)); h.tick(.2); CHECK(h.health[1] > 0 && h.health[1] < 100); CHECK(h.canRise(1));
	h.tick(3); CHECK_EQ(h.health[1], 100.0); CHECK(!h.land(0, 99, "body", 20)); h.ready(1); CHECK(h.land(0, 99, "body", 20));
}
TEST("swept proxy checks contact and misses") {
	std::vector<ContactTarget> t{{"body", {0, 0, 0}, .2}};
	CHECK(sweptContact({{-1, 0, 0}, t}, {{1, 0, 0}, t}, .1).hit); CHECK(!sweptContact({{-1, 1, 0}, t}, {{1, 1, 0}, t}, .1).hit);
}
TEST("strike damage table (defense.ts baseStrikeDamage)") {
	CHECK_EQ(baseStrikeDamage("jab"), 14.0); CHECK_EQ(baseStrikeDamage("cross"), 18.0); CHECK_EQ(baseStrikeDamage("rearExtended"), 25.0);
	CHECK_EQ(baseStrikeDamage("leadHighKick"), 40.0); CHECK_EQ(baseStrikeDamage("leadHook"), 20.0);
}

#include "TTTCProfiles.h"
TEST("profiles distinguish tactics without modifying damage stats") {
	CHECK_EQ(profileIds().size(), (size_t)10);
	CHECK(profileFor("wrestler").shot > profileFor("boxer").shot);
	CHECK(profileFor("boxer").strike > profileFor("wrestler").strike);
	CHECK_EQ(profileFor("nobody").label, profileFor("classic").label);
}
TEST("profile opponent: a wrestler seeks the clinch and shoots, a boxer strikes from range") {
	auto run = [](const char* skin) {
		ProfileOpponent ai(skin); Actions shared, own; int strikes = 0, clinchWants = 0, shots = 0;
		for (int k = 0; k < 120 * 30; k++) {
			OpponentView v; v.clock = k / 120.0; v.gap = 1.3; v.delta = {1, 0, 0};
			OpponentDecision d = ai.standing(1.0 / 120, v, shared, own);
			if (!own.punch.empty() && own.time == 0) strikes++;
			clinchWants += d.wantClinch; shots += d.wantShot;
		}
		return std::array<int, 3>{strikes, clinchWants, shots};
	};
	auto w = run("wrestler"), bx = run("boxer");
	CHECK(w[1] > bx[1]); CHECK(w[2] > bx[2]); CHECK(bx[0] > w[0]);
}
