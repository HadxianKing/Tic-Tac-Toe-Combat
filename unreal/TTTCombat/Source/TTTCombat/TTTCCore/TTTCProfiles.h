#pragma once
// Port of simulator/profiles.ts and the profile opponent in core.ts (the web duel's
// "profile" behaviour, PF-06): each fighter style has tendencies, not stat bonuses.
#include "TTTCActions.h"
#include "TTTCMath.h"
#include "TTTCGrapplePolicy.h"
#include <string>

namespace tttc {

// bottomGame (GAI-002): "guard" (BJJ) sweeps from the guard positions, "scramble" (wrestling) switches and stands up.
// poundOnTop (GAI-004): grappling styles that keep striking while they pin, every 1.5 to 1.9 s.
struct Profile { std::string label; double clinch, shot, strike, range, body, guard, groundStrike, exit; std::string bottomGame = ""; bool poundOnTop = false; };
// guard (DEF-009): how often a fighter defends a strike. profileFor takes a preset or a generated look id.
const Profile& profileFor(const std::string& id);
const Profile* modeStyle(const std::string& mode);  // profiles.ts MODE_STYLES, null when the mode has none
std::vector<std::string> profileIds();
// Deterministic variation (profiles.ts choice) so practice and tests repeat.
double choice(double t, double salt = 0);
constexpr double CLINCH_ENTRY_RANGE = 1.25;  // clinch-motion.ts

struct OpponentView {
	double clock = 0;           // ticks * fixed
	double gap = 0;             // pelvis gap
	Vec3 delta;                 // from the player toward the opponent, flat and normalised
	double health[2] = {100, 100}, maxHP[2] = {100, 100};
	bool bothStanding = true;
	double autoClinchCooldown = 0;
};

struct OpponentDecision {
	bool wantClinch = false, wantShot = false, pressure = false, guard = false, enterClinch = false, startExit = false;
	Vec3 move;                  // the opponent's walking command, web space, length 0..1
	IntentFlags intent;         // standing wrestling intent (down = shot, up = defend)
	std::string label;          // what it is trying to do, for the status line
};

class ProfileOpponent {
public:
	explicit ProfileOpponent(std::string skinId = "classic") : skin(std::move(skinId)) {}
	std::string skin;
	double wait = .65; int index = 0; bool entered = false;  // entryBy === 1: this opponent started the clinch entry
	// shared: the pair's clinch state (the player's Actions in the web duel); own: the opponent's strikes.
	OpponentDecision standing(double dt, const OpponentView& v, const Actions& shared, Actions& own);
	// On the ground: strikes from the top, and down to advance on top or up to escape underneath.
	IntentFlags ground(double dt, int ticks, bool onTop, Actions& own);
};

} // namespace tttc
