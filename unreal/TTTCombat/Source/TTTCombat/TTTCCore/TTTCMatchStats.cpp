#include "TTTCMatchStats.h"
#include <algorithm>
#include <cctype>
#include <cmath>
#include <set>

namespace tttc {

std::string strikeKind(const std::string& s) {
	std::string l = s; for (auto& c : l) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
	return l.find("elbow") != std::string::npos ? "elbow" : l.find("knee") != std::string::npos ? "knee" : l.find("kick") != std::string::npos ? "kick" : "punch";
}
int& Kinds::at(const std::string& k) { return k == "elbow" ? elbow : k == "knee" ? knee : k == "kick" ? kick : punch; }

MatchStats::MatchStats(int n, const std::vector<std::string>& styles, const std::vector<int>* teams) {
	for (int i = 0; i < n; i++) {
		FighterLine l; l.fighter = i; l.style = i < static_cast<int>(styles.size()) ? styles[i] : "";
		if (teams && i < static_cast<int>(teams->size())) l.team = (*teams)[i];
		lines.push_back(l);
	}
	seen.assign(n, 0);
}
void MatchStats::hit(int i, int j, const std::string& strike, bool guarded, double damage) {
	FighterLine& a = lines[i]; FighterLine& b = lines[j];
	if (guarded) a.blocked++; else a.landed.at(strikeKind(strike))++;
	a.damageDealt += damage; b.damageTaken += damage; b.lastAttacker = i;
}
void MatchStats::ground(double dt, const std::vector<GroundStat>& pairs) {
	std::set<std::string> keys;
	for (const auto& p : pairs) {
		keys.insert(p.key); lines[p.top].groundTop += dt; lines[p.bottom].groundBottom += dt; if (p.dominant) lines[p.top].dominant += dt;
		auto it = std::find_if(tops.begin(), tops.end(), [&](const auto& e) { return e.first == p.key; });
		if (it != tops.end() && it->second != p.top) lines[p.top].reversals++;
		if (it != tops.end()) it->second = p.top; else tops.push_back({p.key, p.top});
	}
	tops.erase(std::remove_if(tops.begin(), tops.end(), [&](const auto& e) { return !keys.count(e.first); }), tops.end());
}
void MatchStats::eliminations(const std::vector<bool>& eliminated, double now) {
	for (size_t i = 0; i < eliminated.size(); i++) {
		FighterLine& l = lines[i];
		if (eliminated[i] && !l.eliminatedAt) { l.eliminatedAt = now;
		if (l.lastAttacker >= 0) l.eliminatedBy = l.lastAttacker; }
	}
}
MatchReport MatchStats::report(const MatchSnapshot& m, double now, double limit) {
	eliminations(m.eliminated, now);
	MatchReport r; r.end = !m.done ? "running" : limit > 0 && now >= limit - 1e-6 ? "time" : m.playerOut ? "player" : "lives";
	std::vector<int> finishes(lines.size(), 0); for (const auto& l : lines) if (l.eliminatedBy) finishes[*l.eliminatedBy]++;
	if (m.teams && m.done) r.winnerTeam = m.winner;
	if (!m.teams && m.done) r.winner = m.winner;
	std::vector<StatRow> rows;
	for (size_t i = 0; i < lines.size(); i++) {
		const FighterLine& l = lines[i]; StatRow s; static_cast<FighterLine&>(s) = l;
		const int thrown = l.thrown.total(), landed = l.landed.total();
		s.winner = m.teams ? r.winnerTeam && (*m.teams)[i] == *r.winnerTeam : r.winner && *r.winner == static_cast<int>(i);
		if (m.lives) s.livesRemaining = std::max(0, m.lives - (i < m.knockdowns.size() ? m.knockdowns[i] : 0));
		s.knockouts = i < m.scored.size() ? m.scored[i] : 0; s.finishes = finishes[i];
		s.survived = std::min(now, l.eliminatedAt ? *l.eliminatedAt : now); s.strikesThrown = thrown; s.strikesLanded = landed;
		s.accuracy = thrown ? std::min(1.0, static_cast<double>(landed) / thrown) : 0; s.eliminated = i < m.eliminated.size() && m.eliminated[i];
		rows.push_back(s);
	}
	std::vector<StatRow> order = rows;
	std::stable_sort(order.begin(), order.end(), [](const StatRow& a, const StatRow& b) {
		if (a.winner != b.winner) return a.winner;
		if (a.eliminated != b.eliminated) return !a.eliminated;
		if (a.survived != b.survived) return a.survived > b.survived;
		const int la = a.livesRemaining.value_or(0), lb = b.livesRemaining.value_or(0); if (la != lb) return la > lb;
		if (a.knockouts != b.knockouts) return a.knockouts > b.knockouts;
		if (a.damageDealt != b.damageDealt) return a.damageDealt > b.damageDealt;
		return a.fighter < b.fighter;
	});
	for (size_t k = 0; k < order.size(); k++) {
		StatRow& row = order[k]; const StatRow* prev = k ? &order[k - 1] : nullptr;
		row.place = prev && !row.winner && !prev->winner && prev->eliminated == row.eliminated && std::abs(prev->survived - row.survived) < 1e-6 &&
			prev->livesRemaining == row.livesRemaining && prev->knockouts == row.knockouts && std::abs(prev->damageDealt - row.damageDealt) < 1e-6 ? prev->place
			: prev && row.winner && prev->winner ? prev->place : static_cast<int>(k) + 1;
	}
	r.seconds = std::min(now, limit > 0 ? limit : now); r.limit = limit; r.lives = m.lives; r.teams = m.teams.has_value(); r.rows = order;
	return r;
}

Tally addToTally(const Tally& t, const MatchReport& r, const std::string& id) {
	if (r.end == "running" || (!id.empty() && t.last == id)) return t;
	Tally next = t; next.matches++; if (!id.empty()) next.last = id;
	for (const auto& row : r.rows) {
		StyleTally& s = next.styles[row.style]; s.matches++; if (row.winner) s.wins++;
		s.knockouts += row.knockouts; s.finishes += row.finishes; s.survived += row.survived; s.landed += row.strikesLanded; s.thrown += row.strikesThrown;
		s.takedowns += row.takedowns; s.groundTop += row.groundTop; s.defenses += row.defenses; s.damageTaken += row.damageTaken; s.damageDealt += row.damageDealt; s.revives += row.revives;
	}
	return next;
}

} // namespace tttc
