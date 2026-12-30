#include "TTTCActions.h"
#include "TTTCMath.h"
#include <cctype>
#include <map>

namespace tttc {

Stick stickVector(double x, double y, double dead) {
	double n = std::hypot(x, y);
	if (!std::isfinite(n) || n <= dead) return {};
	double scale = (std::min(1.0, n) - dead) / (1 - dead);
	return {x / n * scale, y / n * scale};
}

std::string standingGesture(double x, double z, double awayX, double awayZ) {
	const std::string g = stickGesture(x, z); const double n = jsHypot({x, z}), a = jsHypot({awayX, awayZ});
	if (n < .38 || a < 1e-6) return g;
	const double deg = js::acos(std::max(-1.0, std::min(1.0, (x * awayX + z * awayZ) / (n * a)))) * 180 / kPi;
	if (deg <= GUARD_BAND_MAX) return "guard";
	return g == "guard" ? "neutral" : g;
}
double rangeSpeed(double gap) {
	if (!std::isfinite(gap)) return 1;
	const double t = std::max(0.0, std::min(1.0, (gap - STANCE_RANGE) / (OPEN_RANGE - STANCE_RANGE)));
	return 1 + (OPEN_SPEED - 1) * t * t * (3 - 2 * t);
}
double retreatScale(double vx, double vz, double tx, double tz) {
	const double n = jsHypot({vx, vz}), t = jsHypot({tx, tz}); if (n < 1e-6 || t < 1e-6) return 1;
	const double back = std::max(0.0, -(vx * tx + vz * tz) / (n * t)); return 1 - (1 - BACK_SPEED) * back;
}
std::string stickGesture(double x, double z) {
	if (z > .38 && std::abs(x) > .28 && std::abs(x) / z > .48 && std::abs(x) / z < 1.9) return "guard";
	if (z < -.38 && std::abs(x) < -z * .7) return "up";
	if (z > .38 && std::abs(x) < z * .7) return "down";
	return "neutral";
}

std::string attackGesture(double x, double z, double towardSign) {
	if (z < -.38 && x * towardSign > .28 && std::abs(x / z) > .48 && std::abs(x / z) < 1.9) return "upForward";
	return stickGesture(x, z);
}

std::string contextualStrike(const std::string& a, bool close, bool clinch, const std::string& g, bool held) {
	bool lead = a.rfind("lead", 0) == 0 || a == "jab";
	if (clinch) {
		if (a == "jab") return "leadElbow";
		if (a == "cross") return "rearElbow";
		if (a == "leadKick" || a == "rearKick") return a == "leadKick" ? "leadKnee" : "rearKnee";
	}
	if (a == "leadHook" || a == "rearHook") {
		if (!clinch && (g == "up" || g == "upForward")) return lead ? "leadUppercut" : "rearUppercut";
		if (!clinch && !close && held && (g == "neutral" || g == "guard")) return lead ? "leadGazelleHook" : "rearOverhand";
		if (g == "down") return lead ? "leadBodyHook" : "rearBodyHook";
		return a;
	}
	if (a == "jab" || a == "cross") {
		if (g == "up" || g == "upForward") return a == "jab" ? "leadLeap" : "rearLeap";
		if (g == "down") return a == "jab" ? "leadBodyPunch" : "rearBodyPunch";
	}
	if (!close && (a == "leadKick" || a == "rearKick")) {
		if (g == "up" || g == "upForward") return a == "leadKick" ? "leadHighKick" : "rearHighKick";
		if (g == "down") return a == "leadKick" ? "leadLowKick" : "rearLowKick";
		if (held) return a == "leadKick" ? "leadBodyKick" : "rearBodyKick";
	}
	if (close) {
		if (a == "jab") return "leadElbow";
		if (a == "cross") return "rearElbow";
		if (a == "leadKick") return "leadKnee";
		if (a == "rearKick") return "rearKnee";
	}
	if (held && (a == "jab" || a == "cross")) return a == "jab" ? "leadExtended" : "rearExtended";
	return a;
}

const char* strikeLabel(const std::string& s) {
	static const std::map<std::string, const char*> L = {
		{"jab", "Jab"}, {"cross", "Cross"}, {"leadElbow", "Lead elbow"}, {"rearElbow", "Rear elbow"}, {"hook", "Hook"}, {"uppercut", "Uppercut"},
		{"shortPunch", "Short punch"}, {"knee", "Knee"}, {"leadKnee", "Lead knee"}, {"rearKnee", "Rear knee"}, {"leadKick", "Lead kick"}, {"rearKick", "Rear kick"},
		{"leadUppercut", "Lead uppercut"}, {"rearUppercut", "Rear uppercut"}, {"leadBodyPunch", "Lead body punch"}, {"rearBodyPunch", "Rear body punch"},
		{"leadHighKick", "Lead high kick"}, {"rearHighKick", "Rear high kick"}, {"leadBodyKick", "Lead body kick"}, {"rearBodyKick", "Rear body kick"},
		{"leadLowKick", "Lead low kick"}, {"rearLowKick", "Rear low kick"}, {"leadHook", "Lead hook"}, {"rearHook", "Rear hook"},
		{"leadBodyHook", "Lead body hook"}, {"rearBodyHook", "Rear body hook"}, {"leadExtended", "Stiff jab"}, {"rearExtended", "Stiff cross"},
		{"leadLeap", "Leaping jab"}, {"rearLeap", "Leaping cross"}, {"leadGazelleHook", "Gazelle hook"}, {"rearOverhand", "Rear overhand"}};
	auto it = L.find(s); return it == L.end() ? "" : it->second;
}

static bool contains(const std::string& s, const char* t) { return s.find(t) != std::string::npos; }
static std::string lower(std::string s) { for (auto& c : s) c = (char)std::tolower((unsigned char)c); return s; }
bool leapingStrike(const std::string& s) { return !s.empty() && (contains(s, "Leap") || contains(s, "Gazelle") || contains(s, "Overhand")); }

void Actions::noteHighKickContact() {
	if (punch.size() >= 8 && punch.compare(punch.size() - 8, 8, "HighKick") == 0) highKickTurnCap = std::min(highKickTurnCap, envelope());
}

void Actions::press(const std::string& a, const std::string& gesture, bool held, const std::string& override_) {
	if (a == "clinch") {
		punch.clear(); queued.clear(); time = 0;
		if (mode == "free") { mode = "entering"; modeTime = 0; extending = false; last = "Clinch entry"; }
		else if (mode == "entering") { mode = "free"; modeTime = 0; last = "Entry cancelled"; }
		else if (mode == "clinch") {
			if (clinchRange == "close") { extending = true; modeTime = 0; last = "Frame / extend collar tie"; }
			else { mode = "exiting"; modeTime = 0; extending = false; last = "Attempt release"; }
		}
		return;
	}
	if (mode != "free" && mode != "clinch") { last = "Wait for clinch transition"; return; }
	std::string strike = (mode == "free" && !close && !override_.empty()) ? override_
		: contextualStrike(a, mode == "clinch" ? clinchRange == "close" : close, mode == "clinch", gesture, held);
	requestStrike(strike);
}

bool Actions::requestStrike(const std::string& a) { if (!punch.empty()) { queued = a; return false; } start(a); return true; }
void Actions::start(const std::string& a) { highKickTurnCap = 1; punch = a; time = 0; count++; last = strikeLabel(a); }

void Actions::update(double dt, double gap, bool standing, bool canSeparate, bool pressure) {
	modeTime += dt;
	close = standing && (close ? gap < 1.00 : gap <= .91);
	if (!standing) { extending = false; mode = "free"; punch.clear(); queued.clear(); last = "Reset to stand"; return; }
	if (mode == "entering" && gap <= 1.22) { mode = "clinch"; modeTime = 0; clinchRange = "extended"; extending = false; last = "Extended collar tie"; }
	if (mode == "entering" && modeTime > 8) { mode = "free"; last = "Entry timed out"; }
	if (mode == "clinch" || mode == "exiting") {
		clinchRange = clinchRange == "close" ? (gap >= 1.05 ? "extended" : "close") : (gap <= .88 ? "close" : "extended");
		if (extending && (gap >= 1.12 || modeTime > 1.6)) { extending = false; last = gap >= 1.12 ? "Extended collar tie" : "Frame resisted"; }
		if (mode == "exiting") {
			if (gap >= 1.43) { mode = "free"; modeTime = 0; last = "Released"; }
			else if ((pressure && gap < 1.03) || modeTime >= 1.25) {
				mode = "clinch"; modeTime = 0; extending = false;
				last = pressure ? "Opponent re-established tie" : canSeparate ? "Release resisted" : "Fence: release resisted";
			}
		}
	}
	if (!punch.empty()) { time += dt; if (time > duration()) { std::string q = queued; queued.clear(); punch.clear(); if (!q.empty()) start(q); } }
}

double Actions::duration() const {
	if (punch == "jab") return .46;
	if (punch == "cross") return .56;
	if (leapingStrike(punch)) return .68;
	std::string l = lower(punch);
	if (contains(l, "knee")) return .72;
	if (contains(l, "kick")) return .82;
	return .55;
}

double Actions::envelope() const { return punch.empty() ? 0 : js::sin(kPi * std::min(1.0, time / duration())); }

} // namespace tttc
