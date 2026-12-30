#include "TTTCCrowd.h"
#include "TTTCBodyVolumes.h"
#include "TTTCGrapplePoses.h"
#include <algorithm>
#include <cctype>

namespace tttc {

namespace {
constexpr int MAX_FIGHTERS = 21, CROWD_MAX = MAX_FIGHTERS - 1;
constexpr double GRIP_SWITCH_COOLDOWN = .8, STANCE_LIFT = .07, RBL_WALK = .44;
// GND-DMG-001: a ground elbow lands with the point of the elbow and the forearm behind it.
constexpr double GROUND_ELBOW_RADIUS = .13;
const Vec3 UP(0, 1, 0);
bool has(const std::string& s, const char* w) { return s.find(w) != std::string::npos; }
bool hasI(const std::string& s, const char* w) {
	const size_t m = std::char_traits<char>::length(w);
	for (size_t i = 0; i + m <= s.size(); i++) {
		size_t k = 0; for (; k < m; k++) if (std::tolower(static_cast<unsigned char>(s[i + k])) != w[k]) break;
		if (k == m) return true;
	}
	return false;
}
bool kneeOrKick(const std::string& s) { return hasI(s, "knee") || hasI(s, "kick"); }
Vec3& bound(Vec3& p, double radius = 3.5) { const double r = jsHypot({p.x, p.z}); if (r > radius) { p.x *= radius / r; p.z *= radius / r; } return p; }
Vec3 shoulderOf(const JointPose& u) { return u.p + Vec3(0, .175, 0).applyQuaternion(u.q); }
const char* gripLabel(const std::string& g) {
	if (g == "classic") return "mutual right collar tie / left elbow control";
	if (g == "double-wrist") return "Double wrist control";
	if (g == "lead-collar-biceps") return "Lead collar / rear biceps";
	if (g == "double-collar") return "Double collar tie";
	if (g == "crossface") return "Crossface frame";
	if (g == "double-underhooks") return "Double underhooks";
	return "";
}
}

const std::vector<std::string>& celebrationIds() { static const std::vector<std::string> c = {"cheer", "wave", "dance", "arms-up", "backflip", "handstand"}; return c; }
std::string defaultCelebration(const std::string& skin) {
	static const std::map<std::string, std::string> m = {{"classic", "cheer"}, {"boxer", "arms-up"}, {"muay-thai", "wave"}, {"kickboxer", "dance"}, {"bjj", "cheer"},
		{"wrestler", "cheer"}, {"topknot", "wave"}, {"undercut", "dance"}, {"chinstrap", "arms-up"}, {"mustache", "dance"}};
	auto it = m.find(baseStyle(skin)); return it == m.end() ? "cheer" : it->second;
}
std::vector<std::string> crowdRoster(int count, const std::string& skin, const std::vector<std::string>& available) {
	const int n = std::max(1, std::min(CROWD_MAX, count > 0 ? count : 1));
	std::vector<std::string> pool; for (const auto& s : available) if (s != "all") pool.push_back(s);
	std::vector<std::string> out;
	for (int i = 0; i < n; i++) out.push_back(skin == "all" ? (pool.empty() ? "classic" : pool[static_cast<size_t>(i) % pool.size()]) : skin);
	return out;
}
int nearestTarget(int i, const std::vector<Vec3>& positions, const std::vector<bool>& live, const std::string& mode, const std::vector<int>* teams) {
	// FFA-001: every Opponent mode is a free-for-all unless Teams is on: each computer fighter goes for the nearest opponent.
	(void)mode;
	if (!live[i]) return -1;
	int best = -1; double d = INFINITY;
	for (size_t j = 0; j < positions.size(); j++) if (eligibleEnemy(i, static_cast<int>(j), live, teams)) { const double dist = positions[j].distanceToSquared(positions[i]); if (dist < d) { d = dist; best = static_cast<int>(j); } }
	return best;
}

std::vector<std::shared_ptr<Crowd::GroundPair>> Crowd::GroundMap::pairs() const {
	std::vector<std::shared_ptr<GroundPair>> out;
	for (auto& e : items) if (std::find(out.begin(), out.end(), e.second) == out.end()) out.push_back(e.second);
	return out;
}

namespace {
std::vector<int> rosterTeams(int count, const CrowdOptions& o) {
	std::vector<int> t; if (static_cast<int>(o.roster.size()) == count + 1) for (const auto& s : o.roster) t.push_back(s.team);
	return t;
}
std::vector<std::string> rosterIds(int count, const std::string& skin, const std::string& playerSkin, const std::vector<std::string>& available, const CrowdOptions& o) {
	if (static_cast<int>(o.roster.size()) == count + 1) { std::vector<std::string> v; for (const auto& s : o.roster) v.push_back(s.skin); return v; }
	std::vector<std::string> v = {playerSkin}; for (const auto& s : crowdRoster(count, skin, available)) v.push_back(s); return v;
}
}

Crowd::Crowd(int count, const std::string& skin, const std::string& playerSkin, const std::vector<std::string>& available, const std::string& initialMode, const CrowdOptions& o)
	: mode(initialMode), match(static_cast<int>(rosterIds(count, skin, playerSkin, available, o).size()), o.lives, o.teams, rosterTeams(count, o)),
	  gripBook(static_cast<int>(rosterIds(count, skin, playerSkin, available, o).size())), shock(static_cast<int>(rosterIds(count, skin, playerSkin, available, o).size())),
	  limit(arenaRadius(o.size)), options(o) {
	ids = rosterIds(count, skin, playerSkin, available, o); n = static_cast<int>(ids.size());
	watch = o.watch; refHunt = o.refHunt; duration = o.duration; refOn = o.referee;
	for (const auto& id : ids) profiles.push_back(profileFor(id));
	rotating.assign(n, 0); tieAge.assign(n, 0); tieCooldown.assign(n, 0);
	contests.assign(n, ClinchContest()); gripReady.assign(n, initialMode == "idle" ? -1 : 0);
	const TrainingBehavior tb0 = trainingBehavior(initialMode);
	for (int i = 0; i < n; i++) if ((i > 0 || watch) && (initialMode == "nearest" || initialMode == "hunt" || tb0.special))
		gripBook.choose(i, tb0.seekShot ? "double-underhooks" : tb0.special ? "lead-collar-biceps" : styleGrip(ids[i]));
	riseWindows.assign(n, 0); shot.assign(n, 0);
	for (int i = 0; i < n; i++) {
		double t = 1;
		if (static_cast<int>(o.roster.size()) > i) t = o.roster[i].toughness; else if (static_cast<int>(o.toughness.size()) > i) t = o.toughness[i];
		maxHP.push_back(maxHealth(t));
	}
	health = maxHP; lastHit.assign(n, -100); down.assign(n, 0); targets.assign(n, -1); ties.assign(n, -1);
	for (int i = 0; i < n; i++) cooldown.push_back(.25 + i * .11);
	landed.assign(n, false); actions.assign(n, Actions()); hitCount.assign(n, 0); fighterHitCount.assign(n, 0); koCount.assign(n, 0);
	gaitStates.assign(n, std::nullopt); checkLeg.assign(n, -1); checkAttacker.assign(n, -1); koRise.assign(n, std::nullopt);
	victimsPerStrike.assign(n, {}); previousContacts.assign(n, {}); contactSerial.assign(n, -1);
	locks.assign(n, Lock()); opponents.assign(n, -1); skeletonPose.assign(n, std::nullopt);
	for (int i = 0; i < n; i++) {
		const double angle = (i - 1) * 2 * kPi / (n - 1), r = std::min(limit - .35, n > 8 ? limit - .60 : 2.55);
		const double x = n == 2 ? (i ? 1.35 : -1.35) : i ? js::cos(angle) * r : 0, z = n == 2 ? 0 : i ? js::sin(angle) * r : 0;
		VendorFighter f(i == 0, x, z); f.arenaRadius = limit; f.hasArenaRadius = true;
		fighters.push_back(f); chestBody.push_back(Vec3());
		resetFighter(i, x, z);
	}
	recent.assign(n, -1);
	for (int i = 0; i < n; i++) {
		Roam rm; roam.push_back(rm);
	}
	refAim.assign(n, false); breakAway.assign(n, 0);
	if (refOn && o.arcadeReferee) arcade = ArcadeOfficial();
	for (int i = 0; i < n; i++) initialRefRush.push_back(refHunt && (i > 0 || watch));
	crawlUntil.assign(n, 0);
	for (int i = 0; i < n; i++) {
		std::vector<std::string> list;
		if (static_cast<int>(o.roster.size()) > i) for (const auto& c : o.roster[i].celebrations)
			if (std::find(celebrationIds().begin(), celebrationIds().end(), c) != celebrationIds().end()) list.push_back(c);
		if (list.size() > 3) list.resize(3);
		if (list.empty()) list.push_back(defaultCelebration(ids[i]));
		chosenCelebrations.push_back(list); activeCelebration.push_back(list[0]);
	}
	reactions.assign(n, Reaction());
	downIntents.assign(n, ClinchDownIntent());
	defenseBrains.assign(n, DefenseBrain()); defenseShift.assign(n, {}); defenseOutcomes.assign(n, {});
	reactGuardUntil.assign(n, 0); defenseRolls.assign(n, DefenseRolls()); defenseDecided.assign(n, {});
	// GAI-001 / BRAIN-001: one seeded stream; each fighter forks its own, in the web game's order.
	groundRng = GroundRandom(o.groundSeed); variedGround = o.variedGround;
	for (int i = 0; i < n; i++) evade.push_back(Evade{"defend", 0, groundRng.fork()});
	for (int i = 0; i < n; i++) drives.push_back(Drive{false, 0, groundRng.fork()});
	for (int i = 0; i < n; i++) brains2.emplace_back(brainFor(baseStyle(ids[i])), groundRng.fork());
	brainOut.assign(n, std::nullopt); struckAt.assign(n, -1);
	for (int i = 0; i < n; i++) shots.push_back(ShotPlan{"shoot", 0, groundRng.fork()});
	{ std::vector<std::string> styles; for (const auto& id : ids) styles.push_back(baseStyle(id)); stats = MatchStats(n, styles, match.teams ? &*match.teams : nullptr); }
	celebrateLen.assign(n, 1.1); releaseBonus.assign(n, -1);
	preferredStance.assign(n, "ORTHODOX"); appliedStance.assign(n, "ORTHODOX"); stanceBrains.assign(n, StanceBrain()); cleanHitTimes.assign(n, {}); stanceSwitches.assign(n, 0);
}

const Profile& Crowd::styleOf(int i) const {
	if (mode == "nearest") return profiles[i];
	const Profile* m = modeStyle(mode); return m ? *m : profileFor("classic");
}
const std::string& Crowd::shotPlan(int i, double now) {
	ShotPlan& e = shots[i];
	if (now >= e.until) { const double r = e.rng.next(); e.plan = r < .45 ? "shoot" : r < .7 ? "defend" : "none"; e.until = now + e.rng.range(1, 2.5); }
	return e.plan;
}
void Crowd::finishDefense(int j, DefensePlan& p) {
	if (p.outcome == "pending") p.outcome = "avoided";
	stats.defense(j, p.outcome != "landed");
	defenseOutcomes[j][p.kind + (p.success ? "" : "-fail") + ":" + p.outcome]++;
	defenseEvents.push_back({j, p.attacker, p.strike, p.kind, p.label, p.success, p.read, p.outcome});
	if (defenseEvents.size() > 12) defenseEvents.erase(defenseEvents.begin());
	if ((j == 0 || p.attacker == 0) && p.kind != "block" && (p.outcome == "avoided" || p.outcome == "parried")) {
		auto lower = [](std::string s) { for (auto& c : s) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c))); return s; };
		const std::string verb = p.kind == "slip" ? "slipped" : p.kind == "roll" ? "rolled under" : p.kind == "parry" ? "parried" : "blocked";
		const std::string name = strikeLabel(p.strike);
		last = std::string(j == 0 ? "Player" : "Opponent " + std::to_string(j)) + " " + (!p.combo.empty() ? lower(p.combo) + " \xC2\xB7" : verb) + " " + lower(name.empty() ? p.strike : name);
	}
}
// GRD-004: the hand a ground strike is thrown with, matching grapplePose: rear strikes with the right, the rest with the
// left; under knee on belly the near arm is pinned, so the far hand throws.
std::string Crowd::groundStrikeArm(const GroundPair& pair, int k, const std::string& punch) const {
	int h = punch.rfind("rear", 0) == 0 ? 1 : 0;
	if (pair.state.stage == 4 && pair.state.advanced == AdvancedGround::KneeOnBelly && k != pair.state.top) h = pair.state.side == 1 ? 1 : 0;
	return h ? "right" : "left";
}
MatchSnapshot Crowd::snapshotForStats() const {
	MatchSnapshot m; m.playerOut = match.playerOut; m.lives = match.lives; m.done = match.done; m.winner = match.winner; m.teams = match.teams;
	m.eliminated = match.eliminated; m.knockdowns = match.knockdowns; m.scored = match.scored; return m;
}
void Crowd::startVictory() {
	if (!options.celebrate || skipped || !match.winner) return;
	const double now = ticks * fixed; std::vector<int> winners;
	for (int i = 0; i < n; i++) if (!match.eliminated[i] && (match.teams ? (*match.teams)[i] == *match.winner : i == *match.winner)) winners.push_back(i);
	if (winners.empty()) return;
	mode = "idle";
	for (int i = 0; i < n; i++) { unlink(i); actions[i].punch.clear(); actions[i].queued.clear(); fighters[i].move(0, 0); roam[i].until = 0; refAim[i] = false; targets[i] = -1; }
	for (int w : winners) {
		if (down[w] > 0) continue;
		const auto& list = chosenCelebrations[w];
		activeCelebration[w] = list[static_cast<size_t>(std::floor(choice(ticks, w + 977) * list.size())) % list.size()];
		celebrateLen[w] = VICTORY_SECONDS; roam[w] = {now + VICTORY_SECONDS, now + VICTORY_SECONDS, -1, Vec3()};
	}
	victoryLeft = VICTORY_SECONDS + .4;
	last = (match.teams ? "Team " + std::to_string(*match.winner + 1) : std::string(*match.winner == 0 ? "Player" : "Opponent " + std::to_string(*match.winner))) + " wins";
}
// Attackers commit to where the head was when the strike started; a slip or roll does not pull the punch along with it.
Vec3 Crowd::aimAt(int j, int i, const std::string& name, const BodyPose& target) const {
	const std::string part = target.count(name) ? name : "abdomen"; Vec3 pt = target.at(part).p;
	if (j > i && defenseBrains[j].plan(i, actions[i].count)) { auto d = defenseShift[j].find(part); if (d != defenseShift[j].end()) pt = pt - d->second; }
	return pt;
}

