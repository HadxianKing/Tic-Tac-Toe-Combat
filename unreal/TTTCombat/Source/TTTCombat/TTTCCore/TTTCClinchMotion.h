#pragma once
// Port of simulator/clinch-motion.ts: how two tied fighters' sticks combine
// (coupleClinch) and the follow, retreat and angle-change contest that breaks
// or drives a clinch (ClinchContest).
#include "TTTCGrapplePolicy.h"
#include "TTTCProfiles.h"
#include <string>

namespace tttc {

struct Motion { double x = 0, z = 0; };
constexpr double RELEASE_GAP = 1.43;
struct CoupledClinch { Motion red, blue; double rotation = 0, translation = 0; std::string interaction; };
CoupledClinch coupleClinch(const Motion& red, const Motion& blue, const Vec3& axis);
inline double strikePhase(double t) { return js::sin(kPi * clampd(t, 0, 1)); }

// CLINCH_ENTRY_RANGE (1.25) lives in TTTCProfiles.h.
struct ContestStep { bool release = false; int drive = -1; };
class ClinchContest {
public:
	double retreat = 0, follow = 0, angle = 0; int leader = -1; Vec3 previous; bool changed = false; double drive = 0;
	void reset() { retreat = follow = angle = drive = 0; leader = -1; previous = Vec3(); changed = false; }
	ContestStep step(double dt, const Motion& red, const Motion& blue, const Vec3& axis, bool extended, bool blocked,
		double exit0 = 2.0 / 3, double exit1 = 2.0 / 3, double followSeconds = GrappleTiming::follow);
};

} // namespace tttc
