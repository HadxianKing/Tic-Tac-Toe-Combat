#include "TTTCClinchMotion.h"

namespace tttc {

namespace { constexpr double INTENT = .12; }

CoupledClinch coupleClinch(const Motion& red, const Motion& blue, const Vec3& axis) {
	const Vec3 d = axis.flat().normalized(), t(-d.z, 0, d.x);
	const Vec3 r(red.x, 0, red.z), b(blue.x, 0, blue.z);
	const double rt = r.dot(t), bt = b.dot(t), rn = r.dot(d), bn = b.dot(d);
	const double common = rt * bt > 0 ? jsSign(rt) * std::min(std::abs(rt), std::abs(bt)) : 0;
	const double rotation = (rt - bt) * .78;
	double pr = rn > 0 ? rn * .64 : rn, qr = bn < 0 ? bn * .64 : bn;
	std::string interaction = "neutral";
	if (rn > INTENT && bn < -INTENT) { pr = qr = 0; interaction = "stalemate"; }
	else if (rn > INTENT && bn > INTENT) { pr = qr = (rn + bn) * .5; interaction = "red-drives"; }
	else if (rn < -INTENT && bn < -INTENT) { pr = qr = (rn + bn) * .5; interaction = "blue-drives"; }
	else if (rn < -INTENT && bn > INTENT) interaction = "mutual-retreat";
	else if (std::abs(rn) > INTENT || std::abs(bn) > INTENT) interaction = "single-pressure";
	const Vec3 p = d * pr + t * (common + rotation), q = d * qr + t * (common - rotation);
	return {{p.x, p.z}, {q.x, q.z}, rotation, common, interaction};
}

ContestStep ClinchContest::step(double dt, const Motion& red, const Motion& blue, const Vec3& axis, bool extended, bool blocked,
	double exit0, double exit1, double followSeconds) {
	const Vec3 d = axis.flat().normalized();
	const Vec3 v[2] = {Vec3(red.x, 0, red.z), Vec3(blue.x, 0, blue.z)};
	const double out[2] = {-v[0].dot(d), v[1].dot(d)};
	const int lead = out[0] > .16 && out[0] >= out[1] ? 0 : out[1] > .16 ? 1 : -1;
	drive = std::max(0.0, drive - dt);
	if (lead < 0) { reset(); return {false, -1}; }
	const Vec3 moving = v[lead].normalized(), &other = v[1 - lead];
	const bool matching = other.length() > .14 && other.normalized().dot(moving) > .82 && other.dot(moving) >= v[lead].length() * .55;
	if (leader != lead) { reset(); leader = lead; }
	const bool turned = previous.lengthSq() > .1 && moving.dot(previous) < .82;
	if (turned) { drive = 0; changed = follow > .08; angle = 0; follow = 0; retreat = 0; }
	previous = moving;
	if (matching) { follow += dt; retreat = 0; changed = false; angle = 0; if (follow >= followSeconds - 1e-8) { drive = .65; follow = 0; } }
	else { follow = 0; retreat = extended ? retreat + dt : 0; if (changed) angle = extended ? angle + dt : 0; }
	const double exitWindow = lead == 0 ? exit0 : exit1;
	return {extended && !blocked && (retreat >= exitWindow - 1e-8 || (changed && angle >= 1.0 / 3 - 1e-8)), drive > 0 ? 1 - lead : -1};
}

} // namespace tttc
