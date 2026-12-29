#include "TTTCDefenseBrain.h"
#include "TTTCCombatShared.h"
#include <algorithm>
#include <cmath>

namespace tttc {

namespace {
bool has(const std::string& s, const char* w) { return s.find(w) != std::string::npos; }
bool hasI(const std::string& s, const char* w) {
	std::string l = s; for (auto& c : l) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
	return l.find(w) != std::string::npos;
}
const char* const KINDS[4] = {"block", "parry", "slip", "roll"};
// DEFENSE_WEIGHTS[family] = {block, parry, slip, roll}
const double* weights(const std::string& f) {
	static const std::map<std::string, std::array<double, 4>> W = {
		{"straight", {.30, .25, .35, .10}}, {"hook", {.40, .05, .10, .45}}, {"overhand", {.35, .05, .25, .35}}, {"uppercut", {.60, .15, .20, .05}},
		{"bodyShot", {.80, .10, .05, .05}}, {"elbow", {.65, .05, .10, .20}}, {"knee", {.86, .10, .02, .02}}, {"highKick", {.65, .05, .10, .20}},
		{"bodyKick", {.86, .10, .02, .02}}, {"lowKick", {1, 0, 0, 0}}};
	return W.at(f).data();
}
const double BASE_SUCCESS[4] = {.90, .55, .62, .60}, REACTION[4] = {.10, .17, .16, .19};
double combo(const std::string& a, const std::string& b) {
	static const std::map<std::string, double> C = {{"slip>roll", 1.8}, {"block>roll", 1.6}, {"roll>slip", 1.4}, {"parry>slip", 1.5}, {"slip>slip", 1.25},
		{"roll>block", 1.2}, {"parry>block", 1.2}, {"block>slip", 1.3}};
	auto it = C.find(a + ">" + b); return it == C.end() ? 0 : it->second;
}
constexpr double LOAD_DECAY = .9, LOAD_STEP = 1, LOAD_PENALTY = .18, MIN_LOAD_FACTOR = .35, MAX_SUCCESS = .92;
double ramp(double x) { return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); }
std::string label(const std::string& kind, const std::string& comboLabel) {
	if (!comboLabel.empty()) return comboLabel;
	return kind == "block" ? "Block" : kind == "parry" ? "Parry" : kind == "slip" ? "Slip" : "Roll";
}
uint32_t imul(uint32_t a, uint32_t b) { return a * b; }
const Vec3 UP(0, 1, 0);
}

std::string strikeFamily(const std::string& s) {
	if (has(s, "LowKick")) return "lowKick";
	if (has(s, "BodyKick") || s == "leadKick" || s == "rearKick") return "bodyKick";
	if (has(s, "HighKick")) return "highKick";
	if (hasI(s, "knee")) return "knee";
	if (hasI(s, "elbow")) return "elbow";
	if (hasI(s, "uppercut")) return "uppercut";
	if (has(s, "BodyPunch") || has(s, "BodyHook")) return "bodyShot";
	if (has(s, "Overhand")) return "overhand";
	if (hasI(s, "hook")) return "hook";
	return "straight";
}

const DefensePlan* DefenseBrain::plan(int attacker, int serial) const {
	for (auto& p : plans) if (p.attacker == attacker && p.serial == serial) return &p;
	return nullptr;
}
DefensePlan* DefenseBrain::plan(int attacker, int serial) {
	for (auto& p : plans) if (p.attacker == attacker && p.serial == serial) return &p;
	return nullptr;
}

std::vector<DefensePlan> DefenseBrain::update(double dt, double now, bool on) {
	if (on && !guarding) guardSince = now;
	if (!on) guardSince = -1;
	guarding = on; load = std::max(0.0, load - dt * LOAD_DECAY);
	std::vector<DefensePlan> done, keep;
	for (auto& p : plans) if (now > p.end) done.push_back(p);
	for (auto& p : plans) if (now <= p.end) keep.push_back(p);
	plans = keep; return done;
}

