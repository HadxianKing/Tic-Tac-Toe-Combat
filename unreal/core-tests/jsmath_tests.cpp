// TTTCJsMath: the browser's own trigonometry, bit for bit (golden values from Node,
// unreal/tools/golden-jsmath.mts).
#include "testkit.h"
#include "TTTCMath.h"
#include <cstdlib>
#include <fstream>
#include <sstream>
using namespace tttc;

namespace { double bits(const std::string& h) { const uint64_t u = std::strtoull(h.c_str(), nullptr, 16); double d; std::memcpy(&d, &u, 8); return d; } }

TEST("golden: sin, cos, tan, atan, atan2, asin and acos round every bit the way the browser does") {
	std::ifstream f(std::string(GOLDEN_DIR) + "jsmath.txt"); CHECK(f.good());
	std::string line; int count = 0;
	while (std::getline(f, line)) {
		std::istringstream ss(line); std::string k, a, b, c; ss >> k >> a >> b; double got, want;
		if (k == "atan2") { ss >> c; got = js::atan2(bits(a), bits(b)); want = bits(c); }
		else {
			const double x = bits(a); want = bits(b);
			got = k == "sin" ? js::sin(x) : k == "cos" ? js::cos(x) : k == "tan" ? js::tan(x) : k == "atan" ? js::atan(x) : k == "asin" ? js::asin(x) : js::acos(x);
		}
		const bool same = std::memcmp(&got, &want, 8) == 0 || (std::isnan(got) && std::isnan(want));
		if (!same) throw TestFailure{k + " differs for " + a + ": " + line};
		count++;
	}
	CHECK(count > 21000);
}
