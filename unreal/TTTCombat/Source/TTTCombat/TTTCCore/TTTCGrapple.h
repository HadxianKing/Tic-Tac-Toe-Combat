#pragma once
// Port of simulator/grapple.ts: the original TTTC grappling state machine.
// All timings in simulated seconds. Stage indices match the web game:
// 0 half guard, 1 turtle, 2 one knee, 3 rear body lock, 4 advanced (mount or
// knee on belly, the player's favourite), 5 back control.
#include "TTTCGrapplePolicy.h"
#include <cstdint>

namespace tttc {

enum class AdvancedGround { Mount, KneeOnBelly };
const char* toString(AdvancedGround a);
extern const char* const GROUND_STAGES[6];

constexpr double TAKEDOWN_SECONDS = 1, ESCAPE_SECONDS = .85, IDLE_RESET_SECONDS = GrappleTiming::contestedReset,
	CONTESTED_ESCAPE_SECONDS = 2, RETURN_ESCAPE_WINDOW = .5, REGRESS_SECONDS = .6;
double groundTopScale(int stage);
constexpr double GROUND_STRIKE_SCALE = .6;  // strikes thrown up from underneath

struct GrappleSnapshot {
	double regress; bool active; int top, bottom; std::string stage; int side; std::string advanced;
	double sweepProgress; bool sweepSupported; double progress; std::array<double, 2> takedown; double quiet;
	std::string defense; double contested, contestedProgress, stageLimit; bool hitOpening; std::string last;
};

class Grapple {
public:
	static uint32_t seed;  // GRP-013 seeded side picker, shared like the web static
	AdvancedGround advanced = AdvancedGround::Mount;
	int side = 1; double regress = 0;
	int top = -1, stage = -1; double progress = 0, sweep = 0, alone = 0; std::array<double, 2> shot{0, 0}; double quiet = 0;
	std::string last = "Ready"; int lastStage = -1; double transition = 0, cooldown = 0, passive = 0, contested = 0;
	bool hitOpening = false; GroundDefense defense = GroundDefense::None;

	bool active() const { return top >= 0; }
	int bottom() const { return active() ? 1 - top : -1; }
	std::string position() const;  // empty when standing
	int sweepLanding() const;
	void reset();
	void resetShots() { shot = {0, 0}; }
	bool updateStanding(double dt, bool close, const std::array<IntentFlags, 2>& intents, bool tied, const std::array<double, 2>& windows = {2.0 / 3.0, 2.0 / 3.0});
	// Web default: tied = close.
	bool updateStanding(double dt, bool close, const std::array<IntentFlags, 2>& intents) { return updateStanding(dt, close, intents, close); }
	bool setAdvanced(AdvancedGround p) { advanced = p; return true; }
	void startRear(int t) { forceTakedown(t); stage = 3; last = "Rear body lock"; }
	void matReturn() { if (active() && stage == 3) move(1); }
	void forceTakedown(int t);
	void noteBottomHit() { if (active()) hitOpening = true; }
	bool updateGround(double dt, const std::array<IntentFlags, 2>& intents, bool damage, double wallMultiplier = 1, bool passiveOpponent = false);
	bool canStrike(int i) const { return active() && (i == top || (stage != 1 && stage != 5)); }
	double damageScale(int i) const;
	GrappleSnapshot snapshot() const;
private:
	void move(int s);
	bool escape(bool timed);
};

} // namespace tttc