const DefensePlan* DefenseBrain::incoming(const Incoming& o) {
	if (has(o.attacker, o.serial)) return plan(o.attacker, o.serial);
	const std::string family = strikeFamily(o.strike);
	const double contact = o.strikeStart + o.duration * CONTACT_FRACTION, available = contact - o.now;
	if (available <= .02) return nullptr;
	const double guardAge = guardSince < 0 ? 0 : o.strikeStart - guardSince;
	const bool read = o.aiRead ? o.roll() < *o.aiRead : guardAge <= READ_WINDOW;
	const bool shell = !read && guardAge >= SHELL_AFTER;
	const double loadFactor = std::max(MIN_LOAD_FACTOR, 1 - LOAD_PENALTY * load);
	auto timing = [&](int k) { const double late = REACTION[k] - (read ? .07 : 0) - available; return late <= 0 ? 1 : std::max(0.0, 1 - late / .10); };
	const std::optional<Last> prev = last && o.now - last->time <= COMBO_WINDOW ? last : std::nullopt;
	const double* base = weights(family); double w[4], total = 0;
	for (int k = 0; k < 4; k++) {
		double v = base[k];
		if (k != 0) v *= read ? 1.6 : shell ? .45 : 1; else if (shell) v *= 1.3;
		if (prev) { const double c = combo(prev->kind, KINDS[k]); v *= c != 0 ? c : 1; }
		if (timing(k) < .3) v *= .3;
		w[k] = v;
	}
	for (int k = 0; k < 4; k++) total += w[k];
	double pick = o.roll() * total; int kind = 0;
	for (int k = 0; k < 4; k++) { pick -= w[k]; if (pick <= 0) { kind = k; break; } }
	const double chance = std::min(MAX_SUCCESS, BASE_SUCCESS[kind] * loadFactor * timing(kind) * (read ? 1.15 : shell ? .9 : 1));
	const bool success = o.roll() < chance;
	const std::string kindName = KINDS[kind];
	const double side = kindName == "slip" ? (family == "hook" ? -o.armSide : o.roll() < .65 ? o.armSide : -o.armSide) : o.armSide;
	std::string comboLabel;
	if (prev && combo(prev->kind, kindName) != 0) comboLabel = label(prev->kind, "") + " then " + kindName;
	const double lead = std::min(available, REACTION[kind]);
	const double start = success ? contact - lead - .04 : contact - .01;
	DefensePlan p{o.attacker, o.serial, o.strike, family, kindName, success, read, shell, chance, start, o.strikeStart + o.duration + .12, side, o.armSide,
		comboLabel, label(kindName, comboLabel)};
	plans.push_back(p); load += LOAD_STEP; last = Last{kindName, o.now, side, o.attacker};
	counts[kindName]++; if (!comboLabel.empty()) counts["combo"]++; if (!success) counts["failed"]++; lastLabel = p.label;
	return &plans.back();
}