void Crowd::resetFighter(int i, double x, double z) { fighters[i].reset(x, z); chestBody[i] = fighters[i].currentPoseTarget.at("chest").p; }

void Crowd::updateFighter(int i) {
	VendorFighter& f = fighters[i];
	std::optional<Vec3> torso;
	const Lock& l = locks[i];
	if (l.point) torso = *l.point;
	else if (l.fighter >= 0) torso = chestBody[l.fighter];
	else if (opponents[i] >= 0 && !fighters[opponents[i]].isKnockedOut) torso = chestBody[opponents[i]];
	const bool hadPose = !(f.limp || f.getUpTimer > 0);
	f.update(fixed, torso);
	if (hadPose) {  // applyKinematicTransforms on the chest, with the vendor's cage clamp
		Vec3 c = f.currentPoseTarget.at("chest").p; const double d = jsHypot({c.x, c.z});
		if (d > 4.16) { const double sc = 4.16 / d; c.x *= sc; c.z *= sc; }
		chestBody[i] = c;
	}
}

Vec3 Crowd::pos(int i) const {
	const int id = std::max(0, std::min(n - 1, i));
	const VendorFighter& f = fighters[id];
	if (ground.has(id)) { auto it = f.currentPoseTarget.find("pelvis"); if (it != f.currentPoseTarget.end()) return it->second.p.flat(); }
	return f.rootPosition;
}
std::vector<bool> Crowd::alive() const { std::vector<bool> v(n); for (int i = 0; i < n; i++) v[i] = down[i] <= 0 && !match.eliminated[i]; return v; }

void Crowd::knockDown(int j, int i, double now, bool score) {
	if (down[j] > 0 || match.eliminated[j]) return;
	koCount[j]++; stats.knockdown(j, i); shock.cancel(j); initialRefRush[j] = false; crawlUntil[j] = 0; if (refGrapple && refGrapple->fighter == j) refGrapple.reset();
	gripReady[j] = j == 0 ? 0 : now + 10; recent[j] = now;
	if (score) match.down(j, i);
	down[j] = match.eliminated[j] ? INFINITY : 2 + GET_UP_DURATION;
	unlink(j); koRise[j].reset(); actions[j].punch.clear(); actions[j].queued.clear(); fighters[j].move(0, 0); roam[j].until = 0; refAim[j] = false;
	if ((i > 0 || watch) && mode == "nearest" && !match.eliminated[i] && down[i] <= 0) {
		if (initialRefRush[i]) return;
		const auto& list = chosenCelebrations[i];
		activeCelebration[i] = list[static_cast<size_t>(std::floor(choice(ticks, i + 711) * list.size())) % list.size()];
		std::vector<Vec3> ps; for (int k = 0; k < n; k++) ps.push_back(pos(k));
		roam[i] = {now + 5, now + 1.1, selectRoamTarget(i, ps, alive(), teams(), choice(ticks, i + 201), arcade.has_value() && !match.teams, static_cast<int>(refereeWeight(refHunt))), (pos(i) - pos(j)).flat().normalized()};
	}
}

void Crowd::unlink(int i) {
	if (auto pair = ground.get(i)) {
		for (int k = 0; k < 2; k++) {
			const int id = pair->ids[k]; ground.erase(id);
			Vec3 p = pair->anchor + pair->forward * (k == pair->state.top ? -.46 : .46); bound(p, limit);
			resetFighter(id, p.x, p.z); actions[id].punch.clear(); actions[id].queued.clear();
		}
	}
	shot[i] = 0; contests[i].reset();
	const int j = ties[i]; ties[i] = -1; actions[i].mode = "free"; actions[i].extending = false;
	if (j >= 0 && ties[j] == i) { contests[j].reset(); ties[j] = -1; actions[j].mode = "free"; actions[j].extending = false; }
}

bool Crowd::link(int i, int j) {
	if (i == j || ties[i] >= 0 || ties[j] >= 0 || down[i] > 0 || down[j] > 0) return false;
	ties[i] = j; ties[j] = i; downIntents[i].reset(); downIntents[j].reset(); contests[i].reset(); contests[j].reset();
	tieAge[i] = tieAge[j] = 0; shot[i] = shot[j] = 0; actions[i].mode = actions[j].mode = "clinch"; actions[i].clinchRange = actions[j].clinchRange = "extended";
	return true;
}

void Crowd::resetStrikeContacts(int i) { contactSerial[i] = actions[i].count; landed[i] = false; victimsPerStrike[i].clear(); previousContacts[i].clear(); }
bool Crowd::gripAllows(int i, const std::string& s) const {
	const int j = ties[i]; if (j < 0 || ground.has(i)) return true;
	const GripBook::Resolution gp = gripBook.resolution(i, j);
	return maintainedGripStrikeAllowed(gp.grip, gp.owner == i, s);
}
bool Crowd::begin(int i, const std::string& s) {
	if (!gripAllows(i, s)) { actions[i].last = "Grip occupies striking hand \xE2\x80\x94 change grip or knee"; return false; }
	actions[i].start(s); resetStrikeContacts(i); return true;
}

void Crowd::startGround(int i, int j, bool rear) {
	if (!rear) { arenaTakedowns++; stats.takedown(i); }
	groundTally.pairs++; for (int id : {i, j}) brains.insert_or_assign(id, GroundBrain(groundRng.fork()));
	auto pair = std::make_shared<GroundPair>();
	pair->state.setAdvanced(i == 0 ? preferredGround : AdvancedGround::KneeOnBelly);
	if (rear) pair->state.startRear(0); else pair->state.forceTakedown(0);
	pair->ids[0] = i; pair->ids[1] = j;
	pair->base[0] = fighters[i].currentPoseTarget; pair->base[1] = fighters[j].currentPoseTarget;
	pair->start[0] = pair->base[0]; pair->start[1] = pair->base[1];
	pair->anchor = ((pos(i) + pos(j)) * .5).flat(); pair->forward = direction(i, j);
	if (rear) pair->matReturn = .65;
	for (int id : {i, j}) { ground.set(id, pair); actions[id].mode = "free"; actions[id].punch.clear(); actions[id].queued.clear(); fighters[id].move(0, 0); shot[id] = 0; }
	last = rear ? "Rear body lock \xE2\x80\x94 mat return" : "Takedown \xC2\xB7 " + std::to_string(i) + " controls " + std::to_string(j);
}

bool Crowd::rearEntry(int i, int j) {
	if (ground.has(i) || ground.has(j) || !eligibleEnemy(i, j, alive(), teams()) || breakAway[j] > 0 || ties[i] >= 0) return false;
	const BodyPose& p = fighters[j].currentPoseTarget; if (p.empty()) return false;
	const Vec3 fwd = Vec3(1, 0, 0).applyQuaternion(p.at("chest").q);
	if (!rearApproach(pos(i), pos(j), fwd, CLINCH_ENTRY_RANGE)) return false;
	unlink(j); tieCooldown[j] = 0; if (!link(i, j)) return false;
	startGround(i, j, true); rearEntries++; return true;
}

bool Crowd::sequenceTargetValid() const {
	return sequenceTarget.has_value() && !watch && !match.done && !playerRefTarget && !refAim[0] && down[0] <= 0 && !match.eliminated[0] && !groundBreaking(0) &&
		breakAway[0] <= 0 && crawlUntil[0] <= ticks * fixed && !(refGrapple && refGrapple->fighter == 0) && eligibleEnemy(0, *sequenceTarget, alive(), teams()) &&
		(ties[0] < 0 || ties[0] == *sequenceTarget);
}
bool Crowd::beginSequence() {
	sequenceTarget = ties[0] >= 0 ? ties[0] : playerTarget;
	if (!sequenceTargetValid()) { sequenceTarget.reset(); return false; }
	playerTarget = *sequenceTarget; targets[0] = playerTarget; return true;
}
bool Crowd::sequenceStrike(const std::string& s) {
	auto p = ground.get(0);
	if (!sequenceTargetValid() || !actions[0].punch.empty() || !sequenceStrikeAllowed(s, actions[0].mode, p != nullptr, p && p->state.canStrike(p->index(0)))) return false;
	return begin(0, s);
}

void Crowd::action(const std::string& a, const std::string& g, bool held, const std::string& override_) {
	if (watch || down[0] > 0 || match.eliminated[0] || match.done || crawlUntil[0] > ticks * fixed || (refGrapple && refGrapple->fighter == 0)) return;
	if (auto pair = ground.get(0)) {
		if (pair->breaking) return;
		const int idx = pair->index(0);
		// RBL-001: holding the back in the rear body lock, a tap of the clinch knob lets go of the waist and turns into the close standing clinch.
		if (a == "clinch" && pair->state.stage == 3 && idx == pair->state.top) { pair->release = true; last = "Pushing off"; return; }
		// RBL-004: from the back, a punch button lets go and throws that punch; it lands for double damage.
		if ((a == "jab" || a == "cross" || a == "leadHook" || a == "rearHook") && pair->state.stage == 3 && idx == pair->state.top) { pair->release = true; pair->releaseStrike = a; last = "Let go and strike"; return; }
		if (a == "clinch" || a == "leadKick" || a == "rearKick" || !pair->state.canStrike(idx)) return;
		// GND-DMG-001: on the ground the first row throws punches and the second row elbows, in every position
		// (pinned under knee on belly there is no room for an elbow).
		const bool elbowRoom = idx == pair->state.top || !(pair->state.stage == 4 && pair->state.advanced == AdvancedGround::KneeOnBelly);
		const std::string s = elbowRoom && a == "leadHook" ? "leadElbow" : elbowRoom && a == "rearHook" ? "rearElbow" : a == "jab" || a == "leadHook" ? "leadHook" : "rearHook";
		if (actions[0].punch.empty()) begin(0, s); else if (pair->state.stage == 4 && idx == pair->state.top) actions[0].requestStrike(s);
		return;
	}
	const int j = playerTarget; if (j < 0) return;
	if (a == "clinch") {
		if (playerRefTarget || refAim[0]) return;
		Actions& act = actions[0];
		if (ties[0] >= 0) { act.press("clinch"); last = act.last; return; }
		if (act.mode == "entering") { act.press("clinch"); return; }
		if (pos(0).distanceTo(pos(j)) <= CLINCH_ENTRY_RANGE) {
			if (!rearEntry(0, j)) {
				if (ties[j] >= 0) { act.last = "Opponent already tied \xE2\x80\x94 approach from behind"; return; }
				act.press("clinch"); last = act.last;
			}
		} else { last = "Too far \xE2\x80\x94 move into clinch reach"; act.last = last; }
		return;
	}
	if (actions[0].mode == "entering" || actions[0].mode == "exiting") return;
	const bool aim = arcade && refOn && ties[0] < 0 && (playerRefTarget || (pos(0).distanceTo(observer.position) < 1.35 && pos(0).distanceTo(observer.position) < pos(0).distanceTo(pos(j))));
	std::string s;
	if (ties[0] < 0 && (aim || ground.has(j) || pos(0).distanceTo(pos(j)) >= .91) && !override_.empty()) s = override_;
	else s = contextualStrike(a, aim || ground.has(j) ? false : pos(0).distanceTo(pos(j)) < .91, ties[0] >= 0, g, held);
	if (actions[0].punch.empty()) { refAim[0] = aim; begin(0, s); }
	else if (!aim && !refAim[0] && gripAllows(0, s)) actions[0].requestStrike(s);
}

