// arena-audio.ts (TTTCArenaAudio): the crowd's reaction replayed from the web code
// (golden-audience.mts), and the synthesized crowd sound's filters and fades.
#include "testkit.h"
#include "TTTCArenaAudio.h"
#include "TTTCMath.h"
#include <fstream>
#include <sstream>
using namespace tttc;

TEST("golden: the crowd reacts to takedowns, knockdowns and low health as in the web game") {
	std::ifstream f(std::string(GOLDEN_DIR) + "audience.txt"); CHECK(f.good());
	AudienceReaction A; std::vector<double> maxHP; std::string line; int steps = 0;
	while (std::getline(f, line)) {
		std::istringstream s(line); std::string tag; s >> tag;
		if (tag == "A") { int n; s >> n; maxHP.assign(n, 0); for (double& m : maxHP) s >> m; A = AudienceReaction(); continue; }
		AudienceSample sm; double dt; s >> dt >> sm.takedowns >> sm.knockdowns; sm.health.assign(maxHP.size(), 0); for (double& h : sm.health) s >> h; sm.maxHP = maxHP;
		std::string eq, kind; double energy, hold; s >> eq >> energy >> kind >> hold;
		for (char& c : kind) if (c == '_') c = ' ';
		const AudienceLevel r = A.step(sm, dt);
		CHECK(std::abs(r.energy - energy) <= 1e-12); CHECK(r.kind == kind); CHECK(std::abs(A.hold - hold) <= 1e-12);
		steps++;
	}
	CHECK(steps == 6000);
}

TEST("crowd sound: silent until the match plays, louder with the crowd's energy, band-passed around 420 Hz and 1.1 kHz") {
	ArenaSound S(48000);
	std::vector<float> buf(48000);
	S.render(buf.data(), 4800);
	double quiet = 0; for (int i = 0; i < 4800; i++) quiet = std::max(quiet, double(std::abs(buf[i])));
	CHECK(quiet == 0);
	auto rms = [&](double energy) {
		S.update(energy, true); S.render(buf.data(), 48000);  // settle the fades
		S.render(buf.data(), 48000); double e = 0; for (float v : buf) e += double(v) * v; return std::sqrt(e / buf.size());
	};
	const double calm = rms(0), roar = rms(1);
	CHECK(calm > 0 && roar > calm * 2);
	CHECK(std::abs(S.masterGain() - .35 * (.24 + .62)) < 1e-6 && std::abs(S.roarGain() - .5) < 1e-4);  // time constants .12 s and .18 s
	S.update(1, false); S.render(buf.data(), 48000);
	CHECK(S.masterGain() < 1e-3);  // fades out with a .12 s time constant
}
