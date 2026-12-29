#pragma once
// Port of simulator/stance-brain.ts (STANCE-001..003): orthodox and southpaw stance.
// Everyone starts orthodox. The player switches from the knob menu; computer fighters
// switch mid-fight when it suits them, more often for switch-hitting styles, only while
// standing free, not striking and outside punching range.
#include <algorithm>
#include <map>
#include <string>
#include <vector>

namespace tttc {

constexpr double STANCE_WINDOW = 2, STANCE_MIN_GAP = .95, STANCE_MAX_GAP = 3.2, STANCE_COOLDOWN = 4, HURT_SECONDS = 4;
constexpr int HURT_HITS = 3;
inline std::string otherStance(const std::string& s) { return s == "ORTHODOX" ? "SOUTHPAW" : "ORTHODOX"; }
inline double stanceSwitchTendency(const std::string& style) {
	static const std::map<std::string, double> M = {{"topknot", .55}, {"kickboxer", .45}, {"muay-thai", .35}, {"mustache", .30}, {"classic", .28},
		{"undercut", .22}, {"boxer", .18}, {"bjj", .15}, {"chinstrap", .12}, {"wrestler", .10}};
	auto it = M.find(style); return it == M.end() ? .25 : it->second;
}
struct StanceContext { double now; bool free; double gap, tendency; std::vector<double> cleanHits; std::string opponent; double roll; };

class StanceBrain {
public:
	std::string stance = "ORTHODOX", reason; double lastSwitch = -100, lastLook = -100;
	void reset() { stance = "ORTHODOX"; lastSwitch = -100; lastLook = -100; reason.clear(); }
	const std::string& step(const StanceContext& c) {
		if (!c.free || c.gap < STANCE_MIN_GAP || c.gap > STANCE_MAX_GAP || c.now - lastSwitch < STANCE_COOLDOWN) return stance;
		int recent = 0; for (double t : c.cleanHits) if (c.now - t <= HURT_SECONDS) recent++;
		const bool hurt = recent >= HURT_HITS;
		if (!hurt && c.now - lastLook < STANCE_WINDOW) return stance;
		lastLook = c.now;
		double chance = c.tendency * .45; if (hurt) chance = std::max(chance, c.tendency * .9);
		if (!c.opponent.empty() && c.opponent != stance) chance *= 1.25;
		if (c.roll < chance) { stance = otherStance(stance); lastSwitch = c.now; reason = hurt ? "hurt" : "switch"; }
		return stance;
	}
};

} // namespace tttc
