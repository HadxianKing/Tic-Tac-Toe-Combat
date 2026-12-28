#pragma once
// Port of simulator/arena-audio.ts: the crowd's reaction to takedowns, knockdowns and
// low health (AudienceReaction), and the synthesized stadium wash it drives (ArenaAudio:
// a noise bed through two band-pass filters, no recordings). The sound is rendered here
// sample by sample with the Web Audio graph's own filter and gain-smoothing formulas; the
// game layer feeds it to the device (Game/TTTCArenaSound).
#include <cstdint>
#include <string>
#include <vector>

namespace tttc {

struct AudienceSample { int takedowns = 0, knockdowns = 0; std::vector<double> health, maxHP; };
struct AudienceLevel { double energy; std::string kind; };
class AudienceReaction {
public:
	bool hasPrevious = false; AudienceSample previous; double energy = 0; std::string kind = "ambient"; double hold = 0;
	void reset() { hasPrevious = false; energy = 0; hold = 0; kind = "ambient"; }
	AudienceLevel step(const AudienceSample& sample, double dt);
};

class ArenaSound {
public:
	// The four-second noise loop is built from seed (the web game uses Math.random).
	explicit ArenaSound(double sampleRate = 48000, uint32_t seed = 0x9e3779b9);
	double volume = .35;
	// ArenaAudio.update: energy 0..1 from the audience; active false fades the crowd out.
	void update(double energy, bool active);
	// Mono samples, -1..1 (roughly; the web graph is not limited either).
	void render(float* out, int frames);
	double masterGain() const { return master; }
	double roarGain() const { return roar; }
private:
	struct Biquad { double b0 = 0, b1 = 0, b2 = 0, a1 = 0, a2 = 0, x1 = 0, x2 = 0, y1 = 0, y2 = 0; double step(double x); };
	static Biquad bandpass(double sampleRate, double frequency, double q);
	double rate; std::vector<float> noise; size_t at = 0;
	Biquad low, high;
	double master = 0, masterTarget = 0, roar = .14, roarTarget = .14;
	double masterK, roarK;  // per-sample setTargetAtTime factors (time constants .12 s and .18 s)
};

} // namespace tttc