void Crowd::poseStrike(int i, int j) {
	VendorFighter& f = fighters[i]; BodyPose& p = f.currentPoseTarget; Actions& a = actions[i];
	const std::string s = a.punch; const double w = a.envelope();
	if (p.empty()) return;
	const bool aim = refAim[i] && refOn && arcade;
	const Vec3 dir = aim ? (observer.position - pos(i)).flat().normalized() : direction(i, j), lateral(-dir.z, 0, dir.x);
	BodyPose refTarget;
	if (aim) for (const auto& e : std::vector<std::pair<const char*, double>>{{"head", 1.69}, {"abdomen", 1.13}, {"neck", 1.51}, {"leftShin", .35}, {"rightForearm", 1.25}})
		refTarget[e.first] = JointPose{observer.position + Vec3(0, e.second, 0), Quat()};
	const BodyPose& target = aim ? refTarget : fighters[j].currentPoseTarget;
	if (target.empty()) return;
	const bool southpaw = f.stance == "SOUTHPAW";
	auto arm = [&](const std::string& side, Vec3 goal, bool guard) {
		const JointPose u = p[side + "UpperArm"]; const Vec3 shoulder = shoulderOf(u);
		const Vec3 v = goal - shoulder; if (v.length() > .64) goal = shoulder + v.withLength(.64);
		const Vec3 hint = lateral * ((side == "left" ? -1 : 1) * (guard ? .20 : 1)) + Vec3(0, guard ? -.94 : -.25, 0);
		const Vec3 elbow = solve2BoneIK(shoulder, goal, .35, .31, hint);
		p[side + "UpperArm"] = {shoulder.lerp(elbow, .5), safeLimbQuat(shoulder, elbow, &dir, &UP)};
		p[side + "Forearm"] = {elbow.lerp(goal, .5), safeLimbQuat(elbow, goal, &dir, &UP)};
		p[side + "Glove"].p = goal;
	};
	if (!aim && ties[i] == j) {
		const GripBook::Resolution grip = gripBook.resolution(i, j);
		const Vec3 elbow = target.at("rightUpperArm").p + Vec3(0, -.175, 0).applyQuaternion(target.at("rightUpperArm").q);
		const Landmarks lm{target.at("head").p, target.at("neck").p, target.at("chest").p, target.at("abdomen").p, target.at("leftGlove").p, target.at("rightGlove").p,
			target.at("leftUpperArm").p, target.at("rightUpperArm").p};
		std::array<Vec3, 2> v = rangedGripTargets(grip.grip, i == grip.owner, lm, elbow, target.at("rightForearm").p, dir, pos(i).distanceTo(pos(j)), strikeSideIndex("jab", southpaw));
		if (s.empty()) leanIntoReach(p, dir, v.data());
		arm("left", v[0], false); arm("right", v[1], false);
	}
	if (!aim && ties[i] < 0 && defending(i))
		for (int k = 0; k < 2; k++) {
			if (!s.empty() && !kneeOrKick(s) && strikeSideIndex(s, southpaw) == k) continue;
			arm(k == 0 ? "left" : "right", guardGoal(p.at("head").p, p.at("abdomen").p, dir, k, actions[j].punch), true);
		}
	if (s.empty()) return;
	const std::string side = strikeSideIndex(s, southpaw) == 0 ? "left" : "right";
	auto find = [&](const char* name) -> const JointPose* { auto it = target.find(name); return it == target.end() ? nullptr : &it->second; };
	if (kneeOrKick(s)) {
		const int k = strikeSideIndex(s, southpaw); const Vec3 forward = Vec3(1, 0, 0).applyQuaternion(p.at("pelvis").q);
		const Vec3 me = pos(i);
		applyLegStrikePose(p, s, k, w, a.time / a.duration(), dir, forward, [&]() -> Vec3 {
			if (has(s, "HighKick")) return aim ? find("head")->p : aimAt(j, i, "head", target);
			if (has(s, "LowKick")) { const JointPose* r = find("rightShin"); return nearestLegTarget(find("leftShin")->p, r ? r->p : find("leftShin")->p, me); }
			return find("abdomen")->p;
		}, a.highKickTurnWeight());
		return;
	}
	const int k = strikeSideIndex(s, southpaw); const bool tied = ties[i] == j;
	applyHandStrikeTorsoPose(p, s, k, w, dir, tied);
	const JointPose u = p[side + "UpperArm"]; const Vec3 shoulder = shoulderOf(u);
	Vec3 end = p[side + "Glove"].p; const Vec3 offset = end - shoulder; if (offset.length() > .635) end = shoulder + offset.withLength(.635);
	const Vec3 initial = solve2BoneIK(shoulder, end, .35, .31, Vec3(0, -1, k == 0 ? -.3 : .3));
	const JointPose* tp = find(handStrikeTarget(s).c_str()); if (!tp) tp = find("abdomen");
	const Vec3 goal = aim ? tp->p : aimAt(j, i, handStrikeTarget(s), target);
	const ArmPath path = armStrikeTrajectory(s, k, w, a.time / a.duration(), dir, shoulder, end, initial, goal);
	end = path.end; const Vec3 elbow = path.elbow;
	p[side + "UpperArm"] = {shoulder.lerp(elbow, .5), safeLimbQuat(shoulder, elbow, &dir, &UP)};
	p[side + "Forearm"] = {elbow.lerp(end, .5), safeLimbQuat(elbow, end, &dir, &UP)};
	p[side + "Glove"].p = end; p[side + "Glove"].q = safeGloveQuat(elbow, end, dir);
}

