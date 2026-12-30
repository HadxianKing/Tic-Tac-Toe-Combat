#pragma once
// Port of simulator/ground-ai.ts (GAI-001): varied ground decisions for computer
// fighters, top and bottom. Each fighter picks a short plan of one to three
// tactics, held for a random time, weighted by its style profile and the
// position. A seeded stream makes every pair choose differently while a given
// seed repeats exactly.
#include "TTTCGrapplePolicy.h"
#include "TTTCProfiles.h"
#include <cstdint>
#include <map>
#include <string>
#include <vector>

namespace tttc {

class GroundRandom {
public:
	uint32_t state;
	explicit GroundRandom(double seed = 0);
	double next();
	double range(double a, double b) { return a + (b - a) * next(); }
	GroundRandom fork() { return GroundRandom(std::floor(next() * 4294967296.0)); }
};

// Tactics: rise, sweep, stall, cover, hold, strike, pin, ride, standUp.
struct GroundStep { std::string tactic; double seconds; };
struct GroundContext { std::string stage, role; bool canStrike, sweepOk, allowStrike, forceStrike, allowStandUp; };
struct GroundChoice { bool down = false, up = false, strike = false, pound = false; GroundDefense groundDefense = GroundDefense::None; std::string tactic, advance; };
struct GroundPlan { std::vector<std::string> steps; double weight; };

std::vector<GroundPlan> groundPlans(const Profile& profile, const GroundContext& ctx);
std::vector<std::string> pickPlan(GroundRandom& rng, const std::vector<GroundPlan>& plans);

class GroundBrain {
public:
	explicit GroundBrain(GroundRandom r) : rng(r) {}
	std::vector<GroundStep> queue; bool hasCurrent = false; GroundStep current; double elapsed = 0;
	std::string stage, role; bool started = false; std::string advance = "knee-on-belly";
	GroundRandom rng;
	GroundChoice step(double dt, const Profile& profile, const GroundContext& ctx);
private:
	void plan(const Profile& profile, const GroundContext& ctx);
};

// How often crowd fights reach each ground position (QA for GAI-001).
struct GroundTally {
	std::map<std::string, int> entries, endings; std::map<std::string, double> seconds; int sweeps = 0, pairs = 0;
	void enter(const std::string& p) { entries[p]++; }
	void time(const std::string& p, double dt) { seconds[p] += dt; }
	void end(const std::string& label);
};

} // namespace tttc
