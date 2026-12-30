#pragma once
// Port of simulator/crowd.ts: the fight engine the live web game runs for every
// match, one on one included (match-config.ts matchBackend). It poses every
// fighter kinematically (no physics step), so it ports exactly: standing
// movement and strikes, clinch ties and wrestling, takedowns and the ground
// game, knockdowns and the get-up, the referee, the arcade referee's blast,
// roaming and celebrations. Drawing (health bars, markers, the referee's
// model) belongs to the game layer, which reads the poses and metrics here.
#include "TTTCActions.h"
#include "TTTCArena.h"
#include "TTTCCelebrations.h"
#include "TTTCClinchMotion.h"
#include "TTTCCombatShared.h"
#include "TTTCCombos.h"
#include "TTTCContacts.h"
#include "TTTCDefense.h"
#include "TTTCDefenseBrain.h"
#include "TTTCFighterBrain.h"
#include "TTTCGroundAI.h"
#include "TTTCLooks.h"
#include "TTTCMatchStats.h"
#include "TTTCStance.h"
#include "TTTCGait.h"
#include "TTTCGrapple.h"
#include "TTTCGrapplePolicy.h"
#include "TTTCProfiles.h"
#include "TTTCRecovery.h"
#include "TTTCVendorFighter.h"
#include <map>
#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace tttc {

// Crowd behaviour for the opponents (CrowdMode): idle, hunt, nearest (Characters
// Default style: each fighter's own style brain), defensive, pressure, or a training
// mode (grappler, clinch-attacker, ground-pound). Clinch and retreat were folded into
// Clinch attacker on Dec 28.
struct CrowdSlot { std::string skin = "classic"; double toughness = 1; std::vector<std::string> celebrations; int team = -1; /* LOOK-012: 0 or 1 picked in Customize */ };
struct CrowdOptions {
	ArenaSize size = ArenaSize::Medium; int lives = 0; bool teams = false, referee = false, arcadeReferee = false, watch = false, refHunt = false;
	double duration = 0;
	std::vector<CrowdSlot> roster;          // when it holds count + 1 slots it names every fighter
	std::vector<double> toughness;          // per fighter, used without a roster
	bool blocksRig = false;                 // getRigMode() === 'blocks': no stance lift
	double groundSeed = 0x5eed1234;         // GAI-001: seeded ground and brain decisions
	bool variedGround = true;               // groundAI 'varied' (default) or 'fixed'
	bool celebrate = false;                 // STAT-011: the winner celebrates before the match freezes (the game sets it)
};

const std::vector<std::string>& celebrationIds();
std::string defaultCelebration(const std::string& skin);
std::vector<std::string> crowdRoster(int count, const std::string& skin, const std::vector<std::string>& available);
inline Stick boundedInput(double x, double z) {
	if (!std::isfinite(x) || !std::isfinite(z)) return {0, 0};
	const double d = std::max(1.0, jsHypot({x, z})); return {x / d, z / d};
}
int nearestTarget(int i, const std::vector<Vec3>& positions, const std::vector<bool>& alive, const std::string& mode, const std::vector<int>* teams);

class Crowd {
public:
	// count: opponents. skin: the opponents' skin ("all" cycles through available). playerSkin: fighter 0.
	Crowd(int count, const std::string& skin, const std::string& playerSkin, const std::vector<std::string>& available,
		const std::string& initialMode = "hunt", const CrowdOptions& options = {});