void Crowd::step(Stick input, const std::string& gesture) {
	// STAT-011: when a match ends with a winner, everyone stops and the winner celebrates before the match freezes.
	if (match.done) { if (endedAt < 0) { endedAt = ticks * fixed; startVictory(); } if (victoryLeft <= 0) return; victoryLeft -= fixed; }
	grappleFeedback = GrappleFeedback(); ticks++; gripCooldown = std::max(0.0, gripCooldown - fixed);
	const double now = ticks * fixed;
	if (!match.done && duration > 0 && now >= duration) { match.finishByTime(); last = "Time \xE2\x80\x94 match complete"; return; }
	// STAT-012: once the player has lost every life the fight goes on to watch; modes that only chase the player turn to fighting each other.
	if (!match.done && !watch && match.lives && match.eliminated[0] && !playerOutSeen) {
		playerOutSeen = true; if (mode != "nearest" && mode != "idle" && !match.teams) mode = "nearest"; last = "You are out \xE2\x80\x94 watching the rest";
	}
	// STAT-002: strikes started last tick, time on top, underneath and in the clinch, and who is out.
	if (!match.done) for (int i = 0; i < n; i++) { stats.observe(i, actions[i].count, actions[i].punch); if (ties[i] >= 0 && !ground.has(i) && !match.eliminated[i]) stats.clinch(fixed, i); }
	{
		std::vector<GroundStat> gp;
		for (const auto& pr : ground.pairs()) {
			if (pr->breaking || !pr->state.active() || pr->state.stage == 3) continue;
			const int lo = std::min(pr->ids[0], pr->ids[1]), hi = std::max(pr->ids[0], pr->ids[1]);
			gp.push_back({std::to_string(lo) + "-" + std::to_string(hi), pr->ids[pr->state.top], pr->ids[pr->state.bottom()], pr->state.stage == 4 || pr->state.stage == 5});
		}
		if (!match.done) stats.ground(fixed, gp);
	}
	if (!match.done) stats.eliminations(match.eliminated, now - fixed);
	std::fill(rotating.begin(), rotating.end(), 0); refMessage.clear(); tempAnchor.reset();
	if (refGrapple) {
		if (!(arcade && arcade->vulnerable()) || down[refGrapple->fighter] > 0 || match.eliminated[refGrapple->fighter]) refGrapple.reset();
		else { refGrapple->elapsed += fixed; if (refGrapple->elapsed >= 5) { arcade->forceBlast(refGrapple->fighter); refGrapple.reset(); } }
	}
	ordinaryOfficial.tick(fixed);
	const std::optional<int> blast = arcade ? arcade->tick(fixed) : std::nullopt;
	if (blast && refOn) { shock.start(observer.position, *blast); last = "Referee shockwave \xE2\x80\x94 local electric damage"; }
	{
		std::vector<Vec3> ps; for (int i = 0; i < n; i++) ps.push_back(pos(i));
		const std::vector<int> victims = shock.tick(fixed, ps, health, maxHP, alive());
		for (int j = 0; j < n; j++) if (shock.pending[j] > 0) lastHit[j] = now;
		for (int j : victims) knockDown(j, shock.attacker, now, false);
		if (!victims.empty()) { match.downMany(victims, shock.attacker); for (int j : victims) if (match.eliminated[j]) down[j] = INFINITY; }
		if (shock.visible()) refMessage = "Referee shockwave";
	}
	for (int i = 0; i < n; i++) {
		if (match.eliminated[i]) continue;
		breakAway[i] = std::max(0.0, breakAway[i] - fixed); if (actions[i].punch.empty()) refAim[i] = false;
		tieCooldown[i] = std::max(0.0, tieCooldown[i] - fixed); riseWindows[i] = std::max(0.0, riseWindows[i] - fixed); if (ties[i] >= 0) tieAge[i] += fixed;
		if (down[i] > 0) {
			down[i] = std::max(0.0, down[i] - fixed); health[i] = std::min(maxHP[i], health[i] + (down[i] <= 3 ? fixed * maxHP[i] / 3 : 0));
			if (down[i] == 0) {
				koRise[i].reset(); health[i] = maxHP[i]; stats.revive(i); const Vec3 p = pos(i); resetFighter(i, p.x, p.z);
				if ((i > 0 || watch) && mode == "nearest" && !match.teams) {
					std::vector<Vec3> ps; for (int k = 0; k < n; k++) ps.push_back(pos(k));
					const int target = selectRoamTarget(i, ps, alive(), teams(), choice(ticks, i + 301), arcade.has_value(), static_cast<int>(refereeWeight(refHunt)));
					roam[i] = {now + 5, 0, target, Vec3()};
					if (target == n && refHunt) crawlUntil[i] = now + 5;
				}
			}
			continue;
		}
		if ((i > 0 || watch) && mode != "idle" && gripReady[i] > 0 && now >= gripReady[i] && ties[i] < 0 && !ground.has(i)) { gripBook.choose(i, styleGrip(ids[i])); gripReady[i] = 0; }
		if (now - lastHit[i] > 2) health[i] = std::min(maxHP[i], health[i] + 24 * fixed);
		cooldown[i] -= fixed;
	}
	const std::vector<bool> live = alive();
	std::vector<Vec3> positions; for (int i = 0; i < n; i++) positions.push_back(pos(i));
	for (int i = 0; i < n; i++)
		targets[i] = ties[i] >= 0 ? ties[i] : !actions[i].punch.empty() && targets[i] >= 0 && eligibleEnemy(i, targets[i], live, teams()) ? targets[i] : nearestTarget(i, positions, live, mode, teams());
	// MODE-001: in a mode that needs a clinch, a fighter whose target is already busy turns to the nearest free opponent.
	if (trainingBehavior(mode).seekClinch || mode == "pressure") {
		auto busy = [&](int j) { return j >= 0 && (ties[j] >= 0 || ground.has(j) || down[j] > 0); };
		for (int i = 0; i < n; i++) {
			if ((i == 0 && !watch) || ties[i] >= 0 || ground.has(i) || !live[i] || !busy(targets[i])) continue;
			int best = -1; double bd = INFINITY;
			for (int j = 0; j < n; j++) { if (!eligibleEnemy(i, j, live, teams()) || busy(j)) continue; const double dd = positions[j].distanceToSquared(positions[i]); if (dd < bd) { bd = dd; best = j; } }
			if (best >= 0) targets[i] = best;
		}
	}
	if (targets[0] < 0 && live[0]) {
		int best = -1; double bd = INFINITY;
		for (int i = 0; i < n; i++) {
			if (i == 0 || match.eliminated[i] || (match.teams && (*match.teams)[i] == (*match.teams)[0])) continue;
			const double d = positions[i].distanceToSquared(positions[0]); if (d < bd) { bd = d; best = i; }
		}
		if (best >= 0) targets[0] = best;
	}
	if (sequenceTargetValid()) targets[0] = *sequenceTarget;
	playerTarget = targets[0] >= 0 ? targets[0] : 1;
	guarding = gesture == "guard" && ties[0] < 0;
	// STANCE-001..003: computer fighters switch stance when it suits them; the player's pick is applied once free.
	for (int i = 0; i < n; i++) {
		VendorFighter& f = fighters[i]; if (!live[i] || ground.has(i) || down[i] > 0) continue;
		const bool free = ties[i] < 0 && actions[i].punch.empty() && actions[i].mode == "free";
		if ((i > 0 || watch) && mode != "idle") {
			const int j = targets[i]; const double gap = j >= 0 ? positions[i].distanceTo(positions[j]) : 9;
			std::vector<double> keep; for (double t : cleanHitTimes[i]) if (now - t < 6) keep.push_back(t); cleanHitTimes[i] = keep;
			stanceBrains[i].stance = f.stance; appliedStance[i] = f.stance;
			preferredStance[i] = stanceBrains[i].step({now, free, gap, stanceSwitchTendency(baseStyle(ids[i])), cleanHitTimes[i], j >= 0 ? fighters[j].stance : "",
				defenseRandom(DEFENSE_SEED ^ 0x57a, i, static_cast<int>(std::floor(now * 10)), stanceSwitches[i])()});
		}
		if (free && preferredStance[i] != appliedStance[i]) {
			appliedStance[i] = preferredStance[i];
			if (f.stance != preferredStance[i]) {
				f.stance = preferredStance[i]; stanceSwitches[i]++;
				if (i == 0 || targets[i] == 0) last = std::string(i == 0 ? "Player" : "Opponent " + std::to_string(i)) + " switches to " + (f.stance == "SOUTHPAW" ? "southpaw" : "orthodox");
			}
		}
	}
	if (!officialHP().down && !refGrapple) {
		std::vector<bool> downs(n); for (int i = 0; i < n; i++) downs[i] = down[i] > 0;
		std::vector<double> hp; if (mode != "idle") for (int i = 0; i < n; i++) hp.push_back(health[i] / maxHP[i] * 100);
		observer.update(fixed, positions, downs, limit, match.eliminated, hp, recent);
	}
	std::vector<IntentFlags> wrestling(n);
	std::vector<Vec3> velocities(n); std::vector<double> driveLimit(n, 0);
	if (refOn && arcade && arcade->vulnerable() && !refGrapple && observer.target < 0) {
		bool weak = false; for (int i = 0; i < n; i++) if (live[i] && health[i] / maxHP[i] <= .20) weak = true;
		if (!weak) {
			int pursuer = -1;
			for (int i = 0; i < n; i++) if (live[i] && (initialRefRush[i] || (roam[i].target == n && roam[i].until > now) || refAim[i]) && positions[i].distanceTo(observer.position) < 1.20) { pursuer = i; break; }
			if (pursuer >= 0) { const Vec3 d = clearanceDirection(observer.position, positions[pursuer], observer.position, limit - .20, positions); observer.position += d * (fixed * .525); bound(observer.position, limit - .25); }
		}
	}
	auto rushRef = [&](int i, Actions& a, bool update) {
		const Vec3 toward = (observer.position - positions[i]).flat(); const double dist = toward.length();
		if (update) a.update(fixed, dist, true);
		velocities[i] = toward.normalized() * (dist > .78 ? 1.6 : 0);
		if (arcade->vulnerable() && !refGrapple && dist < 1.35 && a.punch.empty() && cooldown[i] <= 0) { refAim[i] = true; begin(i, "rearExtended"); cooldown[i] = .8; }
	};
	for (int i = 0; i < n; i++) {
		if (!live[i]) continue;
		if (refGrapple && refGrapple->fighter == i) { actions[i].punch.clear(); continue; }
		if (crawlUntil[i] > now && refOn && arcade && !ground.has(i)) {
			Vec3 d = (observer.position - positions[i]).flat(); const double dist = d.length();
			if (arcade->vulnerable() && !refGrapple && dist < .85) {
				unlink(i);
				refGrapple = RefGrapple{i, 0, observer.position, d.lengthSq() > .001 ? d.normalized() : Vec3(1, 0, 0), fighters[i].currentPoseTarget};
				crawlUntil[i] = 0; roam[i].until = 0; actions[i].punch.clear(); last = "Referee grappling stalemate";
			} else velocities[i] = d.normalized() * (dist > .85 ? 1.6 : 0);
			continue;
		}
		const int j = targets[i];
		if (j < 0) {
			if ((initialRefRush[i] || (roam[i].target == n && roam[i].until > now)) && refOn && arcade) rushRef(i, actions[i], true);
			else if (i == 0 && !watch) { const Stick v = boundedInput(input.x, input.z); velocities[i] = Vec3(v.x, 0, v.z); }
			continue;
		}
		VendorFighter& f = fighters[i]; const Vec3 d = direction(i, j); const double gap = positions[i].distanceTo(positions[j]); Actions& a = actions[i];
		if (ground.has(i)) { a.update(fixed, gap, true); continue; }
		opponents[i] = j; locks[i] = Lock{j, nullptr}; f.hasTarget = true;
		const bool entering = a.mode == "entering", exiting = a.mode == "exiting", pressing = trainingBehavior(mode).seekClinch;
		a.update(fixed, gap, true, positions[i].length() < limit - .15, exiting && pressing);
		if (exiting && a.mode == "free" && ties[i] >= 0) { unlink(i); tieCooldown[i] = tieCooldown[j] = 1.6; last = "Released clinch"; }
		if (entering && ties[i] < 0 && gap <= CLINCH_ENTRY_RANGE) { if (!link(i, j)) a.mode = "free"; }
		if (i == 0 && !watch) {
			// MOVE-010: no guard slowdown; backing away runs at 90% of forward.
			const Stick v = boundedInput(input.x, input.z); velocities[i] = Vec3(v.x, 0, v.z) * retreatScale(v.x, v.z, d.x, d.z);
			if (a.mode == "entering") { velocities[i] = d; if (gap <= 1.22) { if (!link(i, j)) a.mode = "free"; } }
		} else if (mode != "idle") {
			if (initialRefRush[i] && refOn && arcade && ties[i] < 0) { rushRef(i, a, false); continue; }
			if (mode == "nearest" && roam[i].until > now && ties[i] < 0) {
				Roam& r = roam[i];
				if (now < r.celebrate) { velocities[i] = r.away * 1.4; continue; }
				const int nearI = nearestTarget(i, positions, live, mode, teams());
				if (r.target != n && nearI >= 0 && positions[nearI].distanceTo(positions[i]) < .95) { r.until = 0; targets[i] = nearI; }
				else if (r.target == n && arcade && refOn) { rushRef(i, a, false); continue; }
				else if (r.target >= 0 && r.target < n && eligibleEnemy(i, r.target, live, teams())) {
					const Vec3 toward = (positions[r.target] - positions[i]).flat();
					if (toward.length() < 1.25) { r.until = 0; targets[i] = r.target; }
					else { velocities[i] = toward.normalized() * 1.6; continue; }
				} else r.until = 0;
			}
			const TrainingBehavior training = trainingBehavior(mode); const Profile& profile = styleOf(i);
			const double beat = std::floor(now / 1.6);
			const bool defensive = health[i] < maxHP[i] * .35 && profile.clinch < .2, style = mode == "nearest" || mode == "hunt";
			const bool wantTie = training.seekClinch || mode == "pressure" || (style && (defensive || choice(beat, i + 41) < profile.clinch));
			const bool wantShot = training.seekShot || (style && choice(std::floor(now / 6), i + 97) < profile.shot);
			const double distance = training.special ? .82 : mode == "pressure" ? 1.05 : style ? std::min(1.28, profile.range) : .92;
			// BRAIN-001: in Characters Default style each fighter runs its own style's brain.
			const bool useBrain = mode == "nearest" && j >= 0 && j < n; std::optional<BrainOutput> bo;
			if (useBrain) {
				if (!actions[j].punch.empty() && struckAt[j] < 0) struckAt[j] = now;
				if (actions[j].punch.empty()) struckAt[j] = -1;
				const bool close = actions[i].clinchRange == "close" && actions[j].clinchRange == "close";
				bo = brains2[i].step({gap, ties[i] == j, close, a.punch.empty() && cooldown[i] <= 0, !actions[j].punch.empty(), struckAt[j], now, health[i] / maxHP[i], health[j] / maxHP[j], positions[i].length() > limit - .5});
				brainOut[i] = bo;
				if (ties[i] < 0) { const Vec3 tan(-d.z, 0, d.x); velocities[i] = d * bo->along + tan * bo->side; }
			} else brainOut[i].reset();
			if (!useBrain && ties[i] < 0 && gap > distance) velocities[i] = d * .68;
			if (mode == "defensive" && ties[i] < 0) { const CombatVector m = defensiveMove(positions[i], positions[j], limit, now); velocities[i] = Vec3(m.x, 0, m.z); }
			if ((bo ? bo->tie : wantTie) && gap <= CLINCH_ENTRY_RANGE && tieCooldown[i] == 0 && tieCooldown[j] == 0 && !ground.has(j)) link(i, j);
			if (ties[i] == j) {
				// CLN-006/007: Clinch attacker drives the opponent round the cage in seeded spells; a partner at the fence is walked along it;
				// when the partner is already driving (lower index wins) this one moves with it so the pair travels. EVA-001: defensive mixes pulling away and defending.
				const Vec3 driveDir = positions[j].length() > limit - .5 ? (Vec3(-positions[j].z, 0, positions[j].x).normalized() * (i % 2 ? 1 : -1) + d * .25).normalized() : d;
				auto ai = [&](int k) { return k > 0 || watch; };
				const bool partnerDrives = j >= 0 && j < i && ties[j] == i && ai(j) && (brainOut[j] ? brainOut[j]->drive : mode == "clinch-attacker" ? drives[j].drive : mode == "pressure");
				if (partnerDrives && ai(i)) velocities[i] = velocities[j];
				if (bo) {
					if (partnerDrives) {}
					else if (bo->drive) velocities[i] = driveDir * .85;
					else if (bo->breakTie && tieAge[i] > .8) { unlink(i); tieCooldown[i] = tieCooldown[j] = 1.6; velocities[i] = d * -.9; }
					else if (gap > .81) velocities[i] = d * .6;
				} else if (mode == "clinch-attacker") {
					Drive& e = drives[i];
					if (now >= e.until) { e.drive = e.rng.next() < .45; e.until = now + e.rng.range(.8, 2); }
					if (e.drive && !partnerDrives) velocities[i] = driveDir * .85;
				}
				if (bo) {}
				else if (mode == "defensive") {
					Evade& e = evade[i];
					if (now >= e.until) { const double r = e.rng.next(); e.plan = r < .35 ? "pull" : r < .7 ? "defend" : "both"; e.until = now + e.rng.range(1, 2.5); }
					if (e.plan != "defend") velocities[i] = d * -.85;
				} else if (partnerDrives && ai(i)) velocities[i] = velocities[j];
				else if (mode == "clinch-attacker" && drives[i].drive) {}
				else if (gap > .81 || mode == "pressure") velocities[i] = (mode == "pressure" && ai(i) && ai(j) ? driveDir : d) * .85;
				if (!bo && style && (defensive || profile.exit > .6)) {
					velocities[i] = Vec3(-d.z, 0, d.x) * .9;
					if (tieAge[i] > 2.1) { unlink(i); tieCooldown[i] = tieCooldown[j] = 2; velocities[i] = d * -.9; }
				}
			}
			if (bo) {
				if (!bo->strike.empty() && a.punch.empty() && cooldown[i] <= 0) { begin(i, gripAllows(i, bo->strike) ? bo->strike : "leadKnee"); cooldown[i] = .30; }
			} else if (training.standingStrike && mode != "defensive" && mode != "pressure" && (!training.special || ties[i] >= 0) && cooldown[i] <= 0 &&
				a.punch.empty() && gap < 1.36 && (!style || ((!wantShot || ties[i] < 0) && choice(beat, i + 63) < profile.strike))) {
				const std::vector<std::string> seq = ties[i] >= 0 ? (profile.body > .60 ? std::vector<std::string>{"leadBodyHook", "rearBodyHook"} : std::vector<std::string>{"leadElbow", "rearHook", "leadHook", "rearElbow"})
					: profile.body > .60 ? std::vector<std::string>{"jab", "cross", "leadHook", "rearBodyHook"} : std::vector<std::string>{"jab", "cross", "leadHook", "rearHook", "leadKick"};
				const std::string& selected = seq[static_cast<size_t>(i + static_cast<int>(std::floor(now * 2))) % seq.size()];
				begin(i, gripAllows(i, selected) ? selected : "leadKnee"); cooldown[i] = .65 + (i % 4) * .12;
			}
		}
		if (ties[i] >= 0) {
			velocities[i] = velocities[i] * .75;
			if (gap > 1.48) unlink(i);
			else {
				const bool human = i == 0 && !watch, style = mode == "nearest" || mode == "hunt";
				// MODE-002: against another computer fighter, a grappling mode mixes shooting, defending and neither, seeded.
				const bool vsAI = !(j == 0 && !watch) && trainingBehavior(mode).seekShot;
				const std::string* sp = vsAI ? &shotPlan(i, now) : nullptr;
				const std::optional<BrainOutput>& bw = brainOut[i];
				const double c = choice(std::floor(now / 6), i + 97); const Profile& sty = styleOf(i);
				IntentFlags w;
				w.down = human ? gesture == "down" : bw ? bw->shoot : sp ? *sp == "shoot" : trainingBehavior(mode).seekShot || (style && sty.shot > 0 && c < sty.shot);
				w.up = human ? gesture == "up" : bw ? bw->defend : sp ? *sp == "defend" : (mode == "defensive" && evade[i].plan != "pull") || (style && sty.shot > .45 && c >= sty.shot);
				w.striking = !a.punch.empty(); w.away = velocities[i].dot(d) < -.25;
				wrestling[i] = w;
			}
		} else { shot[i] = 0; downIntents[i].reset(); }
		if (!refAim[i]) {
			Vec3& v = velocities[i]; bool same = false;
			const CombatVector next = attackDrive({v.x, v.z}, a.punch, a.time, ties[i] < 0 && a.mode == "free", {d.x, d.z}, i == 0 && !watch && !guarding,
				targets[i] >= 0 ? pos(i).distanceTo(pos(targets[i])) : std::nan(""), &same);
			if (!same) { v = Vec3(next.x, 0, next.z); driveLimit[i] = v.length(); }
		} else if (has(a.punch, "HighKick") || has(a.punch, "BodyKick")) velocities[i] = Vec3();
		f.setBlocking(defending(i));
	}
	clinchInteraction = "neutral";
	for (int i = 0; i < n; i++) {
		const int j = ties[i]; if (j <= i || ground.has(i) || ground.has(j)) continue;
		const Vec3 d = direction(i, j); const GripBook::Resolution gp = gripBook.resolution(i, j); const double gap = positions[i].distanceTo(positions[j]);
		const bool releasing = actions[i].mode == "exiting" || actions[j].mode == "exiting";
		if (releasing) {
			const int sign = actions[i].mode == "exiting" ? 1 : -1;
			velocities[i] = d * (-sign * (sign == 1 ? .95 : .40)); velocities[j] = d * (sign * (sign == -1 ? .95 : .40));
			shot[i] = shot[j] = 0; contests[i].reset(); continue;
		}
		const bool close = actions[i].clinchRange == "close" && actions[j].clinchRange == "close" && !actions[i].extending && !actions[j].extending;
		const WrestlingResult r = wrestlingStep(fixed, {shot[i], shot[j]}, true, close, {wrestling[i], wrestling[j]}, {gripBook.retreat(j, i), gripBook.retreat(i, j)}, riseWindows[i] == 0 && riseWindows[j] == 0);
		shot[i] = r.shot[0]; shot[j] = r.shot[1];
		if (i == 0) grappleFeedback = standingFeedback(shot[i], true, close, wrestling[i], wrestling[j]);
		if (r.winner >= 0) { startGround(r.winner == 0 ? i : j, r.winner == 0 ? j : i); continue; }
		if (wrestlingConsumesMovement(wrestling[i], close, shot[i])) velocities[i] = Vec3();
		if (wrestlingConsumesMovement(wrestling[j], close, shot[j])) velocities[j] = Vec3();
		if (downIntents[i].step(fixed, !actions[i].extending, close, wrestling[i])) velocities[i] = d;
		if (downIntents[j].step(fixed, !actions[j].extending, close, wrestling[j])) velocities[j] = -d;
		const bool shooting = shot[i] > 0 || shot[j] > 0 || r.stalemate;
		if (shooting) contests[i].reset();
		ContestStep e;
		if (!shooting) {
			const bool blocked = (positions[i].length() > limit - .15 && velocities[i].dot(d) < 0) || (positions[j].length() > limit - .15 && velocities[j].dot(d) > 0);
			e = contests[i].step(fixed, {velocities[i].x, velocities[i].z}, {velocities[j].x, velocities[j].z}, d, gap >= 1.05, blocked,
				holderExitWindow(gp.grip, gp.owner == i), holderExitWindow(gp.grip, gp.owner == j));
		}
		if (e.release) { unlink(i); tieCooldown[i] = tieCooldown[j] = 1.5; continue; }
		const CoupledClinch p = coupleClinch({velocities[i].x, velocities[i].z}, {velocities[j].x, velocities[j].z}, d);
		if (i == 0) clinchInteraction = p.interaction;
		const Vec3 tangent(-d.z, 0, d.x);
		const double leverage = rotationLeverage(limit - std::max(positions[i].length(), positions[j].length()));
		if (std::abs(p.rotation) >= .25) { rotating[i] = velocities[i].dot(tangent) * leverage; rotating[j] = velocities[j].dot(tangent) * leverage; }
		velocities[i] = Vec3(p.red.x, 0, p.red.z) * leverage; velocities[j] = Vec3(p.blue.x, 0, p.blue.z) * leverage;
		if (e.drive == 0) { velocities[i] = d; velocities[j] = velocities[j] * .15; }
		if (e.drive == 1) { velocities[j] = -d; velocities[i] = velocities[i] * .15; }
		if (actions[i].extending) { velocities[i] = -d; velocities[j] = d * .4; }
		if (actions[j].extending) { velocities[j] = d; velocities[i] = d * -.4; }
		// CLN-005: a fighter who keeps asking for the takedown pulls an extended tie in to close range, even when both lean in.
		if (!close && !actions[i].extending && !actions[j].extending && p.interaction == "stalemate" &&
			((downIntents[i].latched && wrestling[i].down) || (downIntents[j].latched && wrestling[j].down))) { velocities[i] = d * .45; velocities[j] = d * -.45; }
	}
	for (int i = 0; i < n; i++) {
		const std::optional<Vec3> retreat = !officialHP().down && refOn ? observer.retreat(i, positions, live, limit) : std::nullopt;
		if (retreat && !ground.has(i) && !initialRefRush[i] && !refAim[i] && !(i == 0 && playerRefTarget) && !(roam[i].target == n && roam[i].until > now) &&
			crawlUntil[i] <= now && !(refGrapple && refGrapple->fighter == i)) {
			unlink(i); actions[i].punch.clear(); actions[i].queued.clear(); velocities[i] = *retreat * 1.45;
		}
	}
	{
		const Vec3* officialAt = tempAnchor ? &tempRef : refOn ? &observer.position : nullptr;
		if (officialAt && !officialHP().down && !refGrapple)
			for (int i = 0; i < n; i++) if (live[i] && !ground.has(i) && ties[i] < 0) velocities[i] += officialSpacing(positions[i], *officialAt);
	}
	// Use actual low-body pose footprints for paired and knocked-down fighters.
	std::vector<std::vector<GroundObstacle>> groundedObstacles(n);
	for (int i = 0; i < n; i++) {
		std::optional<BodyPose> pose;
		if (!match.eliminated[i]) { if (down[i] > 0) pose = knockdownPose(i); else if (ground.has(i)) pose = fighters[i].currentPoseTarget; }
		if (pose && !pose->empty()) groundedObstacles[i] = groundFootprint(*pose);
	}
	for (int i = 0; i < n; i++) for (int j = i + 1; j < n; j++) {
		if (!live[i] || !live[j] || ground.has(i) || ground.has(j)) continue;
		Vec3 d = positions[j] - positions[i]; d.y = 0; const double len = d.length(), min = ties[i] == j ? .76 : .80;
		if (len < min) { if (len < .001) d = Vec3(1, 0, 0); else d = d * (1 / len); const double push = (min - len) * 3; velocities[i] += d * -push; velocities[j] += d * push; }
	}
	// DEF-002: pick a defense for each strike coming at a guarding fighter (the player pulling back, or an AI that rolls to defend).
	for (int j = 0; j < n; j++) {
		DefenseBrain& b = defenseBrains[j];
		const bool standing = live[j] && down[j] <= 0 && !ground.has(j) && ties[j] < 0, ai = !(j == 0 && !watch), on = standing && defending(j);
		for (DefensePlan& p : b.update(fixed, now, on)) finishDefense(j, p);
		if (!live[j] || ground.has(j) || down[j] > 0 || ties[j] >= 0) { if (!b.plans.empty()) b.reset(); reactGuardUntil[j] = 0; continue; }
		if (!on && !(ai && reactiveDefense())) continue;
		for (int i = 0; i < n; i++) {
			const Actions& a = actions[i];
			if (i == j || !live[i] || a.punch.empty() || targets[i] != j || ground.has(i) || b.has(i, a.count) || pos(i).distanceTo(pos(j)) > 2.4) continue;
			const BodyPose& pi = fighters[i].currentPoseTarget; const BodyPose& pj = fighters[j].currentPoseTarget;
			if (pi.empty() || pj.empty()) continue;
			if (ai && mode != "defensive") {
				auto seen = defenseDecided[j].find(i); if (seen != defenseDecided[j].end() && seen->second == a.count) continue;
				defenseDecided[j][i] = a.count; defenseRolls[j].strikes++;
				if (defenseRandom(DEFENSE_SEED ^ 0x9a, j, i, a.count)() >= guardChance(j)) continue;
				defenseRolls[j].defended++; reactGuardUntil[j] = std::max(reactGuardUntil[j], now - a.time + a.duration() + .1);
			}
			const std::string& s = a.punch; const int k = strikeSideIndex(s, fighters[i].stance == "SOUTHPAW");
			const std::string limb = std::string(k == 0 ? "left" : "right") + (kneeOrKick(s) ? "Thigh" : "UpperArm");
			const Vec3 d = direction(j, i), lat(-d.z, 0, d.x);
			const double sg = jsSign((pi.at(limb).p - pj.at("head").p).dot(lat)); const double armSide = sg != 0 && !std::isnan(sg) ? sg : 1;
			Incoming in{i, a.count, s, now - a.time, a.duration(), now, armSide, defenseRandom(DEFENSE_SEED, j, i, a.count), std::nullopt};
			if (!(j == 0 && !watch)) in.aiRead = .3;
			b.incoming(in);
		}
	}
	for (int i = 0; i < n; i++) {
		VendorFighter& f = fighters[i]; skeletonPose[i].reset(); f.tttcStanceLift = options.blocksRig ? 0 : STANCE_LIFT;
		if (!live[i] || ground.has(i)) { gaitStates[i].reset(); continue; }
		Vec3& v = velocities[i];
		if (breakAway[i] > 0) v = clearanceDirection(f.rootPosition, tempAnchor ? *tempAnchor : positions[targets[i] >= 0 ? targets[i] : i], refOn ? observer.position : tempRef, limit, positions) * 1.4;
		if (refGrapple && refGrapple->fighter == i) { f.move(0, 0); f.currentPoseTarget = grapplePose(refGrapple->base, refGrapple->anchor, refGrapple->forward, 4, true); continue; }
		const double vmax = leapingStrike(actions[i].punch) || initialRefRush[i] || crawlUntil[i] > now || roam[i].until > now || breakAway[i] > 0 || (refOn && observer.waving) ? 1.6 : 1;
		const double cap = std::max(vmax, driveLimit[i]);
		if (v.length() > cap) v = v.withLength(cap);
		// MOVE-012: faster outside the stance range.
		const double rs = ties[i] < 0 && targets[i] >= 0 && targets[i] < n && actions[i].punch.empty() ? rangeSpeed(positions[i].distanceTo(positions[targets[i]])) : 1;
		if ((refAim[i] || initialRefRush[i] || crawlUntil[i] > now || (roam[i].target == n && roam[i].until > now) || (i == 0 && playerRefTarget)) && refOn) {
			const Vec3 d = observer.position - f.rootPosition; locks[i] = Lock{-1, &observer.position}; f.hasTarget = true; f.targetFacingAngle = js::atan2(-d.z, d.x);
		}
		f.move(v.x * .76 * rs, v.z * .76 * rs);
		const Vec3 beforeMove = f.rootPosition;
		updateFighter(i);
		bound(f.rootPosition, limit);
		std::vector<GroundObstacle> obstacles; for (int id = 0; id < n; id++) if (id != i) obstacles.insert(obstacles.end(), groundedObstacles[id].begin(), groundedObstacles[id].end());
		if (!obstacles.empty()) {
			BodyPose* pp = f.currentPoseTarget.empty() ? nullptr : &f.currentPoseTarget;
			clipGroundRoot(beforeMove, f.rootPosition, pp, f.rootVelocity, obstacles, limit);
			ejectFromGround(f.rootPosition, pp, f.rootVelocity, obstacles, limit);
		}
		const int j = targets[i]; BodyPose& p = f.currentPoseTarget;
		const bool leg = !actions[i].punch.empty() && kneeOrKick(actions[i].punch), special = crawlUntil[i] > now || f.jumpState != "GROUNDED" || f.limp || f.isRocked;
		if (!p.empty() && !special) {
			const Quat r = Quat::fromAxisAngle(UP, f.facingAngle);
			if (!gaitStates[i]) gaitStates[i] = initCannonGait(p, f.rootPosition, r);
			alignLeadStance(p, f.stanceTransition);
			applyCannonGait(p, *gaitStates[i], f.rootPosition, r, f.rootVelocity, fixed);
		}
		if (leg || special) gaitStates[i].reset();
		if (crawlUntil[i] > now && refOn && !f.currentPoseTarget.empty()) {
			const Vec3 d = (observer.position - f.rootPosition).flat().normalized();
			f.currentPoseTarget = grapplePose(f.currentPoseTarget, f.rootPosition, d.lengthSq() > .01 ? d : Vec3(1, 0, 0), 1, false, 0, 0, nullptr, now * 10);
		} else if (j >= 0 || refAim[i]) poseStrike(i, j >= 0 ? j : 1);
		if ((i > 0 || watch || victoryLeft > 0) && roam[i].celebrate > now && !f.currentPoseTarget.empty()) {
			BodyPose& q = f.currentPoseTarget;
			const Vec3 forward = Vec3(1, 0, 0).applyQuaternion(q.at("pelvis").q);
			RigSnapshot snap;
			if (auto imported = celebrationPose(activeCelebration[i], q, forward, 1 - (roam[i].celebrate - now) / celebrateLen[i], f.rootPosition, options.blocksRig, &snap)) {
				f.currentPoseTarget = *imported; if (!snap.local.empty()) skeletonPose[i] = snap;
			} else for (const char* sideC : {"left", "right"}) {
				const std::string side = sideC; const JointPose upper = q[side + "UpperArm"]; const Vec3 shoulder = shoulderOf(upper);
				const Vec3 elbow = shoulder + Vec3(0, .28, side == "left" ? -.15 : .15), hand = elbow + Vec3(0, .30, 0), X(1, 0, 0);
				q[side + "UpperArm"] = {shoulder.lerp(elbow, .5), safeLimbQuat(shoulder, elbow, &UP, &X)};
				q[side + "Forearm"] = {elbow.lerp(hand, .5), safeLimbQuat(elbow, hand, &UP, &X)};
				q[side + "Glove"].p = hand;
			}
		}
	}
	for (const auto& pairPtr : ground.pairs()) {
		GroundPair& pair = *pairPtr; const int a = pair.ids[0], b = pair.ids[1];
		if (!live[a] || !live[b]) { unlink(a); continue; }
		if (pair.breaking) {
			Breaking& br = *pair.breaking; br.elapsed += fixed; tempAnchor = pair.anchor; tempGesture = "separate"; refMessage = "Stand up \xE2\x80\x94 break";
			for (int k = 0; k < 2; k++) fighters[pair.ids[k]].currentPoseTarget = recoveryPose(br.start[k], br.frames[k], br.elapsed);
			if (br.elapsed >= GET_UP_DURATION) { const int brTop = br.top; unlink(a); breakAway[brTop] = 2.2; tieCooldown[a] = tieCooldown[b] = 2.5; }
			continue;
		}
		const int top = pair.ids[pair.state.top], bottom = pair.ids[pair.state.bottom()], old = pair.state.stage;
		Actions& ta = actions[top];
		const TrainingBehavior tb = trainingBehavior(mode);
		// GAI-001: each computer fighter's own ground brain picks its tactics, top and bottom.
		std::array<std::optional<GroundChoice>, 2> ai;
		for (int k = 0; k < 2; k++) {
			const int id = pair.ids[k];
			if ((id == 0 && !watch) || mode == "idle" || !variedGround) continue;
			const std::string role = k == pair.state.top ? "top" : "bottom";
			ai[k] = brains.at(id).step(fixed, styleOf(id), {pair.state.position(), role, pair.state.canStrike(k), pair.state.sweepLanding() >= 0,
				mode != "defensive" && tb.groundStrike, role == "top" && tb.forceGroundStrike, mode != "defensive" && !tb.special});
		}
		if (!variedGround) {
			if ((top != 0 || watch) && mode != "idle" && mode != "defensive" && tb.groundStrike && ta.punch.empty() && cooldown[top] <= 0 &&
				(tb.forceGroundStrike || choice(std::floor(now * 2), top + 111) < styleOf(top).groundStrike)) { begin(top, "leadHook"); cooldown[top] = .85; }
		} else for (int k = 0; k < 2; k++) {
			const int id = pair.ids[k]; const auto& c = ai[k]; if (!c) continue;
			if (k == pair.state.top && pair.state.stage == 0) pair.state.setAdvanced(c->advance == "mount" ? AdvancedGround::Mount : AdvancedGround::KneeOnBelly);
			if (c->strike && actions[id].punch.empty() && cooldown[id] <= 0) {
				const bool mounted = k == pair.state.top && pair.state.stage == 4 && pair.state.advanced == AdvancedGround::Mount; const double r = brains.at(id).rng.next();
				// GND-DMG-001: computer fighters mix punches and elbows in every position (pinned under knee on belly, punches only).
				// GAI-004/005: a grappler on top strikes every 1.5 to 1.9 s.
				begin(id, mounted ? (r < .5 ? "leadElbow" : r < .75 ? "rearElbow" : "rearHook")
					: k == pair.state.top || !(pair.state.stage == 4 && pair.state.advanced == AdvancedGround::KneeOnBelly) ? (r < .3 ? "leadHook" : r < .6 ? "rearHook" : r < .8 ? "leadElbow" : "rearElbow")
					: r < .5 ? "leadHook" : "rearHook");
				cooldown[id] = c->pound ? 1.5 + r * .4 : .75 + r * .3;
			}
		}
		const bool human = (a == 0 || b == 0) && !watch;
		std::optional<GroundMotion> control;
		if (human) control = groundMotionIntent(input.x, input.z, pair.forward.x, pair.forward.z, top == 0, gesture, !actions[0].punch.empty(), pair.state.position());
		const bool releasing = pair.release && top == 0; pair.release = false;
		std::array<IntentFlags, 2> intents;
		for (int k = 0; k < 2; k++) {
			const int id = pair.ids[k]; IntentFlags t;
			t.release = releasing && k == pair.state.top;
			t.down = id == 0 && !watch ? gesture == "down" : ai[k] ? ai[k]->down : mode != "idle" && id == top;
			t.up = id == 0 && !watch ? gesture == "up" : ai[k] ? ai[k]->up : mode != "idle" && id == bottom;
			t.striking = !actions[id].punch.empty();
			t.groundDefense = id == 0 && !watch ? (control ? control->defense : GroundDefense::None) : ai[k] ? ai[k]->groundDefense : GroundDefense::None;
			intents[k] = t;
		}
		const Vec3 tan(-pair.forward.z, 0, pair.forward.x);
		if ((top != 0 || watch) && styleOf(top).shot > .45 && pair.anchor.length() > limit - 1.25 && pair.anchor.normalized().dot(pair.forward) > .4 && ta.punch.empty()) {
			const double sg = jsSign(pair.anchor.dot(tan));
			pair.forward = pair.forward.applyQuaternion(Quat::fromAxisAngle(UP, -(sg != 0 && !std::isnan(sg) ? sg : 1) * fixed * GROUND_TURN_RATE));
		}
		// RBL-002: in the rear body lock the player walks the opponent around the cage with the stick.
		const bool walking = top == 0 && !watch && pair.state.stage == 3 && pair.state.transition >= 1 && (gesture == "neutral" || gesture == "guard") && jsHypot({input.x, input.z}) > .15;
		if (walking) { pair.anchor += Vec3(input.x, 0, input.z) * (fixed * RBL_WALK); bound(pair.anchor, limit - .55); }
		else if (top == 0 && control) pair.forward = pair.forward.applyQuaternion(Quat::fromAxisAngle(UP, control->turn * fixed * GROUND_TURN_RATE));
		const ScootStep scoot = advanceGroundScoot(pair.scootClock, fixed, bottom == 0 && control && control->scoot);
		pair.scootClock = scoot.clock;
		if (scoot.distance) { pair.anchor += pair.forward * scoot.distance; bound(pair.anchor, limit - .55); }
		const bool wall = pair.anchor.length() > limit - .8 && pair.anchor.normalized().dot(pair.forward) > .65;
		const BodyPose before[2] = {fighters[a].currentPoseTarget, fighters[b].currentPoseTarget};
		bool done = false;
		if (pair.matReturn) {
			*pair.matReturn -= fixed; pair.state.transition = std::min(1.0, pair.state.transition + fixed / .42);
			if (*pair.matReturn <= 0) { pair.matReturn.reset(); pair.state.matReturn(); arenaTakedowns++; stats.takedown(pair.ids[pair.state.top]); last = "Mat return \xE2\x80\x94 turtle"; }
		} else done = pair.state.updateGround(fixed, intents, pair.damage, wall ? 2 : 1, mode == "idle");
		pair.damage = false;
		{
			const std::string at = pair.state.position();
			if (done) { groundTally.end(pair.state.last); pair.seen.reset(); }
			else if (!at.empty()) { if (!pair.seen || *pair.seen != at) { groundTally.enter(at); pair.seen = at; } groundTally.time(at, fixed); }
		}
		if (done) {
			const bool stoodUp = has(pair.state.last, "Stood up");
			if (has(pair.state.last, "Inactivity") || has(pair.state.last, "Got up") || stoodUp) {
				Breaking br; br.top = top;
				for (int k = 0; k < 2; k++) {
					BodyPose stand = pair.base[k];
					Vec3 target = pair.anchor + pair.forward * (k == 0 ? -.46 : .46);
					const Vec3 shift = target - stand.at("pelvis").p.flat();
					for (auto& e : stand) e.second.p += shift;
					std::vector<BodyPose> fr = recoveryFrames(stand, k == 0 ? pair.forward : -pair.forward);
					// GRP-018: when the top stands up, the bottom fighter stays down for the first half
					if (stoodUp && k != top) fr = {before[k], before[k], fr[2], fr[3]};
					br.start[k] = before[k]; br.frames[k] = fr;
				}
				pair.breaking = br; tempAnchor = pair.anchor; tempGesture = stoodUp ? "observe" : "separate";
				refMessage = stoodUp ? "Stood up" : "Stand up \xE2\x80\x94 break"; actions[a].punch.clear(); actions[b].punch.clear();
			} else if (pair.state.last == "Push off") {
				// RBL-003/004: the back fighter lets go and pushes off into open space; with a punch button he strikes as he lets go.
				const int backId = top, frontId = bottom; const Vec3 fwd = pair.forward, at = pair.anchor; const std::string strike = pair.releaseStrike;
				unlink(a);
				for (const auto& [id, dd] : std::vector<std::pair<int, double>>{{backId, -.62}, {frontId, .62}}) {
					Vec3 pp = at + fwd * dd; bound(pp, limit); resetFighter(id, pp.x, pp.z);
					const Vec3 face = id == backId ? fwd : -fwd; fighters[id].facingAngle = fighters[id].targetFacingAngle = js::atan2(-face.z, face.x);
				}
				tieCooldown[a] = tieCooldown[b] = 1.5; last = !strike.empty() ? "Let go and strike" : "Pushed off";
				if (!strike.empty()) { targets[backId] = frontId; begin(backId, contextualStrike(strike, false, false, "neutral", false)); releaseBonus[backId] = actions[backId].count; }
			} else {
				unlink(a); link(a, b); actions[a].clinchRange = actions[b].clinchRange = "close"; riseWindows[a] = riseWindows[b] = .5; tieCooldown[a] = tieCooldown[b] = 1.5;
			}
			continue;
		}
		if (refOn && mode != "idle" && pair.state.quiet >= 6 && !tempAnchor) { tempAnchor = pair.anchor; tempGesture = "observe"; refMessage = "I need more activity"; }
		if (top != pair.ids[pair.state.top]) {
			groundTally.sweeps++; pair.scootClock = 0; pair.forward = -pair.forward; pair.start[0] = before[0]; pair.start[1] = before[1];
			pair.state.setAdvanced(pair.ids[pair.state.top] == 0 ? preferredGround : AdvancedGround::KneeOnBelly);
			for (int id : pair.ids) { actions[id].punch.clear(); actions[id].queued.clear(); }
		} else if (old != pair.state.stage) { pair.start[0] = before[0]; pair.start[1] = before[1]; }
		const bool knee = pair.state.advanced == AdvancedGround::KneeOnBelly;
		BodyPose poses[2];
		for (int k = 0; k < 2; k++) poses[k] = grapplePose(pair.base[k], pair.anchor, pair.forward, pair.state.stage, k == pair.state.top, 0, 0, nullptr, 0, knee, pair.state.side);
		BodyPose goals[2];
		for (int k = 0; k < 2; k++) {
			const int id = pair.ids[k]; const Actions& act = actions[id];
			const double strike = !act.punch.empty() && pair.state.canStrike(k) ? act.envelope() : 0;
			const bool elbow = has(act.punch, "Elbow");  // GND-DMG-001: the elbow pose in every ground position
			goals[k] = grapplePose(pair.base[k], pair.anchor, pair.forward, pair.state.stage, k == pair.state.top,
				strike, act.punch.rfind("rear", 0) == 0 ? 1 : 0, &poses[1 - k], 0, knee, pair.state.side, elbow);
			BodyPose mid = blendPose(pair.start[k], goals[k], pair.state.transition);
			// VOL-005: the top fighter rises a little while he changes position, so his legs pass over the other body.
			if (k == pair.state.top && pair.state.transition < 1) { const double lift = js::sin(kPi * pair.state.transition) * .18; for (auto& e : mid) e.second.p.y += lift; }
			fighters[id].currentPoseTarget = mid;
		}
		// VOL-002: no body part of one fighter stays inside the other.
		BodyPose& pa = fighters[a].currentPoseTarget; BodyPose& pb = fighters[b].currentPoseTarget;
		if (!pa.empty() && !pb.empty()) {
			std::vector<BodyPose*> both = {&pa, &pb};
			keepInsideCage(both, pair.anchor, limit - .02);
			// GRD-003: a strike that is landing holds its line; the defender's guard gives way.
			std::vector<std::string> holds[2];
			for (int k = 0; k < 2; k++) { const Actions& act = actions[pair.ids[k]]; if (!act.punch.empty() && pair.state.canStrike(k) && act.envelope() >= .25) holds[k].push_back(groundStrikeArm(pair, k, act.punch) + "Arm"); }
			settlePair(pa, pb, pair.forward, holds[0], holds[1]);
			if (pair.state.transition < 1) for (int k = 0; k < 4; k++) settlePair(pa, pb, pair.forward, holds[0], holds[1]);  // mid-transition legs sweep past each other
			// MAT-004: blending between two ground positions can swing a limb through the mat; lift that body by what sinks below its end pose's own contact.
			if (pair.state.transition < 1) {
				bool lifted = false; BodyPose* both2[2] = {&pa, &pb};
				for (int k = 0; k < 2; k++) {
					const double lift = matDepth(*both2[k]).depth - matDepth(goals[k]).depth;
					if (lift > .005) { const double upBy = lift + .035 * (1 - pair.state.transition); for (auto& e : *both2[k]) e.second.p.y += upBy; lifted = true; }
				}
				if (lifted) settlePair(pa, pb, pair.forward, holds[0], holds[1]);
			}
		}
	}
	// DEF-003: move heads and hands for this tick's slips, rolls, parries and covers, before strikes are tested.
	for (int j = 0; j < n; j++) {
		defenseShift[j].clear(); const DefenseBrain& b = defenseBrains[j]; BodyPose& p = fighters[j].currentPoseTarget;
		if (b.plans.empty() || p.empty() || !live[j] || ground.has(j)) continue;
		defenseShift[j] = applyDefense(p, direction(j, b.plans.back().attacker), b, now);
	}
	// Select one incoming, aimed low kick per guarded standing defender. Actual shin pose and contact required.
	std::fill(checkLeg.begin(), checkLeg.end(), -1); std::fill(checkAttacker.begin(), checkAttacker.end(), -1);
	for (int j = 0; j < n; j++) {
		if (!live[j] || ground.has(j) || ties[j] >= 0 || !actions[j].punch.empty() || !defending(j)) continue;
		double nearestGap = 1.95;
		for (int i = 0; i < n; i++) {
			if (!live[i] || targets[i] != j || actions[i].punch.empty() || !has(actions[i].punch, "LowKick")) continue;
			const double gap = pos(i).distanceTo(pos(j));
			if (gap < nearestGap) { nearestGap = gap; checkAttacker[j] = i; checkLeg[j] = strikeSideIndex(actions[i].punch, fighters[i].stance == "SOUTHPAW"); }
		}
		BodyPose& p = fighters[j].currentPoseTarget;
		if (checkLeg[j] >= 0 && !p.empty()) applyLegCheckPose(p, checkLeg[j], direction(j, checkAttacker[j]), Vec3(1, 0, 0).applyQuaternion(p.at("pelvis").q));
	}
	for (int i = 0; i < n; i++) {
		Actions& a = actions[i]; const int aimed = targets[i];
		if (contactSerial[i] != a.count) resetStrikeContacts(i);
		if (!live[i] || down[i] > 0 || (aimed < 0 && !refAim[i]) || a.punch.empty() || landed[i] || groundBreaking(i) || breakAway[i] > 0) continue;
		const double t = a.time / a.duration();
		if (t < .18 || t > .83) { previousContacts[i].clear(); continue; }
		const BodyPose& p = fighters[i].currentPoseTarget; const BodyPose& q = fighters[aimed >= 0 ? aimed : 1].currentPoseTarget;
		const std::string s = a.punch; auto gpair = ground.get(i);
		// GRD-004: on the ground the hit is read from the hand the pose throws.
		const std::string side = gpair ? groundStrikeArm(*gpair, gpair->index(i), s) : strikeSideIndex(s, fighters[i].stance == "SOUTHPAW") == 0 ? "left" : "right";
		if (p.empty() || q.empty()) continue;
		const StrikeContactSpec spec = strikeContactSpec(s); const JointPose& pt = p.at(side + spec.part);
		const Vec3 point = pt.p + Vec3(0, spec.offsetY, 0).applyQuaternion(pt.q);
		Vec3* officialAt = tempAnchor ? &tempRef : refOn ? &observer.position : nullptr;
		ArcadeOfficial& ohp = officialHP();
		auto& victims = victimsPerStrike[i];
		auto victim = [&](int id) { return std::find(victims.begin(), victims.end(), id) != victims.end(); };
		if (officialAt && ohp.vulnerable() && !refGrapple && !victim(n)) {
			const Sample sample = officialSample(point, *officialAt);
			auto it = previousContacts[i].find(n); const Sample beforeS = it != previousContacts[i].end() ? it->second : sample;
			previousContacts[i][n] = sample;
			if (t >= .28 && t <= .75 && sweptContact(beforeS, sample, .105).hit && ohp.hit(i, baseStrikeDamage(s))) {
				victims.push_back(n); refHits++; stats.refHit(i); hitCount[i]++; hits++;
				last = ohp.down > 0 ? (arcade ? "Referee knocked down \xE2\x80\x94 blast pending" : "Referee knocked down") : "Referee hit";
				if (ohp.down == 0) { Vec3 away = (*officialAt - pos(i)).flat(); if (away.length() > .001) *officialAt += away.normalized() * .20; bound(*officialAt, limit - .25); }
				if (!kneeOrKick(s)) { landed[i] = true; continue; }
			}
		}
		if (refAim[i]) continue;
		auto pair = ground.get(i);
		std::vector<int> candidates;
		if (pair) candidates.push_back(pair->ids[0] == i ? pair->ids[1] : pair->ids[0]);
		else for (int id = 0; id < n; id++) if (eligibleEnemy(i, id, live, teams())) candidates.push_back(id);
		struct Hit { int j; std::string zone; double time, distance; bool guarded, parried; };
		std::vector<Hit> contacts;
		for (int j : candidates) {
			if (!live[j] || down[j] > 0 || match.eliminated[j] || groundBreaking(j) || breakAway[j] > 0 || victim(j)) continue;
			const BodyPose& target = fighters[j].currentPoseTarget; if (target.empty()) continue;
			auto pit = previousContacts[i].find(j); const Sample* previous = pit != previousContacts[i].end() ? &pit->second : nullptr;
			const Sample prevCopy = previous ? *previous : Sample();
			const BodyContact result = contactAgainstBody(point, target, previous ? &prevCopy : nullptr, pair && has(s, "Elbow") ? GROUND_ELBOW_RADIUS : strikeContactRadius(s), s, pair != nullptr);
			previousContacts[i][j] = result.sample;
			const bool guardActive = !ground.has(j) && ties[j] < 0 && defending(j); const GuardCover cover = defenseBrains[j].guardCovers(i, a.count);
			std::vector<DefenseProxy> proxies;
			if (guardActive) for (int k = 0; k < 2; k++) {
				if (!(k == 0 ? cover.left : cover.right)) continue;
				const std::string& attack = actions[j].punch;
				if (!attack.empty() && !kneeOrKick(attack) && strikeSideIndex(attack, fighters[j].stance == "SOUTHPAW") == k) continue;
				const std::string sd = k == 0 ? "left" : "right";
				proxies.push_back({"guard", target.at(sd + "Glove").p, .13}); proxies.push_back({"forearm", target.at(sd + "Forearm").p, .12});
			}
			const Sample& beforeSample = previous ? prevCopy : result.sample;
			const double hitTime = result.hit.hit ? result.hit.time : std::nan("");
			const bool check = checkAttacker[j] == i && checkLeg[j] >= 0 && has(s, "LowKick") &&
				guardInterception(beforeSample, result.sample, hitTime, {{"check", target.at(std::string(checkLeg[j] == 0 ? "left" : "right") + "Shin").p, .13}}, .12);
			const bool guarded = check || guardInterception(beforeSample, result.sample, hitTime, proxies), parried = guardActive && cover.parried && (result.hit.hit || guarded);
			if (t >= .28 && t <= .75 && (result.hit.hit || guarded))
				contacts.push_back({j, parried ? "parry" : result.hit.hit ? result.hit.zone : check ? "check" : "guard", result.hit.hit ? result.hit.time : 0, result.hit.hit ? result.hit.distance : 0, guarded || parried, parried});
		}
		std::stable_sort(contacts.begin(), contacts.end(), [](const Hit& x, const Hit& y) { return x.time != y.time ? x.time < y.time : x.distance < y.distance; });
		for (const Hit& c : contacts) {
			const int j = c.j;
			if (down[j] > 0 || match.eliminated[j]) continue;
			auto victimPair = ground.get(j); const bool groundHit = pair && pair == victimPair, bottomHit = victimPair && victimPair->ids[victimPair->state.bottom()] == j;
			a.noteHighKickContact(); victims.push_back(j); hitCount[i]++; fighterHitCount[i]++; hits++;
			if (!c.guarded && !victimPair) {
				cleanHitTimes[j].push_back(now);
				Reaction& r = reactions[j]; r.until = now + HIT_REACTION_SECONDS;
				r.zone = c.zone == "head" ? "head" : c.zone == "body" || c.zone == "abdomen" ? "body" : "leg";
				r.direction = (positions[j] - positions[i]).flat().normalized(); r.strength = std::min(1.0, baseStrikeDamage(s) / 25);
			}
			if (DefensePlan* dp = defenseBrains[j].plan(i, a.count)) dp->outcome = c.parried ? "parried" : c.guarded ? "blocked" : "landed";
			const double scale = groundHit ? pair->state.damageScale(pair->index(i)) : ties[j] == i ? turnDamageScale(rotating[j]) : 1;
			const double hpBefore = health[j];
			// RBL-004: a punch thrown as he lets go of the back lands for double damage.
			health[j] = std::max(0.0, health[j] - (c.parried ? 0 : c.guarded ? guardChip(false, s) : baseStrikeDamage(s) * defenseBrains[j].cleanHitScale(i, a.count) * (releaseBonus[i] == a.count ? 2 : 1)) * scale);
			stats.hit(i, j, s, c.guarded || c.parried, hpBefore - health[j]);
			lastHit[j] = now;
			if (!initialRefRush[j]) { roam[j].until = 0; refAim[j] = false; }
			if (victimPair) { victimPair->damage = true; if (bottomHit) victimPair->state.noteBottomHit(); }
			last = std::string(i == 0 ? "Player" : "Opponent " + std::to_string(i)) + " \xE2\x86\x92 " + (j == 0 ? "Player" : "Opponent " + std::to_string(j)) + " \xC2\xB7 " + (c.parried ? std::string("parried") : c.guarded ? "blocked " + c.zone : c.zone);
			if (health[j] == 0) knockDown(j, i, now);
			if (!kneeOrKick(s)) { landed[i] = true; break; }
		}
	}
	// VOL-004: a standing fighter's hands, knees and feet stay out of a pair on the ground beside him.
	for (const auto& pairPtr : ground.pairs()) {
		const BodyPose& p0 = fighters[pairPtr->ids[0]].currentPoseTarget; const BodyPose& p1 = fighters[pairPtr->ids[1]].currentPoseTarget;
		if (p0.empty() || p1.empty()) continue;
		for (int i = 0; i < n; i++) {
			if (!live[i] || ground.has(i) || match.eliminated[i]) continue;
			VendorFighter& f = fighters[i]; BodyPose& q = f.currentPoseTarget; auto pel = q.find("pelvis"); if (pel == q.end()) continue;
			const double dx = pel->second.p.x - pairPtr->anchor.x, dz = pel->second.p.z - pairPtr->anchor.z;
			if (dx * dx + dz * dz > 2.6) continue;
			// VOL-005: a fighter standing over a ground pair steps back by what is still inside it.
			{
				double deep = 0;
				for (const BodyPose* o : {&p0, &p1}) { for (const auto& v : overlaps(q, *o)) deep = std::max(deep, v.depth); for (const auto& v : overlaps(*o, q)) deep = std::max(deep, v.depth); }
				if (deep > .02) {
					Vec3 away(dx, 0, dz); if (away.lengthSq() < 1e-6) away = Vec3(1, 0, 0);
					away = away.withLength(std::min(deep, .06));
					for (auto& e : q) e.second.p += away;
					f.rootPosition += away; bound(f.rootPosition, limit);
				}
			}
			settleLimbs(q, {&p0, &p1}, Vec3(1, 0, 0).applyQuaternion(Quat::fromAxisAngle(UP, f.facingAngle)));
		}
	}
	if (tempAnchor) {
		Vec3 goal = *tempAnchor + Vec3(.65, 0, .70); bound(goal, limit - .25);
		const Vec3 d = goal - tempRef;
		if (d.length() > .001) tempRef += d.withLength(std::min(d.length(), 2.1 * fixed));
	}
}

