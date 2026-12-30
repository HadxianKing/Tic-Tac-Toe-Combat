#include "TTTCFighterBrain.h"
#include <cmath>
#include <map>

namespace tttc {

std::string bandOf(double gap, bool tied) { return tied ? "clinch" : gap > 1.65 ? "outside" : gap > 1.30 ? "kicking" : gap > 1.02 ? "boxing" : "pocket"; }

const StyleBrain& brainFor(const std::string& id) {
	// STYLE_BRAINS (research summary per style in simulator/STYLE-BRAINS.md). Weights are relative.
	static const std::map<std::string, StyleBrain> B = {
		{"classic", {"boxing", {{"leadLeap", 1}, {"leadLowKick", 1}}, {{"rearLowKick", 2}, {"rearBodyKick", 2}, {"leadKick", 1}, {"rearHighKick", 1}, {"jab", 1}},
			{{"jab", 3}, {"cross", 3}, {"leadHook", 2}, {"leadBodyPunch", 1}, {"rearLowKick", 1}}, {{"leadHook", 2}, {"rearHook", 2}, {"leadUppercut", 1}, {"rearUppercut", 1}, {"leadBodyHook", 1}, {"leadKnee", 1}},
			{{"knee", 2}, {"elbow", 2}, {"punch", 2}, {"drive", 2}, {"shoot", 3}, {"break", 3}}, .30, .33, .30, .40, 3, .60, .30, {{"cross", 2}, {"leadHook", 2}, {"rearUppercut", 1}}}},
		{"boxer", {"boxing", {{"leadLeap", 1}}, {{"leadLeap", 1}, {"rearLeap", 1}, {"jab", 2}}, {{"jab", 4}, {"cross", 3}, {"leadHook", 2}, {"leadBodyPunch", 2}, {"rearBodyPunch", 1}},
			{{"leadHook", 3}, {"rearHook", 2}, {"leadUppercut", 2}, {"rearUppercut", 2}, {"leadBodyHook", 2}, {"rearBodyHook", 2}},
			{{"punch", 3}, {"break", 5}, {"drive", 1}}, .04, 0, .45, .55, 4, .70, .30, {{"cross", 3}, {"leadHook", 2}, {"rearUppercut", 1}}}},
		{"undercut", {"pocket", {{"leadLeap", 1}, {"rearOverhand", 1}}, {{"jab", 2}, {"leadLeap", 1}}, {{"jab", 2}, {"cross", 2}, {"leadHook", 2}, {"leadBodyHook", 2}},
			{{"leadHook", 3}, {"rearHook", 3}, {"leadBodyHook", 3}, {"rearBodyHook", 2}, {"leadUppercut", 2}, {"rearUppercut", 2}},
			{{"punch", 4}, {"drive", 2}, {"break", 3}}, .15, .05, .20, .20, 5, .85, .20, {{"leadHook", 2}, {"leadBodyHook", 2}}}},
		{"muay-thai", {"clinch", {{"leadKick", 2}, {"rearBodyKick", 1}}, {{"rearBodyKick", 3}, {"rearLowKick", 2}, {"leadKick", 2}, {"rearHighKick", 2}},
			{{"jab", 2}, {"cross", 2}, {"rearBodyKick", 2}, {"rearKnee", 1}}, {{"leadElbow", 3}, {"rearElbow", 3}, {"rearKnee", 2}, {"leadKnee", 1}},
			{{"knee", 7}, {"elbow", 4}, {"drive", 1}, {"break", .5}}, .70, .08, .30, .30, 3, .65, .25, {{"rearBodyKick", 2}, {"rearElbow", 1}, {"cross", 1}}, .95}},
		{"kickboxer", {"kicking", {{"leadKick", 2}, {"leadLeap", 1}}, {{"rearLowKick", 3}, {"leadLowKick", 2}, {"rearBodyKick", 2}, {"rearHighKick", 2}, {"leadHighKick", 1}, {"jab", 1}},
			{{"jab", 2}, {"cross", 2}, {"leadHook", 1}, {"rearLowKick", 2}}, {{"leadHook", 2}, {"rearUppercut", 2}, {"rearKnee", 3}, {"leadKnee", 2}},
			{{"knee", 5}, {"break", 4}, {"punch", 1}}, .10, .03, .35, .60, 3, .70, .30, {{"rearLowKick", 2}, {"cross", 2}, {"leadHook", 1}}, .85}},
		{"topknot", {"kicking", {{"leadKick", 1}}, {{"jab", 2}, {"leadLowKick", 1}, {"rearBodyKick", 1}}, {{"jab", 2}, {"cross", 1}}, {{"leadHook", 3}, {"rearUppercut", 1}},
			{{"break", 6}, {"elbow", 1}, {"knee", 1}}, .10, .08, .75, .75, 2, .30, .30, {{"leadHook", 3}, {"cross", 3}, {"rearUppercut", 1}}}},
		{"bjj", {"clinch", {{"jab", 1}}, {{"jab", 2}, {"leadLowKick", 1}}, {{"jab", 3}, {"cross", 1}}, {{"leadHook", 1}, {"leadKnee", 1}},
			{{"shoot", 5}, {"drive", 2}, {"knee", 1}}, .75, .55, .15, .15, 2, .35, .25, {{"jab", 1}}}},
		{"wrestler", {"clinch", {{"jab", 1}}, {{"jab", 2}, {"cross", 1}}, {{"jab", 2}, {"cross", 2}, {"leadBodyPunch", 1}}, {{"leadHook", 1}, {"rearUppercut", 1}},
			{{"shoot", 6}, {"drive", 3}, {"punch", 1}}, .85, .85, .20, .10, 2, .40, .20, {{"cross", 1}}}},
		{"chinstrap", {"clinch", {{"jab", 1}}, {{"jab", 2}, {"leadLowKick", 1}}, {{"jab", 2}, {"cross", 1}, {"leadBodyPunch", 1}}, {{"leadKnee", 1}, {"leadHook", 1}},
			{{"drive", 4}, {"shoot", 4}, {"knee", 3}, {"punch", 1}}, .85, .70, .20, .15, 2, .40, .25, {{"cross", 1}}, .75}},
		{"mustache", {"boxing", {{"leadKick", 1}}, {{"jab", 2}, {"rearLowKick", 1}}, {{"jab", 2}, {"cross", 2}, {"leadHook", 1}}, {{"leadHook", 2}, {"rearUppercut", 1}, {"leadKnee", 1}},
			{{"shoot", 4}, {"knee", 2}, {"elbow", 1}, {"drive", 2}, {"break", 2}}, .45, .50, .55, .45, 2, .45, .30, {{"cross", 2}, {"leadHook", 2}}}},
	};
	auto it = B.find(id); return it == B.end() ? B.at("classic") : it->second;
}

std::string pickWeighted(GroundRandom& rng, const Weighted& list) {
	double total = 0; for (auto& e : list) total += e.second;
	double r = rng.next() * total;
	for (auto& e : list) { r -= e.second; if (r <= 0) return e.first; }
	return list.back().first;
}

BrainOutput FighterBrain::step(const BrainInput& x) {
	const StyleBrain& s = *style; GroundRandom& r = rng; BrainOutput out;
	if (x.now >= circleUntil) { circle = r.next() < .5 ? 1 : -1; circleUntil = x.now + r.range(1.8, 4); }
	const std::string band = bandOf(x.gap, x.tied); const bool hurt = x.opponentLife < .30, tired = x.ownLife < s.recover && !hurt;
	// Clinch: a held plan of knees, elbows, short punches, driving, a takedown or a break.
	if (x.tied) {
		out.state = "engage";
		if (x.now >= clinchUntil) {
			Weighted list;
			if (tired) { list.push_back({"break", 3}); for (auto& e : s.clinch) if (e.first != "shoot") list.push_back(e); } else list = s.clinch;
			clinchMove = pickWeighted(r, list);
			clinchUntil = x.now + (clinchMove == "shoot" ? r.range(2, 3.2) : r.range(.7, 1.6));
		}
		const std::string& m = clinchMove;
		out.drive = m == "drive"; out.breakTie = m == "break"; out.defend = m == "drive" || m == "break"; out.shoot = m == "shoot";
		if ((m == "knee" || m == "elbow" || m == "punch") && x.canStrike && r.next() < (s.clinchOutput >= 0 ? s.clinchOutput : s.output))
			out.strike = m == "knee" ? (r.next() < .5 ? "rearKnee" : "leadKnee") : m == "elbow" ? (r.next() < .5 ? "leadElbow" : "rearElbow")
				: pickWeighted(r, {{"leadBodyHook", 2}, {"rearBodyHook", 2}, {"leadUppercut", 1}, {"rearUppercut", 1}});
		return out;
	}
	// Recover: back off with the hands up, circle, jab or teep if rushed.
	if (tired) {
		out.state = "recover";
		if (x.gap < 1.7) { out.along = -.9; out.side = .35 * circle; } else out.side = .65 * circle;
		if (x.gap < 1.35 && x.canStrike && r.next() < .25) {
			const std::pair<std::string, double>* kick = nullptr; for (auto& e : s.kicking) if (e.first.find("Kick") != std::string::npos) { kick = &e; break; }
			out.strike = kick && r.next() < .5 ? kick->first : "jab";
		}
		return out;
	}
	// Swarm a hurt opponent: close fast, power shots.
	if (hurt) {
		out.state = "swarm"; out.along = x.gap > 1.25 ? 1.25 : .25;
		if (x.gap < 1.3 && x.canStrike) out.strike = pickWeighted(r, {{"cross", 3}, {"rearOverhand", 2}, {"leadHook", 2}, {"rearUppercut", 2}});
		if (band == "pocket" && x.now >= nextTie) { nextTie = x.now + 1; if (r.next() < s.tie * .5) out.tie = true; }
		return out;
	}
	// Counter: the opponent just threw; answer once per strike, a beat later.
	if (x.opponentStriking && x.opponentStruckAt != lastOpponentStrike) { lastOpponentStrike = x.opponentStruckAt; if (x.gap < 1.35 && r.next() < s.counter) counterAt = x.now + .10; }
	if (counterAt > 0 && x.now >= counterAt) {
		counterAt = -1;
		if (x.canStrike && x.gap < 1.35) { out.state = "counter"; out.strike = pickWeighted(r, s.counterStrikes); out.side = .5 * circle; return out; }
	}
	// Exit angle after a burst: step off the line.
	if (x.now < exitUntil) { out.state = "exit"; out.side = .9 * circle; out.along = -.2; return out; }
	// Distance: move to the style's preferred band, then hold it with light circling.
	static const char* const order[] = {"pocket", "boxing", "kicking", "outside"};
	auto indexOf = [](const std::string& b) { for (int k = 0; k < 4; k++) if (b == order[k]) return k; return -1; };
	const std::string& want = s.prefer; const int wi = want == "clinch" ? 0 : indexOf(want), bi = indexOf(band);
	if (bi > wi) out.along = x.gap > 2.4 ? .85 : .7;
	else if (bi < wi) { out.along = x.atFence ? 0 : -.55; out.side = .45 * circle; }
	else { out.side = .35 * circle; out.along = (r.next() - .5) * .3; }
	// A clinch grab is a decision, rolled about once a second in reach, not every tick.
	if (x.gap <= 1.25 && x.now >= nextTie) { nextTie = x.now + r.range(.7, 1.2); if (r.next() < (want == "clinch" ? s.tie : s.tie * .6)) out.tie = true; }
	// Strikes for the band it is in; a burst of up to `combo` strikes, then maybe an exit angle.
	if ((x.canStrike && band != "outside") || (x.canStrike && band == "outside" && x.gap < 2.0)) {
		if (combo > 0 || x.now >= nextDecision) {
			if (combo > 0 || r.next() < s.output) {
				out.strike = pickWeighted(r, s.strikes(band));
				combo = combo > 0 ? combo - 1 : static_cast<int>(std::floor(r.next() * s.combo));
				if (combo == 0 && r.next() < s.exit) exitUntil = x.now + r.range(.35, .6);
			}
			nextDecision = x.now + r.range(.25, .6);
		}
	}
	return out;
}

} // namespace tttc