	static constexpr double fixed = 1.0 / 30;
	// One fixed step. gesture: neutral, guard, down or up (the knob).
	void step(Stick input = {}, const std::string& gesture = "neutral");
	void action(const std::string& a, const std::string& gesture = "neutral", bool held = false, const std::string& override_ = "");
	bool sequenceStrike(const std::string& s);
	bool beginSequence();
	void endSequence() { sequenceTarget.reset(); }
	bool sequenceTargetValid() const;
	void setPlayerRefTarget(bool on) { if (!watch && arcade) { playerRefTarget = on; if (on && ties[0] >= 0) unlink(0); } }
	bool setGround(AdvancedGround g);
	bool setStance(const std::string& s) { if (watch || (s != "ORTHODOX" && s != "SOUTHPAW")) return false; preferredStance[0] = s; return true; }
	bool setGrip(const std::string& g);
	void setReferee(bool on);
	void setMode(const std::string& m);

	// What the game layer draws.
	int count() const { return n; }
	const BodyPose& pose(int i) const { return fighters[i].currentPoseTarget; }
	// The pose to draw: the knocked-down pose while down (shared with occupancy, as the web sync).
	BodyPose drawPose(int i);
	Vec3 position(int i) const { return pos(i == 1 ? playerTarget : i); }
	Vec3 fighterPosition(int i) const { return pos(i); }
	double facing(int i) const { return fighters[i].facingAngle; }
	bool eliminated(int i) const { return match.eliminated[i]; }
	bool isDown(int i) const { return down[i] > 0; }
	bool isGround(int i = 0) const { return ground.has(i); }
	int groundPairs() const { return static_cast<int>(ground.size()) / 2; }
	int activeTies() const { int c = 0; for (int t : ties) if (t >= 0) c++; return c / 2; }
	bool isClinch() const { return ties[0] >= 0 && !ground.has(0) && actions[0].mode == "clinch"; }
	struct GroundFrame { Vec3 forward; bool top; };
	std::optional<GroundFrame> groundControlFrame() const;
	struct Focus { int target = -1; Vec3 player; std::optional<Vec3> opponent; std::vector<Vec3> points; };
	Focus cameraFocus();
	std::vector<Vec3> bodyPoints();
	struct RefView { bool visible = false; Vec3 position, facing; std::string gesture = "observe"; bool lying = false; };
	RefView referee() const;
	struct RefCamera { Vec3 position, focus; };
	RefCamera refereeCamera() const;

