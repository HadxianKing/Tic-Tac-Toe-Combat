#include "TTTCArena.h"
#include <numeric>

namespace tttc {

double arenaRadius(ArenaSize s) { return s == ArenaSize::Small ? 2.65 : s == ArenaSize::Large ? 5.15 : 3.5; }

std::vector<int> teamAssignments(int n) {
	std::vector<int> t(n); for (int i = 0; i < n; i++) t[i] = (n % 2 == 1 && i == n - 1) ? 1 : i % 2; return t;
}

bool eligibleEnemy(int i, int j, const std::vector<bool>& live, const std::vector<int>* teams) {
	return i != j && j < (int)live.size() && live[j] && (!teams || (*teams)[i] != (*teams)[j]);
}

std::vector<int> slotTeams(int n, const std::vector<int>* slots) {
	const std::vector<int> base = teamAssignments(n);
	if (!slots || static_cast<int>(slots->size()) != n) return base;
	std::vector<int> t(n); for (int i = 0; i < n; i++) t[i] = i == 0 ? 0 : (*slots)[i] == 0 || (*slots)[i] == 1 ? (*slots)[i] : base[i];
	std::set<int> u(t.begin(), t.end()); return u.size() < 2 ? base : t;
}

ArenaMatch::ArenaMatch(int c, int l, bool t, const std::vector<int>& slotTeam) : count(c), lives(l), knockdowns(c, 0), scored(c, 0), eliminated(c, false) {
	if (t) teams = slotTeams(c, slotTeam.empty() ? nullptr : &slotTeam);
}

void ArenaMatch::downMany(const std::vector<int>& ids, int attacker) {
	if (done) return;
	std::set<int> seen;
	for (int i : ids) {
		if (!seen.insert(i).second) continue;
		if (eliminated[i]) continue;
		knockdowns[i]++;
		if (attacker >= 0 && attacker != i) scored[attacker]++;
		if (lives && knockdowns[i] >= lives) eliminated[i] = true;
	}
	std::vector<int> alive; for (int i = 0; i < count; i++) if (!eliminated[i]) alive.push_back(i);
	if (lives && teams) {
		std::set<int> ts; for (int i : alive) ts.insert((*teams)[i]);
		if (ts.size() <= 1) { done = true; winner = alive.empty() ? std::optional<int>() : std::optional<int>((*teams)[alive[0]]); }
	} else if (lives && !teams && alive.size() <= 1) {
		done = true; winner = alive.empty() ? std::optional<int>() : std::optional<int>(alive[0]);
	}
}

void ArenaMatch::finishByTime() {
	if (done) return;
	done = true;
	struct Score { int id, lives, scored; };
	std::vector<Score> scores;
	if (teams) {
		for (int team = 0; team < 2; team++) {
			Score s{team, 0, 0};
			for (int i = 0; i < count; i++) if ((*teams)[i] == team) { s.lives += std::max(0, lives - knockdowns[i]); s.scored += scored[i]; }
			scores.push_back(s);
		}
	} else for (int i = 0; i < count; i++) scores.push_back({i, std::max(0, lives - knockdowns[i]), scored[i]});
	std::stable_sort(scores.begin(), scores.end(), [](const Score& a, const Score& b) { return a.lives != b.lives ? a.lives > b.lives : a.scored > b.scored; });
	if (scores.size() > 1 && scores[0].lives == scores[1].lives && scores[0].scored == scores[1].scored) winner.reset();
	else if (!scores.empty()) winner = scores[0].id; else winner.reset();
}

std::vector<Standing> ArenaMatch::standings() const {
	std::vector<Standing> s;
	for (int i = 0; i < count; i++) s.push_back({i, lives ? std::optional<int>(std::max(0, lives - knockdowns[i])) : std::nullopt, knockdowns[i], scored[i], (bool)eliminated[i]});
	std::stable_sort(s.begin(), s.end(), [](const Standing& a, const Standing& b) {
		if (a.eliminated != b.eliminated) return !a.eliminated;
		if (a.knockdowns != b.knockdowns) return a.knockdowns < b.knockdowns;
		if (a.scored != b.scored) return a.scored > b.scored;
		return a.fighter < b.fighter;
	});
	return s;
}

void RefereePolicy::update(double dt, const std::vector<Vec3>& positions, const std::vector<bool>& down, double radius,
	const std::vector<bool>& eliminated, const std::vector<double>& health, const std::vector<double>& recent) {
	for (auto it = served.begin(); it != served.end();) { if (!down[*it]) it = served.erase(it); else ++it; }
	auto elim = [&](int i) { return i < (int)eliminated.size() && eliminated[i]; };
	if (target >= 0 && (!down[target] || (elim(target) && arrivalTime >= 1.2))) { target = -1; waving = false; arrivalTime = 0; }
	if (target < 0) {
		double best = std::numeric_limits<double>::infinity();
		for (int i = 0; i < (int)down.size(); i++) if (down[i] && !served.count(i)) {
			double d = !recent.empty() ? -(i < (int)recent.size() ? recent[i] : -1) : position.distanceToSquared(positions[i]);
			if (d < best) { best = d; target = i; }
		}
	}
	int vulnerable = -1;
	for (int i = 0; i < (int)health.size(); i++) if (!down[i] && health[i] <= 20 && (vulnerable < 0 || health[i] < health[vulnerable])) vulnerable = i;
	Vec3 goal = target >= 0 ? positions[target].flat() + aside(positions[target], .65, .45)
		: vulnerable >= 0 ? positions[vulnerable].flat() + aside(positions[vulnerable], 1.2, .9) : observe(positions, down, radius);
	if (goal.length() > radius - .25) goal = goal.withLength(radius - .25);
	Vec3 v = goal - position; double d = v.length();
	if (d > .001) position += v * std::min(1.0, dt * 2.1 / d);
	waving = target >= 0 && position.distanceTo(positions[target].flat()) < 1.1;
	if (waving) { served.insert(target); arrivalTime += dt; }
}

Vec3 RefereePolicy::observe(const std::vector<Vec3>& positions, const std::vector<bool>& down, double radius) const {
	std::vector<Vec3> live; for (size_t i = 0; i < positions.size(); i++) if (!down[i]) live.push_back(positions[i]);
	Vec3 center; for (auto& p : live) center += p; center = (center * (1.0 / std::max<size_t>(1, live.size()))).flat();
	Vec3 best; double score = -std::numeric_limits<double>::infinity();
	for (int k = 0; k < 12; k++) {
		double a = k * kPi / 6; Vec3 p = center + Vec3(js::cos(a) * 2.15, 0, js::sin(a) * 2.15);
		if (p.length() > radius - .3) continue;
		double clearance = 4; for (auto& v : live) clearance = std::min(clearance, v.distanceTo(p));
		double s = clearance - .12 * p.distanceTo(position) - blocking(p, center);
		if (s > score) { score = s; best = p; }
	}
	return best;
}

std::optional<Vec3> RefereePolicy::retreat(int i, const std::vector<Vec3>& positions, const std::vector<bool>& live, double radius) const {
	if (!waving || !live[i] || i == target) return std::nullopt;
	Vec3 d = (positions[i] - positions[target]).flat();
	if (d.length() >= REF_CLEARANCE_RADIUS) return std::nullopt;
	std::vector<Vec3> others; for (size_t j = 0; j < positions.size(); j++) if (live[j] && (int)j != i) others.push_back(positions[j]);
	return clearanceDirection(positions[i], positions[target], position, radius, others);
}

Vec3 RefereePolicy::aside(const Vec3& at, double far, double side) const {
	if (!view) return {far, 0, side};
	Vec3 d = (at.flat() - *view).flat();
	if (d.lengthSq() < 1e-6) return {far, 0, side};
	d = d.normalized();
	return d * far + Vec3(-d.z, 0, d.x) * side;
}

double RefereePolicy::blocking(const Vec3& p, const Vec3& center) const {
	if (!view) return 0;
	Vec3 toC = (center - *view).flat(), toP = (p - *view).flat(); double dc = toC.length(), dp = toP.length();
	if (dc < 1e-3 || dp < 1e-3) return 0;
	double ang = toC.angleTo(toP), cone = 40 * kPi / 180, front = dp < dc + .6 && ang < cone ? 6 * (1 - ang / cone) : 0;
	return front - .6 * (p - center).flat().normalized().dot(toC.normalized());
}

double turnDamageScale(double r) { return std::abs(r) > .25 ? .30 : 1; }

bool ArcadeOfficial::hit(int attacker, double damage) {
	if (!vulnerable()) return false;
	health = std::max(0.0, health - damage); lastAttacker = attacker; if (health == 0) down = 5; return true;
}
bool ArcadeOfficial::forceBlast(int attacker) { if (!vulnerable()) return false; health = 0; lastAttacker = attacker; down = 1e-6; return true; }
std::optional<int> ArcadeOfficial::tick(double dt) {
	if (down > 0) { down = std::max(0.0, down - dt); if (down <= 1e-8) { down = 0; health = 50; immunity = 5; return lastAttacker; } }
	else immunity = std::max(0.0, immunity - dt);
	return std::nullopt;
}

double blastHealth(double h, bool active, double maxHP) { return !active ? h : h < maxHP * .1 ? 0 : h * .5; }

int selectRoamTarget(int i, const std::vector<Vec3>& positions, const std::vector<bool>& live, const std::vector<int>* teams, double roll, bool allowRef, int refWeight) {
	std::vector<int> pool; for (int j = 0; j < (int)positions.size(); j++) if (eligibleEnemy(i, j, live, teams)) pool.push_back(j);
	if (allowRef) for (int k = 0; k < refWeight; k++) pool.push_back((int)positions.size());
	if (pool.empty()) return -1;
	int idx = (int)std::floor(std::max(0.0, roll) * pool.size());
	return pool[std::min((int)pool.size() - 1, idx)];
}

Vec3 clearanceDirection(const Vec3& self, const Vec3& protectedAt, const Vec3& official, double radius, const std::vector<Vec3>& others) {
	Vec3 away = (self - protectedAt).flat();
	if (away.length() < .001) away = {1, 0, 0}; else away = away.normalized();
	Vec3 best; double score = -std::numeric_limits<double>::infinity();
	for (int k = 0; k < 16; k++) {
		double a = k * kPi / 8; Vec3 d(js::cos(a), 0, js::sin(a)), next = self.flat() + d * .65;
		if (next.length() > radius - .08) continue;
		double gain = next.distanceTo(protectedAt.flat()) - self.flat().distanceTo(protectedAt.flat());
		double room = 1; for (auto& p : others) if (p.distanceTo(self) > .05) room = std::min(room, next.distanceTo(p.flat()));
		double refRoom = next.distanceTo(official.flat());
		double s = gain * 2 + room * .65 + std::min(1.5, refRoom) * .4 + d.dot(away) * .15;
		if (s > score) { score = s; best = d; }
	}
	if (best.lengthSq() < .001) best = -self.flat().normalized();
	return best;
}

} // namespace tttc
