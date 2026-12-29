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
// DEF-008: standing free, the upper diagonal away from the opponent also defends (towardSign: +1 when the opponent is to screen right).
std::string standingGesture(double x, double z, double towardSign);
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
