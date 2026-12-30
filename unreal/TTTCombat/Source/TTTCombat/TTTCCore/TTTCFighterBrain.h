#pragma once
// Port of simulator/fighter-brain.ts (BRAIN-001): one full fighter brain per style,
// built on the decision model of the vendored RFC FighterAI: strikes picked by range,
// distance kept per style, counters, an exit angle after striking, swarming a hurt
// opponent, and backing off to circle when its own life is low. Pure policy, seeded.
#include "TTTCGroundAI.h"
#include <string>
#include <utility>
#include <vector>

namespace tttc {

using Weighted = std::vector<std::pair<std::string, double>>;
// Bands: outside, kicking, boxing, pocket, clinch (pelvis gaps in the game's metres).
std::string bandOf(double gap, bool tied);
struct StyleBrain {
	std::string prefer;
	Weighted outside, kicking, boxing, pocket;  // strikes thrown at each range
	Weighted clinch;                            // knee, elbow, punch, drive, shoot, break
	double tie, shoot, counter, exit; int combo; double output, recover;
	Weighted counterStrikes;
	double clinchOutput = -1;  // BRAIN-002: chance to strike while holding a knee, elbow or punch plan in the clinch (-1: output)
	const Weighted& strikes(const std::string& band) const { return band == "outside" ? outside : band == "kicking" ? kicking : band == "boxing" ? boxing : pocket; }
};
const StyleBrain& brainFor(const std::string& style);
std::string pickWeighted(GroundRandom& rng, const Weighted& list);

struct BrainInput { double gap; bool tied, close, canStrike, opponentStriking; double opponentStruckAt, now, ownLife, opponentLife; bool atFence; };
struct BrainOutput { double along = 0, side = 0; std::string strike; bool tie = false, shoot = false, breakTie = false, drive = false, defend = false; std::string state = "engage"; };

class FighterBrain {
public:
	FighterBrain(const StyleBrain& s, GroundRandom r) : style(&s), rng(r) { circle = rng.next() < .5 ? 1 : -1; }
	int circle = 1; double circleUntil = 0, exitUntil = 0; int combo = 0; double counterAt = -1, nextDecision = 0;
	std::string clinchMove = "drive"; double clinchUntil = 0, lastOpponentStrike = -1, nextTie = 0;
	BrainOutput step(const BrainInput& x);
private:
	const StyleBrain* style; GroundRandom rng;
};

} // namespace tttc
