#include "TTTCLooks.h"
#include <cmath>
#include <cstdint>
#include <map>

namespace tttc {

const char* const RANDOM_SLOT = "random";

namespace {
uint32_t toUint32(double x) {  // ECMAScript ToUint32
	if (!std::isfinite(x)) return 0;
	double t = std::trunc(x); t = std::fmod(t, 4294967296.0); if (t < 0) t += 4294967296.0;
	return static_cast<uint32_t>(t);
}
double jsRound(double x) { const double r = std::floor(x); return x - r >= .5 ? r + 1 : r; }
using Table = std::vector<unsigned>;
const std::map<std::string, std::vector<std::string>>& styleGear() {
	static const std::map<std::string, std::vector<std::string>> m = {{"classic", {"mma", "spats"}}, {"boxer", {"boxing"}}, {"muay-thai", {"thai"}},
		{"kickboxer", {"kick-pants"}}, {"bjj", {"rashguard"}}, {"wrestler", {"singlet"}}, {"topknot", {"thai", "mma"}}, {"undercut", {"boxing"}},
		{"chinstrap", {"rashguard", "singlet"}}, {"mustache", {"mma", "spats"}}};
	return m;
}
const std::map<std::string, Table>& shorts() {
	static const std::map<std::string, Table> m = {
		{"mma", {0x22262d, 0x3a4a69, 0x7b2b2b, 0x2f5a3c, 0x5a5f66, 0x3d2f5e, 0x8a5a22}},
		{"spats", {0x22262d, 0x3a4a69, 0x7b2b2b, 0x2f5a3c, 0x3d2f5e}},
		{"boxing", {0xb22d2d, 0x1b2a6b, 0xc9ab55, 0xe7e3da, 0x1b1b1f, 0x5e2a7e, 0x1f6b4a}},
		{"thai", {0xc23a1e, 0x1f5fbf, 0xe0b318, 0x2c9a5a, 0xc94a7e, 0x141416, 0x1aa3a8}},
		{"kick-pants", {0x161a20, 0xb02525, 0x1d3c8c, 0xe5e2db, 0x2d2d2d}},
		{"singlet", {0x8a1f2b, 0x1f3f8a, 0x2a6b3a, 0x222429, 0xc7a12a, 0x5a2a7a}},
		{"rashguard", {0x1a1c22, 0x24476e, 0x3b2a5e, 0x6b1f24, 0x2e5a4a, 0x4a4f57}}};
	return m;
}
const Table TRIMS = {0xe9e5dc, 0xd9b23a, 0x15181d, 0xb3262a, 0x2f6fd0};
const Table STRIKER_GLOVES = {0xb3262a, 0x1d1f24, 0xe8e4dc, 0x24459c, 0xc9a227, 0x2a7a4a};
const Table MMA_GLOVES = {0x1b1e23, 0x2b2f36, 0x6e1f1f, 0x1f3a6b, 0x3a3f46};
const Table WRAPS = {0xece7dc, 0xece7dc, 0xb3262a, 0x202329};
const Table SHOES = {0x1c1f26, 0x2d4f9a, 0xb52b2b, 0xe6e3dc, 0xc7a12a};
const Table SKIN_TONES = {0xf1c9a5, 0xe6b48f, 0xd6a383, 0xc99573, 0xb88361, 0xa06a48, 0x8d5a3b, 0x7a4a30, 0x5e3a26, 0x4a2d1e};
const Table HAIR_COLOURS = {0x15110f, 0x15110f, 0x221a15, 0x221a15, 0x3a2a1f, 0x5a3d26, 0x8b4828, 0xa8834e, 0xd2b67a, 0x7d7770};
const std::vector<std::string> HAIR_STYLES = {"SHAVED", "BUZZ", "SLICK_FADE", "SLICK_UNDERCUT", "CREW", "MOHAWK", "HIGH_TOP", "BLEACHED_BLONDE"};
const std::vector<std::string> BEARDS = {"CLEAN_SHAVEN", "CLEAN_SHAVEN", "STUBBLE", "STUBBLE", "MUSTACHE_STUBBLE", "LEAN_GOATEE", "TRIMMED_GOATEE",
	"DAGESTANI_CHINSTRAP", "RUGGED_TRIMMED", "FULL_GINGER_BEARD"};
const Table EYES = {0x2a1a10, 0x2a1a10, 0x3b2614, 0x4f3a1c, 0x3c5a3a, 0x3a5a7a, 0x1c1410};
template <class V> const V& pick(const std::function<double()>& r, const std::vector<V>& list) {
	const double i = std::floor(r() * static_cast<double>(list.size()));
	return list[static_cast<size_t>(std::fmod(i, static_cast<double>(list.size())))];
}
double signedUnit(const std::function<double()>& r) { return jsRound((r() * 2 - 1) * 100) / 100; }
std::string toBase36(uint32_t v) {
	if (!v) return "0";
	std::string s;
	while (v) { const unsigned d = v % 36; s.insert(s.begin(), static_cast<char>(d < 10 ? '0' + d : 'a' + d - 10)); v /= 36; }
	return s;
}
bool isStyle(const std::string& s) { for (const auto& id : styleIds()) if (id == s) return true; return false; }
}

const std::vector<std::string>& styleIds() {
	static const std::vector<std::string> v = {"classic", "boxer", "muay-thai", "kickboxer", "bjj", "wrestler", "topknot", "undercut", "chinstrap", "mustache"};
	return v;
}
std::string styleLabel(const std::string& style) {
	static const std::map<std::string, std::string> m = {{"classic", "MMA all-rounder"}, {"boxer", "Boxer"}, {"muay-thai", "Muay Thai"}, {"kickboxer", "Kickboxer"},
		{"bjj", "BJJ / no-gi"}, {"wrestler", "Wrestler"}, {"topknot", "Counter striker"}, {"undercut", "Pressure boxer"}, {"chinstrap", "Control grappler"}, {"mustache", "Mixed fighter"}};
	auto it = m.find(style); return it == m.end() ? "" : it->second;
}

std::function<double()> mulberry32(double seed) {
	return [a = toUint32(seed)]() mutable {
		a = a + 0x6D2B79F5u; uint32_t t = a;
		t = (t ^ (t >> 15)) * (t | 1u);
		t ^= t + (t ^ (t >> 7)) * (t | 61u);
		return static_cast<double>(t ^ (t >> 14)) / 4294967296.0;
	};
}
std::string lookId(const std::string& style, double seed) { return "look:" + style + ":" + toBase36(toUint32(seed)); }
std::optional<ParsedLook> parseLook(const std::string& id) {
	// /^look:([a-z-]+):([0-9a-z]{1,7})$/
	if (id.rfind("look:", 0) != 0) return std::nullopt;
	const size_t c = id.find(':', 5); if (c == std::string::npos || c == 5) return std::nullopt;
	const std::string style = id.substr(5, c - 5), seed = id.substr(c + 1);
	for (char ch : style) if (!((ch >= 'a' && ch <= 'z') || ch == '-')) return std::nullopt;
	if (seed.empty() || seed.size() > 7) return std::nullopt;
	double v = 0; for (char ch : seed) { if (ch >= '0' && ch <= '9') v = v * 36 + (ch - '0'); else if (ch >= 'a' && ch <= 'z') v = v * 36 + (ch - 'a' + 10); else return std::nullopt; }
	if (!isStyle(style)) return std::nullopt;
	return ParsedLook{style, static_cast<unsigned>(toUint32(v))};
}
std::string baseStyle(const std::string& id) { auto p = parseLook(id); return p ? p->style : id; }

std::optional<LookAppearance> lookAppearance(const std::string& id) {
	static std::map<std::string, LookAppearance> cache;
	auto hit = cache.find(id); if (hit != cache.end()) return hit->second;
	auto p = parseLook(id); if (!p) return std::nullopt;
	const auto r = mulberry32(static_cast<double>(p->seed) * 2654435761.0 + static_cast<double>(p->style.size()) * 97);
	const std::string gear = pick(r, styleGear().at(p->style));
	const bool striker = gear == "boxing" || gear == "thai" || gear == "kick-pants";
	std::string sigStyle, sigBeard;
	if (p->style == "topknot") sigStyle = "SAMURAI_TOPKNOT"; else if (p->style == "undercut") sigStyle = "SLICK_UNDERCUT";
	else if (p->style == "chinstrap") sigBeard = "DAGESTANI_CHINSTRAP"; else if (p->style == "mustache") sigBeard = "MUSTACHE_STUBBLE";
	LookAppearance look; look.id = id; look.label = styleLabel(p->style); look.gear = gear;
	look.skin = pick(r, SKIN_TONES); look.shorts = pick(r, shorts().at(gear)); look.hair = pick(r, HAIR_COLOURS);
	look.style = !sigStyle.empty() ? sigStyle : pick(r, HAIR_STYLES);
	look.beard = !sigBeard.empty() ? sigBeard : pick(r, BEARDS);
	look.trim = pick(r, TRIMS); look.glove = pick(r, striker ? STRIKER_GLOVES : MMA_GLOVES);
	if (striker) look.wraps = pick(r, WRAPS);
	if (gear == "singlet") look.shoes = pick(r, SHOES);
	look.eye = pick(r, EYES);
	look.face.jaw = signedUnit(r); look.face.chin = signedUnit(r); look.face.nose = signedUnit(r); look.face.brow = signedUnit(r); look.face.cheek = signedUnit(r);
	if (look.trim == look.shorts) look.trim = 0xe9e5dc;
	cache[id] = look; return look;
}

std::vector<std::string> shuffledStyles(int n, const std::vector<std::string>& pool, const std::function<double()>& random) {
	std::vector<std::string> styles; for (const auto& s : pool) if (isStyle(s)) styles.push_back(s);
	if (styles.empty()) styles.push_back("classic");
	std::vector<std::string> out;
	while (static_cast<int>(out.size()) < n) {
		std::vector<std::string> bag = styles;
		for (int k = static_cast<int>(bag.size()) - 1; k > 0; k--) { const int j = static_cast<int>(std::floor(random() * (k + 1))); std::swap(bag[k], bag[j]); }
		for (const auto& s : bag) { if (static_cast<int>(out.size()) >= n) break; out.push_back(s); }
	}
	return out;
}
std::string randomLook(const std::string& style, const std::function<double()>& random) { return lookId(style, std::floor(random() * 0x7fffffff)); }
std::vector<std::string> resolveLineup(const std::vector<std::string>& skins, const std::vector<std::string>& pool, const std::function<double()>& random, const std::string& everyStyle) {
	int open = 0; for (size_t i = 1; i < skins.size(); i++) if (skins[i] == RANDOM_SLOT) open++;
	const std::vector<std::string> styles = !everyStyle.empty() ? std::vector<std::string>(static_cast<size_t>(open), everyStyle) : shuffledStyles(open, pool, random);
	std::vector<std::string> out; size_t k = 0;
	for (size_t i = 0; i < skins.size(); i++) out.push_back(i > 0 && skins[i] == RANDOM_SLOT ? randomLook(styles[k++], random) : skins[i] == RANDOM_SLOT ? "classic" : skins[i]);
	return out;
}

} // namespace tttc