	// The state the HUD and the tests read (crowd.ts metrics, the parts the game uses).
	int ticks = 0, hits = 0, refHits = 0, rearEntries = 0, arenaTakedowns = 0, playerTarget = 1;
	std::string last = "Ready", mode, clinchInteraction = "neutral", refMessage;
	bool guarding = false;
	std::vector<double> health, maxHP, down; std::vector<int> targets, ties, hitCount, fighterHitCount, koCount, checkLeg, checkAttacker;
	std::vector<double> shot;
	std::vector<std::string> ids, activeCelebration;
	std::vector<Actions> actions;
	ArenaMatch match;
	GrappleFeedback grappleFeedback;
	GripBook gripBook;
	double gripCooldown = 0;
	AdvancedGround preferredGround = AdvancedGround::KneeOnBelly;
	RefereeBlast shock;
	double limit;
	std::vector<VendorFighter> fighters;
	std::vector<Vec3> chestBody;  // the vendor's chest body: what other fighters turn to face
	// A move or clip playing on the skeleton itself this step (tttcSkeletonPose): the skin
	// loads it directly instead of following the blocks.
	std::vector<std::optional<RigSnapshot>> skeletonPose;
	const Grapple* grapple(int i = 0) const { auto p = ground.get(i); return p ? &p->state : nullptr; }
	int groundTop(int i = 0) const;     // fighter on top of i's ground pair, -1 when none
	int groundPartner(int i = 0) const { auto p = ground.get(i); return p ? (p->ids[0] == i ? p->ids[1] : p->ids[0]) : -1; }
	bool groundBreaking(int i = 0) const { auto p = ground.get(i); return p && p->breaking.has_value(); }
	double hitReaction(int i) const { return std::max(0.0, reactions[i].until - ticks * fixed); }
	struct Reaction { double until = 0; std::string zone = "head"; Vec3 direction; double strength = 0; };
	const Reaction& reaction(int i) const { return reactions[i]; }
	// DEF-001..009: each fighter's defense brain, and how far this tick's slip or roll moved each part.
	std::vector<DefenseBrain> defenseBrains;
	std::vector<std::map<std::string, Vec3>> defenseShift;
	struct DefenseEvent { int defender, attacker; std::string strike, kind, label; bool success, read; std::string outcome; };
	std::vector<DefenseEvent> defenseEvents;
	std::vector<std::map<std::string, int>> defenseOutcomes;
	struct DefenseRolls { int strikes = 0, defended = 0; };
	std::vector<DefenseRolls> defenseRolls;
	GroundTally groundTally;
	struct Evade { std::string plan = "defend"; double until = 0; GroundRandom rng; };
	std::vector<Evade> evade;
	// STAT-002..012: each fighter's numbers, the end-of-match report, and watching on after the player is out.
	MatchStats stats;
	MatchReport matchStats() { return stats.report(snapshotForStats(), endedAt >= 0 ? endedAt : ticks * fixed, duration); }
	bool celebrating() const { return match.done && (endedAt < 0 ? options.celebrate && !skipped && match.winner.has_value() : victoryLeft > 0); }
	bool playerOut() const { return !watch && !match.done && match.lives && match.eliminated[0]; }
	bool skipToResults() { if (match.done || watch || !match.eliminated[0]) return false; skipped = true; match.finishPlayerOut(); endedAt = ticks * fixed; last = "Skipped to results"; return true; }
	double guardChance(int j) const { return aiGuardChance(mode, profiles[j].guard); }
	bool defending(int j) const { return j == 0 && !watch ? guarding : mode == "defensive" || reactGuardUntil[j] > ticks * fixed; }

private:
	struct Breaking { double elapsed = 0; int top = 0; BodyPose start[2]; std::vector<BodyPose> frames[2]; };
	struct GroundPair {
		int ids[2] = {0, 0}; Grapple state; BodyPose base[2], start[2]; Vec3 anchor, forward; bool damage = false; double scootClock = 0;
		std::optional<double> matReturn; std::optional<Breaking> breaking;
		std::optional<std::string> seen; bool release = false; std::string releaseStrike;
		int index(int id) const { return ids[0] == id ? 0 : ids[1] == id ? 1 : -1; }
	};
	// A JavaScript Map: insertion-ordered, setting an existing key keeps its place.
	struct GroundMap {
		std::vector<std::pair<int, std::shared_ptr<GroundPair>>> items;
		bool has(int k) const { for (auto& e : items) if (e.first == k) return true; return false; }
		std::shared_ptr<GroundPair> get(int k) const { for (auto& e : items) if (e.first == k) return e.second; return nullptr; }
		void set(int k, std::shared_ptr<GroundPair> v) { for (auto& e : items) if (e.first == k) { e.second = v; return; } items.push_back({k, v}); }
		void erase(int k) { for (size_t i = 0; i < items.size(); i++) if (items[i].first == k) { items.erase(items.begin() + static_cast<long>(i)); return; } }
		size_t size() const { return items.size(); }
		std::vector<std::shared_ptr<GroundPair>> pairs() const;  // new Set(ground.values())
	};
	struct Roam { double until = 0, celebrate = 0; int target = -1; Vec3 away; };
	struct RefGrapple { int fighter; double elapsed; Vec3 anchor, forward; BodyPose base; };
	struct KoRise { BodyPose start; std::vector<BodyPose> frames; };
	struct Lock { int fighter = -1; const Vec3* point = nullptr; };

