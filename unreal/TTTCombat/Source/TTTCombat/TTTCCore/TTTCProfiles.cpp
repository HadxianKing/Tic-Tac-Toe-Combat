#include "TTTCProfiles.h"
#include "TTTCLooks.h"
#include <map>

namespace tttc {

static const std::map<std::string, Profile>& table() {
	static const std::map<std::string, Profile> P = {
		{"classic", {"Balanced MMA", .42, .35, .65, 1.2, .35, .35, .48, .35}},
		{"boxer", {"Boxing / punch first", .05, 0, .92, 1.12, .70, .70, .25, .92}},
		{"muay-thai", {"Muay Thai / clinch striker", .76, .12, .82, 1.25, .42, .48, .40, .16}},
		{"kickboxer", {"Kickboxing / outside striker", .12, .04, .88, 1.55, .30, .42, .34, .82}},
		{"bjj", {"BJJ / positional grappler", .84, .68, .35, 1.4, .30, .55, .22, .15, "guard", true}},
		{"wrestler", {"Wrestling / entry and control", .94, .95, .14, 1.55, .22, .35, 0, .06, "scramble", true}},
		{"topknot", {"Counter striker", .20, .15, .60, 1.6, .28, .75, .30, .70}},
		{"undercut", {"Pressure boxer", .28, .12, .90, 1.06, .62, .38, .48, .48}},
		{"chinstrap", {"Control grappler", .86, .85, .30, 1.35, .35, .55, .28, .10, "scramble", true}},
		{"mustache", {"Mixed counter grappler", .50, .48, .58, 1.3, .45, .50, .40, .40, "", true}}};
	return P;
}

const Profile* modeStyle(const std::string& mode) {
	// MODE-003: the one style every computer fighter uses in a chosen mode other than Fight nearest / MMA.
	static const std::map<std::string, Profile> M = {{"hunt", {"Approach + strike", 0, 0, .85, 1.12, .40, .40, .50, .30}}};
	auto it = M.find(mode); return it == M.end() ? nullptr : &it->second;
}
const Profile& profileFor(const std::string& id) { auto it = table().find(baseStyle(id)); return it == table().end() ? table().at("classic") : it->second; }
std::vector<std::string> profileIds() { std::vector<std::string> v; for (auto& [k, p] : table()) v.push_back(k); return v; }

double choice(double t, double salt) { const double x = js::sin(t * 127.1 + salt * 311.7) * 43758.5453; return x - std::floor(x); }

OpponentDecision ProfileOpponent::standing(double dt, const OpponentView& v, const Actions& shared, Actions& own) {
	const Profile& p = profileFor(skin);
	OpponentDecision d;
	const double beat = std::floor(v.clock / 1.6);
	d.wantClinch = choice(beat, 3) < p.clinch || (v.health[1] < v.maxHP[1] * .30 && p.clinch < .2);
	d.wantShot = choice(std::floor(v.clock / 6), 7) < p.shot;
	d.pressure = d.wantClinch && own.punch.empty();
	d.enterClinch = d.wantClinch && v.bothStanding && shared.mode == "free" && v.autoClinchCooldown == 0 && v.gap <= CLINCH_ENTRY_RANGE && shared.punch.empty();
	if (d.enterClinch) entered = true; else if (shared.mode == "free") entered = false;
	d.guard = choice(beat, 11) < p.guard && shared.mode == "free";
	d.intent.down = d.wantShot; d.intent.up = !d.wantShot && p.shot > .45; d.intent.striking = !own.punch.empty();
	const bool inTie = shared.mode == "clinch" || shared.mode == "exiting";
	if (inTie && v.bothStanding) {
		own.mode = "clinch"; own.update(dt, v.gap, true); wait -= dt;
		if (own.punch.empty() && wait <= 0 && !d.wantShot && choice(beat, 13) < p.strike) {
			static const char* const seq[5] = {"leadElbow", "rearElbow", "leadKnee", "rearKnee", "shortPunch"};
			own.start(p.body > .60 ? "leadBodyHook" : seq[index++ % 5]); wait = 1.15;
		}
	} else if (v.bothStanding && shared.mode == "free") {
		own.mode = "free"; own.update(dt, v.gap, true); wait -= dt;
		if (own.punch.empty() && wait <= 0 && v.gap < 1.48 && choice(beat, 19) < p.strike) {
			static const std::vector<std::string> bodySeq{"jab", "cross", "leadHook", "rearBodyHook"}, kickSeq{"jab", "leadLowKick", "rearKick", "rearHighKick", "cross"}, baseSeq{"jab", "cross", "leadKick", "rearHook"};
			const std::vector<std::string>& seq = p.body > .60 ? bodySeq : (skin == "muay-thai" || skin == "kickboxer") ? kickSeq : baseSeq;
			own.start(seq[index++ % seq.size()]); wait = .7 + (1 - p.strike) * .8;
		}
	} else { own.punch.clear(); own.queued.clear(); own.mode = "free"; wait = .65; }
	// Movement.
	if (shared.mode == "entering") d.move = entered ? -v.delta : Vec3();
	else if (inTie) {
		if (d.pressure) d.move = -v.delta * .64;
		if (!d.wantShot && own.punch.empty() && choice(beat, 23) < p.exit) { d.move = v.delta * .65; if (v.gap > 1.12 && !shared.extending && shared.mode == "clinch") d.startExit = true; }
		if (!d.wantShot && p.exit > .6 && v.health[1] < v.maxHP[1] * .35 && shared.clinchRange == "close" && own.punch.empty()) d.move = Vec3(-v.delta.z * .85, 0, v.delta.x * .85);
		d.label = d.wantShot ? "Takedown" : d.pressure ? "Pressing the tie" : "Working the clinch";
	} else {
		const bool feint = p.shot > .6 && (long long)beat % 4 == 1;
		const double speed = d.wantClinch && !feint ? 1 : v.gap > p.range + .12 ? .65 : (v.gap < p.range - .18 || feint) ? -.65 : 0;
		d.move = -v.delta * speed;
		d.label = d.wantClinch ? "Seeking clinch" : feint ? "Distance feint" : !own.punch.empty() ? "Striking" : "Managing range";
	}
	return d;
}

IntentFlags ProfileOpponent::ground(double dt, int ticks, bool onTop, Actions& own) {
	const Profile& p = profileFor(skin);
	own.update(dt, 1.5, true);
	if (own.punch.empty() && onTop && p.groundStrike > 0) {
		wait -= dt;
		if (wait <= 0) { if (choice(ticks, 17) < p.groundStrike) own.start(index++ % 2 ? "rearHook" : "leadHook"); wait = .85; }
	}
	IntentFlags f; f.down = onTop; f.up = !onTop; f.striking = !own.punch.empty();
	return f;
}

} // namespace tttc