// Same KO pose feeds drawing and occupancy, including before the first draw.
std::optional<BodyPose> Crowd::knockdownPose(int i) {
	VendorFighter& f = fighters[i];
	if (down[i] <= 0 || match.eliminated[i] || f.currentPoseTarget.empty()) return std::nullopt;
	if (!koRise[i]) {
		const BodyPose standing = f.currentPoseTarget; BodyPose start = standing;
		const Vec3 dir = Vec3(1, 0, 0).applyQuaternion(standing.at("pelvis").q).flat().normalized();
		// KO-001: fall onto the back about his own side axis, pivoting at the feet.
		const Vec3 side = dir.cross(Vec3(0, 1, 0)).normalized();
		const Quat q = Quat::fromAxisAngle(side, kPi / 2 * .97); const Vec3 pivot = f.rootPosition.flat();
		for (auto& e : start) { e.second.p = (e.second.p - pivot).applyQuaternion(q) + pivot; e.second.q = q * e.second.q; }
		double low = INFINITY; for (auto& e : start) low = std::min(low, e.second.p.y);
		for (auto& e : start) e.second.p.y += .10 - low;
		// KO-002: slide the fallen body, the get-up and his feet back inside the cage together.
		BodyPose standingIn = standing;
		{ Vec3 slide; std::vector<BodyPose*> one = {&start}; keepInsideCage(one, slide, limit - .05);
		  if (slide.lengthSq() > 0) { for (auto& e : standingIn) e.second.p += slide; f.rootPosition += slide; } }
		std::vector<BodyPose> frames = recoveryFrames(standingIn, dir);
		for (int k = 0; k < 4; k++) {
			Vec3 extra; std::vector<BodyPose*> fp; for (auto& fr : frames) fp.push_back(&fr);
			keepInsideCage(fp, extra, limit - .05); if (extra.lengthSq() == 0) break;
			for (BodyPose* pp : {&start, &standingIn}) for (auto& e : *pp) e.second.p += extra;
			f.rootPosition += extra;
		}
		koRise[i] = KoRise{start, frames};
	}
	const KoRise& r = *koRise[i];
	return down[i] > GET_UP_DURATION ? r.start : recoveryPose(r.start, r.frames, GET_UP_DURATION - down[i]);
}

