#pragma once
// Port of simulator/grapple-policy.ts and wrestling-intent.ts (web game, commit 43d789b).
// Shared game balance candidates, not measured athletic performance.
#include <string>
#include <vector>
#include <array>
#include "TTTCMath.h"

namespace tttc {

struct GrappleTiming {
	static constexpr double shot = 1, follow = 2.0 / 3.0, defense = 2.0 / 3.0, contestedReset = 10,
		soloPassiveRiseDelay = 3, backControlLimit = 10, sweep = 2;
};

enum class GroundDefense { None, Cover, Hold };
const char* toString(GroundDefense d);

// stage is the web name ("turtle", "back-control" ...) or empty for none.
GroundDefense groundDefenseIntent(const std::string& gesture, double towardDot, const std::string& stage);
double groundDefenseFactor(GroundDefense d, const std::string& stage);

struct IntentFlags { bool down = false, up = false, striking = false, away = false; GroundDefense groundDefense = GroundDefense::None; bool release = false; /* RBL-001: a clinch tap from the back in the rear body lock */ };
bool groundStalled(const IntentFlags& t, const IntentFlags& b, bool damage, bool passive);

struct GrappleFeedback { std::string kind = "none"; double progress = 0; bool contested = false; std::string label; };
GrappleFeedback standingFeedback(double shot, bool tied, bool close, const IntentFlags& self, const IntentFlags& other);

class ClinchDownIntent {
public:
	double held = 0; bool latched = false;
	void reset() { held = 0; latched = false; }
	bool step(double dt, bool tied, bool close, const IntentFlags& intent);
};

enum class SoloPosture { Supine, Turtle, Rising, Standing };
struct SoloState { SoloPosture posture; double untouched; };
SoloState soloPassiveStep(SoloState s, double dt, bool touched, bool passive);

struct TrainingBehavior { bool special, seekClinch, seekShot, standingStrike, groundStrike, forceGroundStrike; };
TrainingBehavior trainingBehavior(const std::string& mode);

struct GroundMotion { GroundDefense defense; double turn; bool scoot; };
GroundMotion groundMotionIntent(double inX, double inZ, double fwdX, double fwdZ, bool top, const std::string& gesture, bool striking, const std::string& stage);
constexpr double GROUND_TURN_RATE = 1.67;
struct ScootStep { double clock, distance; };
ScootStep advanceGroundScoot(double clock, double dt, bool wants);

// wrestling-intent.ts
constexpr double SHOT_TIME = GrappleTiming::shot;
struct WrestlingResult { std::array<double, 2> shot{0, 0}; int winner = -1; bool stalemate = false; };
WrestlingResult wrestlingStep(double dt, const std::array<double, 2>& previous, bool tied, bool close,
	const std::array<IntentFlags, 2>& intents, const std::array<double, 2>& windows = {2.0 / 3.0, 2.0 / 3.0}, bool allowed = true);
bool wrestlingConsumesMovement(const IntentFlags& intent, bool close, double progress);

} // namespace tttc