HeadOffset DefenseBrain::headOffset(double now) const {
	HeadOffset o;
	for (const auto& p : plans) {
		if (p.kind != "slip" && p.kind != "roll") continue;
		const double t = now - p.start; if (t <= 0) continue;
		const double into = ramp(t / .08), out = 1 - ramp((now - (p.end - .14)) / .14), w = std::min(into, out); if (w <= 0) continue;
		if (p.kind == "slip") { o.lateral += p.side * .30 * w; o.down += .07 * w; o.back += .04 * w; }
		else { const double u = ramp(t / .30); o.lateral += p.side * (-.08 + .24 * u) * w; o.down += .34 * w; o.back += .03 * w; }
	}
	return o;
}
std::vector<HandWork> DefenseBrain::handWork(double now) const {
	std::vector<HandWork> out;
	for (const auto& p : plans) {
		const double t = now - p.start; if (t <= 0) continue;
		const double w = std::min(ramp(t / .08), 1 - ramp((now - (p.end - .12)) / .12)); if (w <= 0) continue;
		const std::string& f = p.family;
		if (p.kind == "parry" && p.success) out.push_back({p.side, "parry", w, ramp(t / .16)});
		else if (p.kind == "block" && p.success && (f == "hook" || f == "overhand" || f == "highKick" || f == "elbow")) out.push_back({p.armSide, "cover", w, 0});
		else if (p.kind == "block" && p.success && (f == "bodyShot" || f == "bodyKick" || f == "knee")) out.push_back({p.armSide, "elbow", w, 0});
	}
	return out;
}
GuardCover DefenseBrain::guardCovers(int attacker, int serial) const {
	const DefensePlan* p = plan(attacker, serial); if (!p) return {true, true, false};
	if (p->kind == "slip" || p->kind == "roll") return {false, false, false};
	if (p->kind == "parry" && !p->success) return {p->side > 0, p->side < 0, false};
	return {true, true, p->kind == "parry" && p->success};
}
double DefenseBrain::cleanHitScale(int attacker, int serial) const {
	const DefensePlan* p = plan(attacker, serial); if (!p || p->success) return 1;
	const bool into = (p->kind == "slip" && (p->family == "hook" || p->family == "overhand") && p->side == p->armSide) ||
		(p->kind == "roll" && (p->family == "knee" || p->family == "uppercut" || p->family == "bodyKick"));
	return into ? 1.2 : 1;
}

std::function<double()> defenseRandom(uint32_t seed, int defender, int attacker, int serial) {
	uint32_t h = seed ^ imul(static_cast<uint32_t>(defender + 1), 0x9e3779b1u) ^ imul(static_cast<uint32_t>(attacker + 7), 0x85ebca6bu) ^ imul(static_cast<uint32_t>(serial + 13), 0xc2b2ae35u);
	return [h]() mutable {
		h = h + 0x6d2b79f5u; uint32_t t = h;
		t = (t ^ (t >> 15)) * (t | 1u);
		t ^= t + (t ^ (t >> 7)) * (t | 61u);
		return static_cast<double>(t ^ (t >> 14)) / 4294967296.0;
	};
}
double aiGuardChance(const std::string& mode, double styleGuard) {
	static const std::map<std::string, double> M = {{"idle", 0}, {"defensive", 1}, {"hunt", .40}, {"grappler", .45}, {"clinch-attacker", .35}, {"ground-pound", .30}, {"pressure", .30}};
	auto it = M.find(mode); return it == M.end() ? styleGuard : it->second;
}

namespace {
const char* const UPPER[] = {"abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove"};
constexpr double MAX_LEAN = .70;
}