BodyPose Crowd::drawPose(int i) {
	if (down[i] > 0 && !match.eliminated[i]) if (auto p = knockdownPose(i)) return *p;
	return fighters[i].currentPoseTarget;
}

std::vector<Vec3> Crowd::cameraBodyPoints(int i, bool includeEliminated) {
	std::vector<Vec3> out; if (!includeEliminated && match.eliminated[i]) return out;
	const std::optional<BodyPose> p = down[i] > 0 ? knockdownPose(i) : std::optional<BodyPose>(fighters[i].currentPoseTarget);
	if (p) for (const auto& e : *p) out.push_back(e.second.p);
	return out;
}
std::vector<Vec3> Crowd::bodyPoints() { std::vector<Vec3> out; for (int i = 0; i < n; i++) { auto v = cameraBodyPoints(i); out.insert(out.end(), v.begin(), v.end()); } return out; }

Crowd::Focus Crowd::cameraFocus() {
	Focus out; out.player = pos(0);
	if (refOn && (playerRefTarget || refAim[0] || (refGrapple && refGrapple->fighter == 0))) {
		out.target = -1; out.opponent = observer.position; out.points = cameraBodyPoints(0, true);
		const RefView rv = referee(); out.points.push_back(rv.position); out.points.push_back(rv.position + Vec3(0, 1.83, 0));
		return out;
	}
	auto valid = [&](int i) { return i > 0 && i < n && !match.eliminated[i] && (!match.teams || (*match.teams)[i] != (*match.teams)[0]); };
	int preferred;
	if (auto pair = ground.get(0)) preferred = pair->ids[0] == 0 ? pair->ids[1] : pair->ids[0];
	else preferred = ties[0] >= 0 ? ties[0] : sequenceTargetValid() ? *sequenceTarget : playerTarget;
	int target = -1;
	if (valid(preferred)) target = preferred;
	else { double bd = INFINITY; for (int i = 0; i < n; i++) if (valid(i)) { const double d = pos(i).distanceToSquared(pos(0)); if (d < bd) { bd = d; target = i; } } }
	out.target = target; if (target >= 0) out.opponent = pos(target);
	out.points = cameraBodyPoints(0, true);
	if (target >= 0) { auto v = cameraBodyPoints(target); out.points.insert(out.points.end(), v.begin(), v.end()); }
	return out;
}

