#pragma once
// Port of simulator/looks.ts (LOOK-001 to LOOK-004): generated opponent looks and
// random lineups. A look id "look:<style>:<seed>" decodes, the same way every
// time, to a style's gear and its own skin tone, hair, beard, eyes and face
// shape. baseStyle maps any fighter id back to its fighting style, so profiles,
// fighter brains and celebrations follow the style. Painting the look on the
// Unreal body is visual work, held for now; this is the data and the lineup.
#include <functional>
#include <optional>
#include <string>
#include <vector>

namespace tttc {

struct Face { double jaw = 0, chin = 0, nose = 0, brow = 0, cheek = 0; };
struct LookAppearance {
	std::string id, label, gear, style, beard;
	unsigned skin = 0, shorts = 0, hair = 0, trim = 0, glove = 0, eye = 0;
	std::optional<unsigned> wraps, shoes;
	Face face;
};
struct ParsedLook { std::string style; unsigned seed; };

const std::vector<std::string>& styleIds();  // STYLE_IDS: the ten styles a random lineup draws from
std::string styleLabel(const std::string& style);
extern const char* const RANDOM_SLOT;         // "random": a slot that gets a new fighter each match

// mulberry32 (looks.ts, ground-ai.ts GroundRandom): same seed, same sequence in any engine.
std::function<double()> mulberry32(double seed);
std::string lookId(const std::string& style, double seed);
std::optional<ParsedLook> parseLook(const std::string& id);
std::string baseStyle(const std::string& id);
std::optional<LookAppearance> lookAppearance(const std::string& id);
std::vector<std::string> shuffledStyles(int n, const std::vector<std::string>& pool, const std::function<double()>& random);
std::string randomLook(const std::string& style, const std::function<double()>& random);
// Slot 0 is the player and never changes; a slot set to "random" gets a new style and look.
std::vector<std::string> resolveLineup(const std::vector<std::string>& skins, const std::vector<std::string>& pool,
	const std::function<double()>& random, const std::string& everyStyle = "");

} // namespace tttc
