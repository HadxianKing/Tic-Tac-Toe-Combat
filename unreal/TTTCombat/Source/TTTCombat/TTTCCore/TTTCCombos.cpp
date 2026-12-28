#include "TTTCCombos.h"
#include "TTTCActions.h"
#include <algorithm>
#include <cctype>
#include <map>
#include <set>

namespace tttc {

const char* const SECTORS[8] = {"R", "DR", "D", "DL", "L", "UL", "U", "UR"};
const char* const GRIPS[6] = {"classic", "double-wrist", "lead-collar-biceps", "double-collar", "crossface", "double-underhooks"};

const Combo& defaultSequence() {
	static const Combo C{"tttc-default-jch-v1", "Jab Cross Hook", {"L", "D", "R"}, "jab", {"jab", "cross", "leadHook"}, true};
	return C;
}

std::string mirrorSector(const std::string& d) {
	static const std::map<std::string, std::string> M = {{"R", "L"}, {"DR", "DL"}, {"D", "D"}, {"DL", "DR"}, {"L", "R"}, {"UL", "UR"}, {"U", "U"}, {"UR", "UL"}};
	auto it = M.find(d); return it == M.end() ? d : it->second;
}

std::string sector(double x, double z) {
	if (std::hypot(x, z) < .36) return "";
	// Math.round rounds halves toward +infinity.
	const double k = std::floor(std::atan2(z, x) / (kPi / 4) + .5);
	return SECTORS[((int)k + 8) % 8];
}

static bool isSector(const std::string& s) { for (const char* x : SECTORS) if (s == x) return true; return false; }
bool validDirections(const std::vector<std::string>& d) {
	return d.size() >= 2 && std::set<std::string>(d.begin(), d.end()).size() >= 2 && std::all_of(d.begin(), d.end(), isSector);
}

const char* comboStepLabel(const std::string& s) {
	if (s == "takedown") return "Takedown";
	if (s == "get-up") return "Get up";
	if (s == "clinch-entry") return "Clinch entry";
	if (s == "close-clinch") return "Close clinch";
	return strikeLabel(s);
}

std::string comboName(const std::vector<std::string>& steps) {
	std::string out; for (size_t i = 0; i < steps.size(); i++) { if (i) out += " \xE2\x86\x92 "; out += comboStepLabel(steps[i]); } return out;
}

bool validCombo(const Combo& c) {
	static const std::set<std::string> buttons{"jab", "cross", "leadHook", "rearHook", "leadKick", "rearKick"};
	if (c.id.empty() || !buttons.count(c.button) || c.directions.size() < 2 || c.directions.size() > 24 || !validDirections(c.directions)) return false;
	if (c.steps.empty() || c.steps.size() > 3) return false;
	for (const auto& s : c.steps) if (!*comboStepLabel(s)) return false;
	return true;
}

std::string planComboStep(const std::string& s, const ComboContext& c) {
	if (s == "get-up") return c.ground && !c.top ? "rise" : "skip";
	if (s == "takedown") { if (c.ground) return c.top ? "hold" : "skip"; if (c.tied) return c.close ? "shot" : "close"; return c.gap <= 1.25 ? "enter" : "approach"; }
	if (s == "clinch-entry") return c.ground || c.tied ? "skip" : c.gap <= 1.25 ? "enter" : "approach";
	if (s == "close-clinch") return c.tied && !c.ground ? "close" : c.ground ? "skip" : c.gap <= 1.25 ? "enter" : "approach";
	return c.ground ? "skip" : "strike";
}

bool sequenceStrikeAllowed(const std::string& s, const std::string& mode, bool ground, bool canGroundStrike) {
	if (!*strikeLabel(s)) return false;
	if (ground) return canGroundStrike && (s == "leadHook" || s == "rearHook");
	if (mode == "free") return true;
	if (mode == "clinch") { static const std::set<std::string> ok{"leadElbow", "rearElbow", "leadKnee", "rearKnee", "leadHook", "rearHook", "leadBodyHook", "rearBodyHook"}; return ok.count(s) > 0; }
	return false;
}

bool sameTrigger(const Combo& a, const Combo& b) { return a.button == b.button && a.relative == b.relative && a.directions == b.directions; }

bool overlappingTrigger(const Combo& a, const Combo& b) {
	if (a.button != b.button) return false;
	if (a.directions == b.directions) return true;
	if (a.relative == b.relative) return false;
	std::vector<std::string> m; for (auto& d : a.directions) m.push_back(mirrorSector(d));
	return m == b.directions;
}

void GestureHistory::update(double x, double z, double now) {
	const std::string d = sector(x, z);
	if (d != last) { last = d; if (!d.empty()) edges.push_back({d, now}); }
	std::vector<Edge> kept; for (auto& e : edges) if (now - e.time <= maxAge) kept.push_back(e);
	if (kept.size() > 24) kept.erase(kept.begin(), kept.end() - 24);
	edges = kept;
}

std::vector<std::string> GestureHistory::sequence() const { std::vector<std::string> s; for (auto& e : edges) s.push_back(e.dir); return s; }

GestureHistory::Capture GestureHistory::capture(double now, int facing, bool relative) const {
	std::vector<Edge> e; for (auto& x : edges) if (now - x.time <= maxAge) e.push_back(x);
	Capture c;
	for (auto& x : e) c.directions.push_back(relative && facing < 0 ? mirrorSector(x.dir) : x.dir);
	c.chord = !e.empty() && e.back().dir == last && now - e.back().time <= FINAL_CHORD_MS && now >= e.back().time;
	c.withinRuntime = !e.empty() && now - e.front().time <= SEQUENCE_WINDOW_MS;
	return c;
}

const Combo* GestureHistory::match(const std::string& a, double now, const std::vector<Combo>& combos, int facing) const {
	const Combo* best = nullptr;
	for (const Combo& c : combos) {
		const Capture cap = capture(now, facing, c.relative);
		const auto& seq = cap.directions;
		if (!cap.chord || c.button != a || !validDirections(c.directions) || c.directions.size() > seq.size()) continue;
		bool ok = true; for (size_t i = 0; i < c.directions.size(); i++) if (c.directions[i] != seq[seq.size() - c.directions.size() + i]) { ok = false; break; }
		// Array.sort is stable: the first of equally long matches wins.
		if (ok && (!best || c.directions.size() > best->directions.size())) best = &c;
	}
	return best;
}

const GripTraits& gripTraits(const std::string& g) {
	static const std::map<std::string, GripTraits> T = {{"classic", {2, true, 2.0 / 3}}, {"double-wrist", {2, false, 2.0 / 3}}, {"lead-collar-biceps", {2, true, 2.0 / 3}},
		{"double-collar", {2, false, .5}}, {"crossface", {2, false, .5}}, {"double-underhooks", {2, false, .85}}};
	auto it = T.find(g); return it == T.end() ? T.at("classic") : it->second;
}

std::string gripForButton(const std::string& b) {
	static const std::map<std::string, std::string> M = {{"jab", "double-wrist"}, {"cross", "lead-collar-biceps"}, {"leadHook", "double-collar"}, {"rearHook", "crossface"}, {"leadKick", "double-underhooks"}, {"rearKick", "classic"}};
	auto it = M.find(b); return it == M.end() ? "" : it->second;
}

std::string styleGrip(const std::string& s) {
	if (s == "boxer" || s == "kickboxer" || s == "topknot") return "crossface";
	if (s == "wrestler" || s == "bjj" || s == "chinstrap") return "double-underhooks";
	if (s == "muay-thai") return "double-collar";
	if (s == "undercut") return "double-wrist";
	return "lead-collar-biceps";
}

double retreatWindow(const std::string& g, int owner, int defender) { return g == "crossface" && owner == defender ? 1 : g == "double-underhooks" && owner != defender ? .5 : 2.0 / 3; }

bool maintainedGripStrikeAllowed(const std::string& g, bool owner, const std::string& strike) {
	std::string l = strike; for (auto& c : l) c = (char)std::tolower((unsigned char)c);
	return !owner || gripTraits(g).maintainedHandStrikes || l.find("knee") != std::string::npos;
}

double holderExitWindow(const std::string& g, bool owner) { return owner ? gripTraits(g).exitSeconds : 2.0 / 3; }

std::array<Vec3, 2> gripTargets(const std::string& grip, bool owner, const Landmarks& o, const Vec3& dir, int lead) {
	const Vec3 side(-dir.z, 0, dir.x);
	auto at = [&](const Vec3& p, double f, double s, double y = 0) { return p + dir * f + side * s + Vec3(0, y, 0); };
	auto collar = [&](double s) { return at(o.neck, .075, s, .10); };
	auto frame = [&](double s) { return at(o.chest, -.12, s, .04); };
	if (!owner) {
		if (grip == "double-underhooks") return {at(o.rightBiceps, -.04, -.02), at(o.leftBiceps, -.04, .02)};
		if (grip == "double-wrist") return {at(o.leftWrist, -.06, -.03), at(o.rightWrist, -.06, .03)};
		if (grip == "double-collar") return {at(o.abdomen, -.12, -.19), at(o.abdomen, -.12, .19)};
		if (grip == "lead-collar-biceps") return {at(o.rightBiceps, -.05, 0), frame(.17)};
		if (grip == "crossface") return {frame(-.18), at(o.leftBiceps, -.05, .05)};
	}
	if (grip == "double-underhooks") return {at(o.chest, .19, -.21, .13), at(o.chest, .19, .21, .13)};
	if (grip == "double-wrist") return {o.rightWrist, o.leftWrist};
	if (grip == "double-collar") return {collar(-.11), collar(.11)};
	if (grip == "lead-collar-biceps") { std::array<Vec3, 2> a{collar(-.10), o.leftBiceps}; if (lead != 0) std::swap(a[0], a[1]); return a; }
	if (grip == "crossface") return {at(o.head, -.07, .17, -.06), frame(.17)};
	return {o.rightBiceps, collar(.085)};
}

std::array<Vec3, 2> rangedGripTargets(const std::string& grip, bool owner, const Landmarks& other, const Vec3& elbow, const Vec3& fore, const Vec3& dir, double gap, int lead) {
	const Vec3 lateral(-dir.z, 0, dir.x); const double w = smoothstep(gap, .88, 1.18);
	// In the web code the close neck target is built by mutating a clone of the neck, and that
	// same moved point is what the custom grips then aim from.
	const Vec3 neck = other.neck.lerp(other.head, .28) + dir * .075 + lateral * .085;
	const std::array<Vec3, 2> closeT{elbow.lerp(fore, .28) + dir * -.025, neck};
	const std::array<Vec3, 2> extended{fore + dir * -.08, other.chest + dir * -.12 + lateral * .16 + Vec3(0, .10, 0)};
	std::array<Vec3, 2> out;
	if (grip != "classic") {
		Landmarks l = other; l.neck = neck;
		const auto t = gripTargets(grip, owner, l, dir, lead);
		for (int j = 0; j < 2; j++) out[j] = t[j].lerp(extended[j], grip == "crossface" ? std::max(.25, w) : w * .65);
		return out;
	}
	for (int j = 0; j < 2; j++) out[j] = closeT[j].lerp(extended[j], w);
	return out;
}

bool GripBook::choose(int i, const std::string& grip) {
	if (choices[i].grip == grip) return false;
	choices[i] = {grip, grip == "classic" ? std::numeric_limits<double>::infinity() : (double)++next};
	return true;
}

double GripBook::retreat(int defender, int attacker) const {
	const bool cross = choices[defender].grip == "crossface", under = choices[attacker].grip == "double-underhooks";
	if (cross && under) return 2.0 / 3;
	return cross ? 1 : under ? .5 : 2.0 / 3;
}

GripBook::Resolution GripBook::resolution(int a, int b) const {
	const std::string &x = choices[a].grip, &y = choices[b].grip; const int neutral = std::min(a, b);
	if (x == "classic" && y == "classic") return {neutral, "classic", "neutral"};
	if (x == "classic" || y == "classic") { const int owner = x == "classic" ? b : a; return {owner, choices[owner].grip, "single-custom"}; }
	const bool opposed = (x == "crossface" && y == "double-underhooks") || (y == "crossface" && x == "double-underhooks");
	return {neutral, "classic", x == y ? "unresolved-same" : opposed ? "opposed-modifiers" : "unresolved-matchup"};
}

} // namespace tttc
