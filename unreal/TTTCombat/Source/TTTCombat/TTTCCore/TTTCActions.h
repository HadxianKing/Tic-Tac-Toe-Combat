#pragma once
// Port of simulator/actions.ts: the joystick, the six strike buttons and the clinch
// entry/exit state, with strikes changed by range, clinch and stick direction (PF-15..PF-24).
// Strike and gesture names are the web game's strings.
#include <string>

namespace tttc {

struct Stick { double x = 0, z = 0; };
Stick stickVector(double x, double y, double dead = .10);
// "neutral", "up", "down", "guard", "upForward"
std::string stickGesture(double x, double z);
// DEF-010: while standing free the guard follows the opponent and the camera. away is the screen
// direction (x right, z down) straight away from the opponent; pushing within 62 degrees of it guards.
// MOVE-011: the lower diagonal toward the opponent steps around him instead of guarding.
constexpr double GUARD_BAND_MAX = 62;
std::string standingGesture(double x, double z, double awayX, double awayZ);
// MOVE-010: backing away runs at 90% of forward. MOVE-012: faster outside the stance range.
constexpr double BACK_SPEED = .9, STANCE_RANGE = 2.0, OPEN_RANGE = 2.8, OPEN_SPEED = 1.35;
double rangeSpeed(double gap);
double retreatScale(double vx, double vz, double towardX, double towardZ);
std::string attackGesture(double x, double z, double towardSign);
// action: "jab", "cross", "leadHook", "rearHook", "leadKick", "rearKick"
std::string contextualStrike(const std::string& action, bool close, bool clinch, const std::string& gesture = "neutral", bool held = false);
const char* strikeLabel(const std::string& strike);
bool leapingStrike(const std::string& s);
constexpr int HOLD_MS = 220;

class Actions {
public:
	std::string mode = "free";  // free, entering, clinch, exiting
	std::string punch, queued;  // empty = none
	double time = 0, modeTime = 0; bool close = false; std::string clinchRange = "extended"; bool extending = false;
	std::string last = "Ready"; int count = 0;
	double highKickTurnWeight() const { return std::min(envelope(), highKickTurnCap); }
	void noteHighKickContact();
	// action may also be "clinch"; override is an optional custom strike (empty for none).
	void press(const std::string& action, const std::string& gesture = "neutral", bool held = false, const std::string& override_ = "");
	bool requestStrike(const std::string& a);
	void start(const std::string& a);
	void update(double dt, double gap, bool standing, bool canSeparate = true, bool pressure = false);
	double duration() const;
	double envelope() const;
private:
	double highKickTurnCap = 1;
};

} // namespace tttc
