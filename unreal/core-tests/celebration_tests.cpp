// celebrations.ts with skeleton/moves.ts, clip.ts and hit-volumes.ts (TTTCMoves,
// TTTCCelebrations): the flips and the imported cheer, wave and dance clips, replayed
// from poses recorded with the web game's own motion files (golden-celebrations.mts).
#include "testkit.h"
#include "TTTCCelebrations.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
std::string slurp(const std::string& path) { std::ifstream f(path); std::stringstream b; b << f.rdbuf(); return b.str(); }
const char* ORDER[17] = {"pelvis", "abdomen", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftForearm", "rightForearm", "leftGlove", "rightGlove", "leftThigh", "rightThigh", "leftShin", "rightShin", "leftFoot", "rightFoot"};
}

// Loads the celebration skeleton and clips for the whole test run (as the web game warms them).
void loadCelebrationsForTests() {
	static bool done = false; if (done) return; done = true;
	RigData rig; std::string err;
	if (!RigData::parse(slurp(std::string(DATA_DIR) + "rig-combat.txt"), rig, &err)) throw TestFailure{"rig-combat.txt: " + err};
	if (!loadCelebrations(rig, slurp(std::string(DATA_DIR) + "celebration-clips.txt"), &err)) throw TestFailure{"celebration-clips.txt: " + err};
}

TEST("golden: celebrations match the web game: backflip and handstand on the skeleton, cheer, wave and dance from the imported clips") {
	loadCelebrationsForTests();
	std::ifstream f(std::string(GOLDEN_DIR) + "celebrations.txt"); CHECK(f.good());
	std::string line; int cases = 0, posed = 0, lineNo = 0;
	while (std::getline(f, line)) {
		lineNo++; std::istringstream s(line); std::string tag, id; s >> tag >> id;
		auto d = [&] { std::string t; s >> t; return t == "nan" ? std::nan("") : std::stod(t); };
		auto v = [&] { const double x = d(), y = d(); return Vec3(x, y, d()); };
		auto near = [&](double got, double want, const std::string& what) {
			if (!(std::abs(got - want) <= 1e-9 + 1e-9 * std::abs(want))) throw TestFailure{id + " " + what + " got " + std::to_string(got) + " want " + std::to_string(want) + " at line " + std::to_string(lineNo)};
		};
		const double phase = d(); const Vec3 root = v(), fwd = v();
		BodyPose P; for (const char* n : ORDER) { JointPose j; j.p = v(); const double x = d(), y = d(), z = d(); j.q = Quat(x, y, z, d()); P[n] = j; }
		std::string eq; s >> eq;
		RigSnapshot snap;
		const std::optional<BodyPose> out = celebrationPose(id, P, fwd, phase, root, false, &snap);
		int want; s >> want;
		if (out.has_value() != (want == 1)) throw TestFailure{id + " pose presence at line " + std::to_string(lineNo)};
		if (out) {
			for (const char* n : ORDER) { const JointPose& j = out->at(n); near(j.p.x, d(), n); near(j.p.y, d(), n); near(j.p.z, d(), n); near(j.q.x, d(), n); near(j.q.y, d(), n); near(j.q.z, d(), n); near(j.q.w, d(), n); }
			posed++;
		}
		s >> want;
		if (!snap.local.empty() != (want == 1)) throw TestFailure{id + " skeleton presence at line " + std::to_string(lineNo)};
		if (want == 1) { near(snap.root.x, d(), "root"); near(snap.root.y, d(), "root"); near(snap.root.z, d(), "root");
			for (const Quat& q : snap.local) { near(q.x, d(), "local"); near(q.y, d(), "local"); near(q.z, d(), "local"); near(q.w, d(), "local"); } }
		cases++;
	}
	CHECK(cases == 72 && posed == 60);
}
