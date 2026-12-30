#pragma once
// Port of simulator/match-stats.ts (STAT-001..012): each fighter's numbers through a
// match (strikes thrown and landed by kind, damage, knockdowns, takedowns, reversals,
// time on top and in the clinch, defenses), the end-of-match report with places, and
// the tally across matches by style. The stats screen that shows them comes later.
#include <map>
#include <optional>
#include <string>
#include <vector>

namespace tttc {

constexpr double MATCH_SECONDS = 300;  // every match runs on a 5 minute clock
// Strike kinds: punch, kick, knee, elbow.
std::string strikeKind(const std::string& s);
struct Kinds { int punch = 0, kick = 0, knee = 0, elbow = 0; int& at(const std::string& k); int total() const { return punch + kick + knee + elbow; } };
struct FighterLine {
	int fighter = 0; std::string style; std::optional<int> team;
	Kinds thrown, landed; int blocked = 0;
	double damageDealt = 0, damageTaken = 0; int refHits = 0, knockedDown = 0, revives = 0, takedowns = 0, reversals = 0;
	double groundTop = 0, groundBottom = 0, dominant = 0, clinch = 0; int defenses = 0, defenseTries = 0;
	std::optional<double> eliminatedAt; std::optional<int> eliminatedBy; int lastAttacker = -1;
};
struct StatRow : FighterLine {
	int place = 0; bool winner = false; std::optional<int> livesRemaining; int knockouts = 0, finishes = 0;
	double survived = 0; int strikesThrown = 0, strikesLanded = 0; double accuracy = 0; bool eliminated = false;
};
struct MatchReport { std::string end; double seconds, limit; int lives; bool teams; std::optional<int> winner, winnerTeam; std::vector<StatRow> rows; };
struct MatchSnapshot { bool playerOut = false; int lives = 0; bool done = false; std::optional<int> winner; std::optional<std::vector<int>> teams;
	std::vector<bool> eliminated; std::vector<int> knockdowns, scored; };
struct GroundStat { std::string key; int top, bottom; bool dominant; };

class MatchStats {
public:
	std::vector<FighterLine> lines;
	MatchStats(int n = 0, const std::vector<std::string>& styles = {}, const std::vector<int>* teams = nullptr);
	void observe(int i, int count, const std::string& strike) { if (count != seen[i]) { seen[i] = count; if (!strike.empty()) lines[i].thrown.at(strikeKind(strike))++; } }
	void hit(int i, int j, const std::string& strike, bool guarded, double damage);
	void refHit(int i) { lines[i].refHits++; }
	void knockdown(int j, int attacker) { lines[j].knockedDown++; if (attacker >= 0 && attacker != j) lines[j].lastAttacker = attacker; }
	void revive(int i) { lines[i].revives++; }
	void takedown(int top) { lines[top].takedowns++; }
	void defense(int j, bool worked) { lines[j].defenseTries++; if (worked) lines[j].defenses++; }
	void ground(double dt, const std::vector<GroundStat>& pairs);
	void clinch(double dt, int i) { lines[i].clinch += dt; }
	void eliminations(const std::vector<bool>& eliminated, double now);
	MatchReport report(const MatchSnapshot& m, double now, double limit = MATCH_SECONDS);
private:
	std::vector<int> seen; std::vector<std::pair<std::string, int>> tops;  // insertion-ordered, as a Map
};

// STAT-004: the running tally across matches, kept by style.
struct StyleTally { int matches = 0, wins = 0, knockouts = 0, finishes = 0; double survived = 0; int landed = 0, thrown = 0, takedowns = 0; double groundTop = 0;
	int defenses = 0; double damageTaken = 0, damageDealt = 0; int revives = 0; };
struct Tally { int matches = 0; std::map<std::string, StyleTally> styles; std::string last; };
Tally addToTally(const Tally& t, const MatchReport& r, const std::string& id = "");

} // namespace tttc
