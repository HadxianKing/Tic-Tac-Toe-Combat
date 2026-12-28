#include "TTTCGrapplePolicy.h"

namespace tttc {

const char* toString(GroundDefense d) { return d == GroundDefense::Cover ? "cover" : d == GroundDefense::Hold ? "hold" : "none"; }

GroundDefense groundDefenseIntent(const std::string& gesture, double towardDot, const std::string& stage) {
	if (gesture != "guard" || stage == "rear-body-lock" || stage == "one-knee") return GroundDefense::None;
	return towardDot > .12 ? GroundDefense::Hold : GroundDefense::Cover;
}

double groundDefenseFactor(GroundDefense d, const std::string& stage) {
	if (d == GroundDefense::None) return 1;
	if (stage == "turtle" || stage == "back-control") return d == GroundDefense::Cover ? .85 : .90;
	return d == GroundDefense::Cover ? .65 : .75;
}

bool groundStalled(const IntentFlags& t, const IntentFlags& b, bool damage, bool passive) {
	return !passive && !damage && !t.striking && !b.striking && t.down && (b.up || b.down || b.groundDefense == GroundDefense::Hold);
}

GrappleFeedback standingFeedback(double shot, bool tied, bool close, const IntentFlags& self, const IntentFlags& other) {
	if (!tied || self.striking) return {};
	if (self.down) {
		GrappleFeedback f; f.kind = "attack"; f.progress = std::min(1.0, shot / GrappleTiming::shot);
		f.contested = shot <= 0 && (!close || (!other.striking && (other.up || other.down || other.away)));
		f.label = !close ? "Reclosing / range" : shot > 0 ? "Takedown" : "Takedown attempt";
		return f;
	}
	if (self.up && other.down && !other.striking) { GrappleFeedback f; f.kind = "defense"; f.contested = true; f.label = "Defending takedown"; return f; }
	return {};
}

bool ClinchDownIntent::step(double dt, bool tied, bool close, const IntentFlags& intent) {
	if (!tied || !intent.down || intent.striking) { reset(); return false; }
	held += dt;
	if (close || held >= GrappleTiming::follow - 1e-8) latched = true;
	return latched && !close;
}

SoloState soloPassiveStep(SoloState s, double dt, bool touched, bool passive) {
	if (s.posture == SoloPosture::Standing || s.posture == SoloPosture::Rising) return s;
	double untouched = touched ? 0 : s.untouched + dt;
	return {passive && untouched >= GrappleTiming::soloPassiveRiseDelay ? SoloPosture::Rising : s.posture, untouched};
}

TrainingBehavior trainingBehavior(const std::string& m) {
	bool g = m == "grappler", c = m == "clinch-attacker", p = m == "ground-pound";
	return {g || c || p, g || c || p, g || p, !g && !p, !g && !c, p};
}

GroundMotion groundMotionIntent(double inX, double inZ, double fwdX, double fwdZ, bool top, const std::string& gesture, bool striking, const std::string& stage) {
	double length = std::hypot(fwdX, fwdZ);
	double x = length > 1e-8 ? fwdX / length : 0, z = length > 1e-8 ? fwdZ / length : 0;
	double along = inX * x + inZ * z, tangent = -inX * z + inZ * x;
	GroundMotion m;
	m.defense = !top && !striking ? groundDefenseIntent(gesture, -along, stage) : GroundDefense::None;
	m.turn = top && !striking && gesture == "neutral" ? std::max(-1.0, std::min(1.0, tangent)) : 0;
	m.scoot = !top && !striking && gesture == "neutral" && along > .25;
	return m;
}

ScootStep advanceGroundScoot(double clock, double dt, bool wants) {
	double remaining = std::max(0.0, clock - dt);
	return wants && remaining <= 1e-8 ? ScootStep{.30, .18} : ScootStep{remaining, 0};
}

WrestlingResult wrestlingStep(double dt, const std::array<double, 2>& previous, bool tied, bool close,
	const std::array<IntentFlags, 2>& intents, const std::array<double, 2>& windows, bool allowed) {
	WrestlingResult r;
	if (!tied || !allowed) return r;
	bool wants[2], defends[2];
	for (int i = 0; i < 2; i++) { wants[i] = intents[i].down && !intents[i].striking; defends[i] = !intents[i].striking && (intents[i].up || intents[i].down || intents[i].away); }
	int committed = -1;
	for (int i = 0; i < 2; i++) if (previous[i] > 0 && previous[i] >= windows[i] - 1e-8 && wants[i]) { committed = i; break; }
	if (wants[0] && wants[1] && committed < 0) { r.stalemate = true; return r; }
	for (int i = 0; i < 2; i++) {
		if (!wants[i] || (!close && previous[i] <= 0) || (committed >= 0 && committed != i)) continue;
		bool early = previous[i] < windows[i] - 1e-8;
		if (defends[1 - i] && early) continue;
		r.shot[i] = std::min(SHOT_TIME, previous[i] + dt);
	}
	for (int i = 0; i < 2; i++) if (r.shot[i] >= SHOT_TIME - 1e-8) { r.winner = i; break; }
	r.stalemate = wants[0] && wants[1] && r.shot[0] == 0 && r.shot[1] == 0;
	return r;
}

bool wrestlingConsumesMovement(const IntentFlags& intent, bool close, double progress) {
	return !intent.striking && ((intent.down && (close || progress > 0)) || (intent.up && close));
}

} // namespace tttc