	int n;
	bool watch, refHunt; double duration;
	CrowdOptions options;
	std::vector<Profile> profiles;
	std::vector<double> rotating, tieAge, tieCooldown, gripReady, riseWindows, lastHit, cooldown, breakAway, crawlUntil, recent;
	std::vector<bool> landed, refAim, initialRefRush;
	std::vector<ClinchContest> contests;
	std::vector<ClinchDownIntent> downIntents;
	std::vector<std::optional<CannonGaitState>> gaitStates;
	std::vector<std::optional<KoRise>> koRise;
	std::vector<std::vector<std::string>> chosenCelebrations;
	std::vector<Roam> roam;
	std::vector<Reaction> reactions;
	std::vector<std::vector<int>> victimsPerStrike;
	std::vector<std::map<int, Sample>> previousContacts;
	std::vector<int> contactSerial;
	std::vector<Lock> locks;
	std::vector<int> opponents;  // setOpponent
	GroundMap ground;
	RefereePolicy observer; bool refOn = false;  // ref = refOn ? observer : null
	ArcadeOfficial ordinaryOfficial; std::optional<ArcadeOfficial> arcade;
	std::optional<RefGrapple> refGrapple;
	bool playerRefTarget = false;
	std::optional<int> sequenceTarget;
	Vec3 tempRef{0, 0, -2}; std::optional<Vec3> tempAnchor; std::string tempGesture = "observe";
	static constexpr uint32_t DEFENSE_SEED = 0x5eed;
	std::vector<double> reactGuardUntil; std::vector<std::map<int, int>> defenseDecided;
	GroundRandom groundRng; std::map<int, GroundBrain> brains; bool variedGround = true;
	struct Drive { bool drive = false; double until = 0; GroundRandom rng; };
	struct ShotPlan { std::string plan = "shoot"; double until = 0; GroundRandom rng; };
	std::vector<Drive> drives; std::vector<FighterBrain> brains2; std::vector<std::optional<BrainOutput>> brainOut; std::vector<double> struckAt;
	std::vector<ShotPlan> shots;
	static constexpr double VICTORY_SECONDS = 3.2;
	std::vector<double> celebrateLen; double endedAt = -1, victoryLeft = 0; bool playerOutSeen = false, skipped = false;
	std::vector<int> releaseBonus;
	void startVictory();
	MatchSnapshot snapshotForStats() const;
	std::string groundStrikeArm(const GroundPair& pair, int k, const std::string& punch) const;
	std::vector<std::string> preferredStance, appliedStance; std::vector<StanceBrain> stanceBrains; std::vector<std::vector<double>> cleanHitTimes;
public:
	std::vector<int> stanceSwitches;
private:
	const Profile& styleOf(int i) const;  // MODE-003
	bool reactiveDefense() const { return mode != "defensive" && aiGuardChance(mode, 1) > 0; }
	void finishDefense(int j, DefensePlan& p);
	Vec3 aimAt(int j, int i, const std::string& name, const BodyPose& target) const;
	const std::string& shotPlan(int i, double now);

	Vec3 pos(int i) const;
	std::vector<bool> alive() const;
	ArcadeOfficial& officialHP() { return arcade ? *arcade : ordinaryOfficial; }
	const ArcadeOfficial& officialHP() const { return arcade ? *arcade : ordinaryOfficial; }
	const std::vector<int>* teams() const { return match.teams ? &*match.teams : nullptr; }
	void knockDown(int j, int i, double now, bool score = true);
	void unlink(int i);
	bool link(int i, int j);
	Vec3 direction(int i, int j) const { return (pos(j) - pos(i)).flat().normalized(); }
	void resetStrikeContacts(int i);
	bool gripAllows(int i, const std::string& s) const;
	bool begin(int i, const std::string& s);
	void startGround(int i, int j, bool rear = false);
	bool rearEntry(int i, int j);
	void poseStrike(int i, int j);
	void resetFighter(int i, double x, double z);
	void updateFighter(int i);  // planReferencePose
	std::optional<BodyPose> knockdownPose(int i);
	std::vector<Vec3> cameraBodyPoints(int i, bool includeEliminated = false);
};

} // namespace tttc
