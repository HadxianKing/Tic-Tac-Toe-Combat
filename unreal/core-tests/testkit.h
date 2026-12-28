#pragma once
// Minimal test kit: each TEST mirrors a test in simulator/lab.test.ts (named after it).
#include <cstdio>
#include <functional>
#include <string>
#include <vector>
#include <cmath>
struct TestCase { std::string name; std::function<void()> fn; };
inline std::vector<TestCase>& registry() { static std::vector<TestCase> r; return r; }
struct TestFailure { std::string what; };
struct Reg { Reg(const char* n, std::function<void()> f) { registry().push_back({n, f}); } };
#define TTTC_CAT2(a, b) a##b
#define TTTC_CAT(a, b) TTTC_CAT2(a, b)
#define TEST(name) static void TTTC_CAT(t_, __LINE__)(); static Reg TTTC_CAT(r_, __LINE__)(name, TTTC_CAT(t_, __LINE__)); static void TTTC_CAT(t_, __LINE__)()
#define CHECK(c) do { if (!(c)) throw TestFailure{std::string(__FILE__) + ":" + std::to_string(__LINE__) + " " #c}; } while (0)
#define CHECK_EQ(a, b) do { auto _a = (a); auto _b = (b); if (!(_a == _b)) throw TestFailure{std::string(__FILE__) + ":" + std::to_string(__LINE__) + " " #a " == " #b}; } while (0)
#define CHECK_NEAR(a, b, eps) do { double _a = (a), _b = (b); if (!(std::abs(_a - _b) <= (eps))) throw TestFailure{std::string(__FILE__) + ":" + std::to_string(__LINE__) + " " #a "=" + std::to_string(_a) + " vs " + std::to_string(_b)}; } while (0)
