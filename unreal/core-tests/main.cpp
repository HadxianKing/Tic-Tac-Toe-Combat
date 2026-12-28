#include "testkit.h"
#include <cstring>
// core_tests [text]: with text, runs only the tests whose name contains it.
int main(int argc, char** argv) {
	int failed = 0, ran = 0;
	for (auto& t : registry()) {
		if (argc > 1 && t.name.find(argv[1]) == std::string::npos) continue;
		ran++;
		try { t.fn(); std::printf("ok   %s\n", t.name.c_str()); }
		catch (const TestFailure& f) { failed++; std::printf("FAIL %s\n     %s\n", t.name.c_str(), f.what.c_str()); }
	}
	std::printf("\n%d tests, %d failed\n", ran, failed);
	return failed ? 1 : 0;
}
