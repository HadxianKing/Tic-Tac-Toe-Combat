#include "TTTCGroundAI.h"
#include <cmath>

namespace tttc {

GroundRandom::GroundRandom(double seed) {
	double t = std::trunc(std::isfinite(seed) ? seed : 0); t = std::fmod(t, 4294967296.0); if (t < 0) t += 4294967296.0;
	state = static_cast<uint32_t>(t);
}
double GroundRandom::next() {
	state = state + 0x6d2b79f5u; uint32_t t = state;
	t = (t ^ (t >> 15)) * (t | 1u);
	t ^= t + (t ^ (t >> 7)) * (t | 61u);
	return static_cast<double>(t ^ (t >> 14)) / 4294967296.0;
}

namespace {
const std::map<std::string, std::pair<double, double>>& tacticSeconds() {
	static const std::map<std::string, std::pair<double, double>> m = {{"rise", {.7, 1.8}}, {"sweep", {1.2, 2.6}}, {"stall", {.7, 1.9}}, {"cover", {.8, 2.0}},
		{"hold", {1.0, 2.4}}, {"strike", {.5, 1.3}}, {"pin", {1.0, 2.8}}, {"ride", {.4, 1.1}}, {"standUp", {.7, .9}}};
	return m;
}
}

std::vector<GroundPlan> groundPlans(const Profile& profile, const GroundContext& ctx) {
	const double grap = (profile.shot + profile.clinch) / 2, strk = ctx.forceStrike ? 1 : profile.groundStrike, exit = profile.exit;
	const bool s = ctx.allowStrike && ctx.canStrike; std::vector<GroundPlan> plans;
	if (ctx.role == "bottom") {
		// GAI-002: BJJ sweeps hardest from the guard positions; a wrestler switches from turtle, one knee and the rear body lock and stands up everywhere.
		const bool guardSpot = ctx.stage == "half-guard" || ctx.stage == "knee-on-belly" || ctx.stage == "mount" || ctx.stage == "back-control";
		const bool scrambleSpot = ctx.stage == "turtle" || ctx.stage == "one-knee" || ctx.stage == "rear-body-lock";
		const double bottomGame = profile.bottomGame == "guard" ? (guardSpot ? 1.6 : .6) : profile.bottomGame == "scramble" ? (scrambleSpot ? 1.6 : .4) : 0;
		const double rise = (.9 + exit * 1.2) * (profile.bottomGame == "scramble" ? 1.25 : 1), stall = .55 + (1 - exit) * .35,
			sweep = ctx.sweepOk ? (.45 + grap * 1.1) * (1 + bottomGame) : 0, strike = s ? .25 + strk * 1.0 : 0;
		if (sweep != 0 && bottomGame > 0) { plans.push_back({{"sweep", "rise"}, sweep * .25 * bottomGame}); plans.push_back({{"rise", "sweep", "rise"}, sweep * .15 * bottomGame}); }
		plans.push_back({{"rise"}, rise}); plans.push_back({{"stall"}, stall * .8}); plans.push_back({{"cover"}, stall * .6});
		if (ctx.stage == "half-guard" || ctx.stage == "knee-on-belly" || ctx.stage == "mount") { plans.push_back({{"hold"}, .35 + grap * .4}); plans.push_back({{"hold", "sweep"}, sweep * .5}); }
		if (sweep != 0) { plans.push_back({{"sweep"}, sweep}); plans.push_back({{"rise", "sweep"}, sweep * .45}); plans.push_back({{"stall", "sweep"}, sweep * .35}); }
		if (strike != 0) {
			plans.push_back({{"strike"}, strike}); plans.push_back({{"strike", "rise"}, strike * .8}); plans.push_back({{"strike", "strike"}, strike * .4});
			if (sweep != 0) plans.push_back({{"strike", "sweep"}, std::min(strike, sweep) * .5});
		}
		plans.push_back({{"cover", "rise"}, .3 + exit * .3}); plans.push_back({{"stall", "rise"}, .3});
	} else {
		const double pin = .9 + grap * 1.2, strike = s ? (ctx.forceStrike ? 3 : .3 + strk * 1.6) : 0, ride = .35 + (1 - grap) * .3, stand = ctx.allowStandUp ? .04 + exit * .18 : 0;
		plans.push_back({{"pin"}, pin}); plans.push_back({{"ride"}, ride});
		if (strike != 0) {
			plans.push_back({{"strike"}, strike}); plans.push_back({{"strike", "pin"}, strike * .8}); plans.push_back({{"pin", "strike"}, strike * .7});
			plans.push_back({{"strike", "strike", "pin"}, strike * .4}); plans.push_back({{"ride", "strike"}, strike * .3});
		}
		if (stand != 0) plans.push_back({{"standUp"}, stand});
	}
	std::vector<GroundPlan> out; for (auto& p : plans) if (p.weight > 0) out.push_back(p);
	return out;
}

std::vector<std::string> pickPlan(GroundRandom& rng, const std::vector<GroundPlan>& plans) {
	double total = 0; for (auto& p : plans) total += p.weight;
	double r = rng.next() * total;
	for (auto& p : plans) { r -= p.weight; if (r <= 0) return p.steps; }
	return plans.back().steps;
}

void GroundBrain::plan(const Profile& profile, const GroundContext& ctx) {
	queue.clear();
	for (const auto& t : pickPlan(rng, groundPlans(profile, ctx))) { const auto& ab = tacticSeconds().at(t); queue.push_back({t, rng.range(ab.first, ab.second)}); }
}

GroundChoice GroundBrain::step(double dt, const Profile& profile, const GroundContext& ctx) {
	if (!started || ctx.stage != stage || ctx.role != role) {
		started = true; stage = ctx.stage; role = ctx.role; queue.clear(); hasCurrent = false;
		if (ctx.stage == "half-guard") advance = rng.next() < .4 + profile.groundStrike * .3 ? "mount" : "knee-on-belly";
	}
	if (hasCurrent && elapsed >= current.seconds) hasCurrent = false;
	if (!hasCurrent) { if (queue.empty()) plan(profile, ctx); current = queue.front(); queue.erase(queue.begin()); hasCurrent = true; elapsed = 0; }
	elapsed += dt; std::string t = current.tactic;
	if (t == "strike" && !(ctx.allowStrike && ctx.canStrike)) t = ctx.role == "top" ? "pin" : "rise";
	if (t == "sweep" && !ctx.sweepOk) t = "rise";
	// GAI-004/005: a grappler on top strikes at one steady pace, and keeps hitting while it pins from mount, knee on belly, back control or one knee.
	const bool pound = profile.poundOnTop && ctx.role == "top" && (t == "strike" || (t == "pin" && ctx.stage != "half-guard" && ctx.stage != "turtle" && ctx.stage != "rear-body-lock")) && ctx.allowStrike && ctx.canStrike;
	GroundChoice c; c.tactic = t; c.pound = pound;
	c.down = t == "pin" || t == "sweep" || (t == "strike" && ctx.role == "top");
	c.up = t == "rise" || t == "standUp"; c.strike = t == "strike" || pound;
	c.groundDefense = t == "hold" ? GroundDefense::Hold : t == "cover" ? GroundDefense::Cover : GroundDefense::None;
	c.advance = advance;
	return c;
}

void GroundTally::end(const std::string& label) {
	const std::string k = label.find("Stood up") != std::string::npos ? "stood up" : label.find("Inactivity") != std::string::npos ? "inactivity reset"
		: label.find("clinch") != std::string::npos ? "back to clinch" : label;
	endings[k]++;
}

} // namespace tttc
