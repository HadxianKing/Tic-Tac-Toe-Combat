// TTTCLooks: generated opponent looks and random lineups (looks.ts), against
// unreal/tools/golden-looks.mts.
#include "testkit.h"
#include "TTTCLooks.h"
#include <fstream>
#include <sstream>
using namespace tttc;

namespace {
std::string hex(unsigned v) { char b[16]; std::snprintf(b, sizeof b, "%x", v); return b; }
std::string join(const std::vector<std::string>& v) { std::string s; for (size_t i = 0; i < v.size(); i++) s += (i ? "," : "") + v[i]; return s; }
}

TEST("golden: every style's generated look, look ids, base styles and random lineups match the web game (LOOK-001..004)") {
	std::ifstream f(std::string(GOLDEN_DIR) + "looks.txt"); CHECK(f.good());
	const auto r = mulberry32(12345); std::string line; int looks = 0, lines = 0, seedN = 0;
	while (std::getline(f, line)) {
		std::istringstream ss(line); std::string k; ss >> k; lines++;
		if (k == "R") { double want; ss >> want; CHECK_EQ(r(), want); }
		else if (k == "L") {
			std::string id, base, gear, skin, shorts, hair, style, beard, trim, glove, wraps, shoes, eye; unsigned seed; double face[5];
			ss >> id >> seed >> base >> gear >> skin >> shorts >> hair >> style >> beard >> trim >> glove >> wraps >> shoes >> eye;
			for (double& v : face) ss >> v;
			auto p = parseLook(id); CHECK(p.has_value()); CHECK_EQ(p->seed, seed); CHECK_EQ(baseStyle(id), base);
			const LookAppearance l = *lookAppearance(id);
			if (l.gear != gear || hex(l.skin) != skin || hex(l.shorts) != shorts || hex(l.hair) != hair || l.style != style || l.beard != beard || hex(l.trim) != trim ||
				hex(l.glove) != glove || (l.wraps ? hex(*l.wraps) : "-") != wraps || (l.shoes ? hex(*l.shoes) : "-") != shoes || hex(l.eye) != eye ||
				l.face.jaw != face[0] || l.face.chin != face[1] || l.face.nose != face[2] || l.face.brow != face[3] || l.face.cheek != face[4])
				throw TestFailure{"look differs: " + line};
			CHECK_EQ(lookId(p->style, p->seed), id);
			looks++;
		} else if (k == "B") { std::string id, base; int ok; ss >> id >> ok >> base; CHECK_EQ(parseLook(id).has_value(), ok == 1); CHECK_EQ(baseStyle(id), base); }
		else {
			std::string want; ss >> want; const int s = seedN / 3 + 1; seedN++;
			std::string got;
			if (k == "S") got = join(shuffledStyles(23, styleIds(), mulberry32(s)));
			else if (k == "U") got = join(resolveLineup({"hadxian", RANDOM_SLOT, "boxer", RANDOM_SLOT, RANDOM_SLOT}, styleIds(), mulberry32(s * 7)));
			else got = join(resolveLineup({"hadxian", RANDOM_SLOT, RANDOM_SLOT, RANDOM_SLOT}, styleIds(), mulberry32(s * 11), "bjj"));
			if (got != want) throw TestFailure{k + " got " + got + " want " + want};
		}
	}
	CHECK(looks == 80 && lines == 134);
}