Crowd::RefView Crowd::referee() const {
	RefView v; const ArcadeOfficial& hp = officialHP();
	if (tempAnchor && !(arcade && arcade->down)) { v.visible = true; v.position = tempRef; v.facing = *tempAnchor; v.gesture = tempGesture; v.lying = hp.down > 0; }
	else if (refOn) { v.visible = true; v.position = observer.position; v.facing = observer.target >= 0 ? pos(observer.target) : pos(0); v.gesture = observer.waving ? "wave" : "observe"; v.lying = hp.down || refGrapple; }
	else { v.visible = false; v.position = tempRef; v.facing = pos(0); }
	return v;
}
Crowd::RefCamera Crowd::refereeCamera() const {
	RefCamera c; c.position = tempAnchor ? tempRef : observer.position;
	c.focus = tempAnchor ? *tempAnchor : observer.target >= 0 ? pos(observer.target) : (pos(0) + pos(playerTarget)) * .5;
	return c;
}
std::optional<Crowd::GroundFrame> Crowd::groundControlFrame() const {
	auto pair = ground.get(0);
	if (pair && pair->state.active() && pair->state.stage != 3 && !pair->breaking) return GroundFrame{pair->forward, pair->ids[pair->state.top] == 0};
	return std::nullopt;
}
int Crowd::groundTop(int i) const {
	auto pair = ground.get(i); if (!pair) return -1;
	return pair->breaking ? pair->breaking->top : pair->ids[pair->state.top];
}

