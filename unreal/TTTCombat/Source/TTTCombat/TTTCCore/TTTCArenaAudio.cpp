#include "TTTCArenaAudio.h"
#include "TTTCMath.h"

namespace tttc {

AudienceLevel AudienceReaction::step(const AudienceSample& sample, double dt) {
	const bool had = hasPrevious; const AudienceSample old = previous;
	previous = sample; hasPrevious = true;
	auto maxAt = [](const AudienceSample& s, size_t i) { return i < s.maxHP.size() ? s.maxHP[i] : 100.0; };
	double level = 0; std::string k = "ambient";
	bool low = false;
	for (size_t i = 0; i < sample.health.size(); i++) if (sample.health[i] > 0 && sample.health[i] / std::max(1.0, maxAt(sample, i)) <= .20) low = true;
	if (had) {
		if (sample.knockdowns > old.knockdowns) { level = 1; k = "knockdown"; }
		else if (sample.takedowns > old.takedowns) { level = .67; k = "takedown"; }
		else {
			for (size_t i = 0; i < sample.health.size(); i++) {
				const double h = sample.health[i], oh = i < old.health.size() ? old.health[i] : 0;
				if (h > 0 && h / maxAt(sample, i) <= .20 && oh / maxAt(old, i) > .20) { level = .42; k = "low health"; break; }
			}
		}
	}
	if (level > 0) { energy = std::max(energy, level); hold = k == "knockdown" ? 2.8 : 1.4; kind = k; }
	else {
		hold = std::max(0.0, hold - dt);
		if (!hold) { energy = std::max(low ? .22 : 0, energy - dt * .34); kind = low ? "low health" : "ambient"; }
	}
	return {energy, kind};
}

double ArenaSound::Biquad::step(double x) {
	const double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
	x2 = x1; x1 = x; y2 = y1; y1 = y; return y;
}
// Web Audio BiquadFilterNode "bandpass" (constant 0 dB peak gain; Q is linear).
ArenaSound::Biquad ArenaSound::bandpass(double sampleRate, double frequency, double q) {
	const double w0 = 2 * kPi * frequency / sampleRate, alpha = js::sin(w0) / (2 * q), a0 = 1 + alpha;
	Biquad b; b.b0 = alpha / a0; b.b1 = 0; b.b2 = -alpha / a0; b.a1 = -2 * js::cos(w0) / a0; b.a2 = (1 - alpha) / a0;
	return b;
}

ArenaSound::ArenaSound(double sampleRate, uint32_t seed) : rate(sampleRate) {
	noise.resize(static_cast<size_t>(sampleRate * 4));
	uint32_t s = seed ? seed : 1; double x = 0;
	for (float& d : noise) {
		s ^= s << 13; s ^= s >> 17; s ^= s << 5;
		const double r = s / 4294967296.0;
		x = (x + .035 * (r * 2 - 1)) / 1.035; d = static_cast<float>(x * 4);
	}
	low = bandpass(rate, 420, .55); high = bandpass(rate, 1100, .85);
	masterK = 1 - std::exp(-1 / (.12 * rate)); roarK = 1 - std::exp(-1 / (.18 * rate));
}

void ArenaSound::update(double energy, bool active) {
	masterTarget = active ? volume * (.24 + .62 * energy) : 0;
	roarTarget = .12 + .38 * energy;
}

void ArenaSound::render(float* out, int frames) {
	for (int i = 0; i < frames; i++) {
		const double n = noise[at]; at = (at + 1) % noise.size();
		master += (masterTarget - master) * masterK; roar += (roarTarget - roar) * roarK;
		out[i] = static_cast<float>(master * (low.step(n) * .22 + high.step(n) * roar));
	}
}

} // namespace tttc
