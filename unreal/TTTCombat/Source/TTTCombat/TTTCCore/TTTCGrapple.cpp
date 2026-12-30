#include "TTTCGrapple.h"

namespace tttc {

uint32_t Grapple::seed = 0x2f6b1d;
const char* const GROUND_STAGES[6] = {"half-guard", "turtle", "one-knee", "rear-body-lock", "mount", "back-control"};
const char* toString(AdvancedGround a) { return a == AdvancedGround::Mount ? "mount" : "knee-on-belly"; }

// GND-DMG-002: striking from on top does full standing damage in every position; only strikes thrown up from underneath are reduced.
double groundTopScale(int) { return 1; }

std::string Grapple::position() const {
	if (!active()) return "";
	return stage == 4 ? toString(advanced) : GROUND_STAGES[stage];
}

int Grapple::sweepLanding() const {
	std::string p = position();
	// REV-001: every position can be reversed by the bottom fighter.
	return p == "half-guard" || p == "knee-on-belly" || p == "mount" || p == "back-control" ? 0 : p == "turtle" ? 1 : p == "one-knee" || p == "rear-body-lock" ? 3 : -1;
}
static const char* reversalLabel(const std::string& from) {
	if (from == "half-guard") return "Half guard sweep";
	if (from == "knee-on-belly") return "Knee on belly reversal";
	if (from == "mount") return "Upa: rolled into the guard, passed to half guard";
	if (from == "back-control") return "Turned in, passed to half guard";
	if (from == "turtle") return "Switch from turtle";
	if (from == "one-knee") return "Switch from one knee";
	if (from == "rear-body-lock") return "Standing switch";
	return "Ground reversal";
}

void Grapple::reset() {
	top = -1; stage = -1; progress = 0; sweep = 0; alone = 0; shot = {0, 0}; quiet = 0; cooldown = RETURN_ESCAPE_WINDOW; passive = 0;
	lastStage = -1; transition = 0; contested = 0; hitOpening = false; defense = GroundDefense::None;
}

bool Grapple::updateStanding(double dt, bool close, const std::array<IntentFlags, 2>& intents, bool tied, const std::array<double, 2>& windows) {
	cooldown = std::max(0.0, cooldown - dt);
	if (active()) return false;
	WrestlingResult r = wrestlingStep(dt, shot, tied, close, intents, windows, cooldown == 0);
	shot = r.shot;
	if (r.winner < 0) return false;
	forceTakedown(r.winner); last = "Takedown"; return true;
}

void Grapple::forceTakedown(int t) {
	top = t; alone = 0;
	seed = seed * 1103515245u + 12345u;  // same as (Math.imul(seed,1103515245)+12345)>>>0
	side = ((seed >> 16) & 1) ? 1 : -1;
	stage = 0; sweep = 0; passive = 0; lastStage = -1; transition = 0; progress = 0; quiet = 0; contested = 0;
	hitOpening = false; defense = GroundDefense::None; shot = {0, 0}; last = "Counter takedown";
}

void Grapple::move(int s) {
	lastStage = stage; stage = s; progress = 0; sweep = 0; alone = 0; quiet = 0; passive = 0; contested = 0; hitOpening = false; transition = 0;
	last = s == 4 ? toString(advanced) : GROUND_STAGES[s];
}

bool Grapple::escape(bool timed) {
	int s = stage;
	if (s == 3) { last = "Turn into close clinch"; reset(); return true; }
	move(s == 4 || s == 5 ? 1 : s == 1 && timed ? 3 : s + 1);
	return false;
}

bool Grapple::updateGround(double dt, const std::array<IntentFlags, 2>& intents, bool damage, double wallMultiplier, bool passiveOpponent) {
	if (!active()) return false;
	transition = std::min(1.0, transition + dt / .42);
	const IntentFlags& t = intents[top]; const IntentFlags& b = intents[bottom()];
	bool hold = t.down && !t.striking, rise = b.up && !b.striking;
	defense = b.striking ? GroundDefense::None : b.groundDefense;
	// RBL-003: the back fighter letting go of the rear body lock pushes off into open space, no clinch.
	if (t.release && stage == 3 && transition >= 1) { regress = 0; last = "Push off"; reset(); return true; }
	// GRP-018: the top fighter holding UP steps back one position in every sequence.
	if (t.up && !t.striking && transition >= 1) {
		regress += dt;
		if (regress >= REGRESS_SECONDS - 1e-8) {
			regress = 0; int s = stage;
			if (s == 4) { move(0); last = "Back to half guard"; return false; }
			if (s == 5) { move(1); last = "Back to turtle"; return false; }
			if (s == 1 || s == 2) { move(3); last = "Back to the rear body lock"; return false; }
			if (s == 3) { last = "Push off"; reset(); return true; }
			if (s == 0) { last = "Stood up \xE2\x80\x94 opponent left down"; reset(); return true; }
		}
	} else regress = 0;
	if (t.up) { sweep = 0; }
	else if (b.down && !b.striking && sweepLanding() >= 0 && transition >= 1) {
		sweep += dt; quiet = 0; passive = 0; contested = 0; progress = 0;
		if (sweep >= GrappleTiming::sweep - 1e-8) { const int next = sweepLanding(); const std::string from = position(); top = 1 - top; move(next); last = std::string(reversalLabel(from)) + " \xE2\x80\x94 roles swapped"; }
		return false;
	} else sweep = 0;
	// GU-001: a fighter left alone on the mat gets up on his own after the usual stall window.
	if (stage != 3 && !t.down && !t.striking && !damage && transition >= 1) alone += dt; else alone = 0;
	if (alone >= IDLE_RESET_SECONDS - 1e-8) { last = "Got up \xE2\x80\x94 left alone"; reset(); return true; }
	quiet = groundStalled(t, b, damage, passiveOpponent) ? quiet + dt : 0;
	if (quiet >= IDLE_RESET_SECONDS - 1e-8) { last = "Inactivity reset to standing"; reset(); return true; }
	if ((stage == 0 || stage == 1 || stage == 3) && hold && !rise && defense != GroundDefense::Hold && !damage) passive += dt; else passive = 0;
	if (passive >= 1 - 1e-8 && transition >= 1) { move(stage == 0 ? 4 : stage == 1 ? 5 : 1); return false; }
	if (stage != 0 && hold && rise) contested += dt; else contested = 0;
	if (rise && !hold) progress += dt * wallMultiplier; else if (!rise) progress = std::max(0.0, progress - dt * .6);
	if (hitOpening && rise) progress = ESCAPE_SECONDS;
	if (transition >= 1 && (progress >= ESCAPE_SECONDS - 1e-8 || contested >= CONTESTED_ESCAPE_SECONDS - 1e-8))
		return escape(contested >= CONTESTED_ESCAPE_SECONDS - 1e-8);
	return false;
}

double Grapple::damageScale(int i) const {
	return i == top ? groundTopScale(stage) * groundDefenseFactor(defense, position()) : GROUND_STRIKE_SCALE;
}

GrappleSnapshot Grapple::snapshot() const {
	GrappleSnapshot s;
	s.regress = regress / REGRESS_SECONDS; s.active = active(); s.top = top; s.bottom = bottom(); s.stage = position(); s.side = side;
	s.advanced = toString(advanced); s.sweepProgress = sweep / GrappleTiming::sweep; s.sweepSupported = sweepLanding() >= 0;
	s.progress = progress / ESCAPE_SECONDS; s.takedown = {shot[0] / TAKEDOWN_SECONDS, shot[1] / TAKEDOWN_SECONDS}; s.quiet = quiet;
	s.defense = toString(defense); s.contested = contested; s.contestedProgress = stage != 0 ? contested / CONTESTED_ESCAPE_SECONDS : 0;
	s.stageLimit = stage == 0 ? IDLE_RESET_SECONDS : CONTESTED_ESCAPE_SECONDS; s.hitOpening = hitOpening; s.last = last;
	return s;
}

} // namespace tttc