std::map<std::string, Vec3> leanHead(BodyPose& p, const Vec3& move) {
	std::map<std::string, Vec3> out;
	if (move.lengthSq() < 1e-8 || !p.count("pelvis") || !p.count("head")) return out;
	std::map<std::string, Vec3> before; for (auto& e : p) before[e.first] = e.second.p;
	const Vec3 forward = Vec3(1, 0, 0).applyQuaternion(p["pelvis"].q).flat().normalized();
	Vec3 ankles[2];
	for (int k = 0; k < 2; k++) { const JointPose& s = p[k == 0 ? "leftShin" : "rightShin"]; ankles[k] = s.p + Vec3(0, -.20, 0).applyQuaternion(s.q); }
	const double drop = std::max(0.0, -move.y) * .80; const Vec3 hips = Vec3(move.x, 0, move.z) * .25 + Vec3(0, -drop, 0);
	p["pelvis"].p += hips; for (const char* nm : UPPER) { auto it = p.find(nm); if (it != p.end()) it->second.p += hips; }
	for (int k = 0; k < 2; k++) {
		const std::string s = k == 0 ? "left" : "right";
		const Vec3 hip = p["pelvis"].p + Vec3(0, -.06, k == 0 ? -.15 : .15).applyQuaternion(p["pelvis"].q), reach = ankles[k] - hip;
		const Vec3 ankle = reach.length() > .815 ? hip + reach.withLength(.815) : ankles[k], knee = solve2BoneIK(hip, ankle, .42, .40, forward);
		p[s + "Thigh"] = {hip.lerp(knee, .5), safeLimbQuat(hip, knee, &forward, &UP)};
		p[s + "Shin"] = {knee.lerp(ankle, .5), safeLimbQuat(knee, ankle, &forward, &UP)};
	}
	const Vec3 pivot = p["pelvis"].p, from = p["head"].p - pivot, to = before["head"] + move - pivot;
	if (from.lengthSq() > 1e-6 && to.lengthSq() > 1e-6) {
		const Quat full = Quat::fromUnitVectors(from.normalized(), to.normalized());
		const double angle = 2 * js::acos(std::min(1.0, std::abs(full.w)));
		const Quat q = angle > MAX_LEAN ? Quat().slerp(full, MAX_LEAN / angle) : full;
		for (const char* nm : UPPER) { auto it = p.find(nm); if (it == p.end()) continue; it->second.p = (it->second.p - pivot).applyQuaternion(q) + pivot; it->second.q = q * it->second.q; }
	}
	for (auto& e : p) { auto b = before.find(e.first); if (b != before.end()) { const Vec3 d = e.second.p - b->second; if (d.lengthSq() > 1e-10) out[e.first] = d; } }
	return out;
}

void placeGlove(BodyPose& p, const std::string& side, Vec3 goal, const Vec3& dir) {
	if (!p.count(side + "UpperArm") || !p.count(side + "Forearm") || !p.count(side + "Glove")) return;
	const JointPose u = p[side + "UpperArm"]; const Vec3 lateral(-dir.z, 0, dir.x), shoulder = u.p + Vec3(0, .175, 0).applyQuaternion(u.q);
	const Vec3 v = goal - shoulder; if (v.length() > .64) goal = shoulder + v.withLength(.64);
	const Vec3 elbow = solve2BoneIK(shoulder, goal, .35, .31, lateral * ((side == "left" ? -1 : 1) * .20) + Vec3(0, -.94, 0));
	p[side + "UpperArm"] = {shoulder.lerp(elbow, .5), safeLimbQuat(shoulder, elbow, &dir, &UP)};
	p[side + "Forearm"] = {elbow.lerp(goal, .5), safeLimbQuat(elbow, goal, &dir, &UP)};
	p[side + "Glove"].p = goal; p[side + "Glove"].q = safeGloveQuat(elbow, goal, dir);
}

std::map<std::string, Vec3> applyDefense(BodyPose& p, const Vec3& dir, const DefenseBrain& brain, double now) {
	const Vec3 lateral(-dir.z, 0, dir.x); const HeadOffset o = brain.headOffset(now);
	const std::map<std::string, Vec3> shift = leanHead(p, lateral * o.lateral + dir * -o.back + Vec3(0, -o.down, 0));
	for (const HandWork& h : brain.handWork(now)) {
		const std::string side = h.side > 0 ? "right" : "left"; auto g = p.find(side + "Glove"); if (g == p.end()) continue;
		const Vec3 head = p["head"].p;
		const Vec3 goal = h.kind == "parry" ? head + dir * .27 + lateral * (h.side * (.10 - .24 * h.sweep)) + Vec3(0, -.04, 0)
			: h.kind == "cover" ? head + lateral * (h.side * .13) + dir * .06 + Vec3(0, .02, 0)
			: p["abdomen"].p + lateral * (h.side * .15) + dir * .13 + Vec3(0, .03, 0);
		placeGlove(p, side, g->second.p.lerp(goal, h.w), dir);
	}
	return shift;
}

} // namespace tttc
