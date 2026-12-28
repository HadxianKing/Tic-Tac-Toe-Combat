#include "testkit.h"
int main() {
	int failed = 0;
	for (auto& t : registry()) {
		try { t.fn(); std::printf("ok   %s\n", t.name.c_str()); }
		catch (const TestFailure& f) { failed++; std::printf("FAIL %s\n     %s\n", t.name.c_str(), f.what.c_str()); }
	}
	std::printf("\n%zu tests, %d failed\n", registry().size(), failed);
	return failed ? 1 : 0;
}