bool Crowd::setGround(AdvancedGround g) {
	if (watch || down[0] > 0) return false;
	preferredGround = g; auto p = ground.get(0);
	if (p && !p->breaking && p->ids[p->state.top] == 0) p->state.setAdvanced(g);
	return true;
}
bool Crowd::setGrip(const std::string& g) {
	if (watch || down[0] > 0) return false;
	if (ground.has(0)) { gripBook.choose(0, g); return true; }  // MENU-001: a grip picked on the ground is kept for the next clinch
	if (ties[0] < 0) { gripBook.choose(0, g); return true; }
	if (gripCooldown > 0 || gripBook.choices[0].grip == g || !actions[0].punch.empty()) return false;
	gripBook.choose(0, g); shot[0] = shot[ties[0]] = 0; gripCooldown = GRIP_SWITCH_COOLDOWN; actions[0].last = gripLabel(gripBook.resolution(0, ties[0]).grip);
	return true;
}
void Crowd::setReferee(bool on) {
	refOn = on;
	if (on && options.arcadeReferee && !arcade) arcade = ArcadeOfficial();
	if (!on) { arcade.reset(); playerRefTarget = false; refGrapple.reset(); std::fill(initialRefRush.begin(), initialRefRush.end(), false); std::fill(crawlUntil.begin(), crawlUntil.end(), 0); }
}
void Crowd::setMode(const std::string& m) {
	if (mode == m) return;
	endSequence();
	const bool preserveTie = mode == "pressure" && m == "pressure";
	mode = m; if (preserveTie) return;
	const TrainingBehavior tb = trainingBehavior(m);
	for (int i = 0; i < n; i++) {
		if ((i > 0 || watch) && (((m == "nearest" || m == "hunt") && gripReady[i] < 0) || tb.special)) {
			gripBook.choose(i, tb.seekShot ? "double-underhooks" : tb.special ? "lead-collar-biceps" : styleGrip(ids[i])); gripReady[i] = 0;
		}
		roam[i].until = 0; refAim[i] = false; unlink(i); targets[i] = -1; actions[i].punch.clear(); actions[i].queued.clear();
		fighters[i].move(0, 0); fighters[i].rootVelocity = Vec3();
	}
}

} // namespace tttc
