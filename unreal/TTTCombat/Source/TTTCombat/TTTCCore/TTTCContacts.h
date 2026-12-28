#pragma once
// Ports of simulator/melee-contact.ts (rear approach and body hit lanes),
// official-contact.ts (hitting or crowding the referee) and referee-blast.ts
// (the referee's expanding blast that drains health).
#include "TTTCImpact.h"
#include "TTTCArena.h"
#include "TTTCGrapplePoses.h"

namespace tttc {

bool rearApproach(const Vec3& attacker, const Vec3& victim, const Vec3& forward, double maxRange = 1.25);
std::vector<ContactTarget> bodyContactTargets(const BodyPose& p);
std::vector<ContactTarget> strikeBodyTargets(const BodyPose& p, const std::string& strike, bool ground = false);
struct BodyContact { Sample sample; Contact hit; };
// previous: the last sample, or null to use this one; strike empty = whole-body lanes.
BodyContact contactAgainstBody(const Vec3& point, const BodyPose& pose, const Sample* previous = nullptr, double radius = .105,
	const std::string& strike = "", bool ground = false);

Sample officialSample(const Vec3& point, const Vec3& at);
Contact officialContact(const Vec3& before, const Vec3& after, const Vec3& at);
Vec3 officialSpacing(const Vec3& fighter, const Vec3& official);

constexpr double BLAST_RADIUS = 2 * REF_CLEARANCE_RADIUS, BLAST_EXPANSION = .65, BLAST_DRAIN = 2;
inline double refereeWeight(bool hunt) { return hunt ? 4 : 1; }
class RefereeBlast {
public:
	explicit RefereeBlast(int n) : pending(n, 0), remaining(n, 0), hit(n, false) {}
	Vec3 center; double age = INFINITY; int attacker = -1;
	std::vector<double> pending, remaining; std::vector<bool> hit;
	void start(const Vec3& c, int who) { center = c.flat(); age = 0; attacker = who; std::fill(hit.begin(), hit.end(), false); }
	double radius() const { return BLAST_RADIUS * std::min(1.0, age / BLAST_EXPANSION); }
	bool visible() const { return age < BLAST_EXPANSION + .45; }
	void cancel(int i) { pending[i] = remaining[i] = 0; }
	std::vector<int> tick(double dt, const std::vector<Vec3>& positions, std::vector<double>& health, const std::vector<double>& maxHP, const std::vector<bool>& live);
};

} // namespace tttc
