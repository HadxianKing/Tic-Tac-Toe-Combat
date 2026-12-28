#pragma once
// Port of simulator/combinations.ts (gesture combos, PF-50) and grips.ts (clinch grips, PF-26).
#include "TTTCMath.h"
#include <string>
#include <vector>
#include <array>

namespace tttc {

// --- Combos -----------------------------------------------------------------
// Sectors: R, DR, D, DL, L, UL, U, UR (screen directions of the stick).
extern const char* const SECTORS[8];
constexpr int SEQUENCE_WINDOW_MS = 3000, FINAL_CHORD_MS = 250;
struct Combo { std::string id, name; std::vector<std::string> directions; std::string button; std::vector<std::string> steps; bool relative = false; };
const Combo& defaultSequence();
std::string mirrorSector(const std::string& d);
std::string sector(double x, double z);  // empty inside the dead zone
bool validDirections(const std::vector<std::string>& d);
bool validCombo(const Combo& c);
const char* comboStepLabel(const std::string& s);  // empty for unknown steps
std::string comboName(const std::vector<std::string>& steps);
struct ComboContext { bool ground, top, tied, close; double gap; };
// "approach", "enter", "close", "shot", "rise", "hold", "strike" or "skip"
std::string planComboStep(const std::string& s, const ComboContext& c);
bool sequenceStrikeAllowed(const std::string& s, const std::string& mode, bool ground, bool canGroundStrike);
bool sameTrigger(const Combo& a, const Combo& b);
bool overlappingTrigger(const Combo& a, const Combo& b);

class GestureHistory {
public:
	explicit GestureHistory(double maxAgeMs = SEQUENCE_WINDOW_MS) : maxAge(maxAgeMs) {}
	void clear() { edges.clear(); last.clear(); }
	void update(double x, double z, double nowMs);
	std::vector<std::string> sequence() const;
	struct Capture { std::vector<std::string> directions; bool chord, withinRuntime; };
	Capture capture(double nowMs, int facing = 1, bool relative = false) const;
	// The longest enabled combo whose directions end the history and whose button was just pressed.
	const Combo* match(const std::string& action, double nowMs, const std::vector<Combo>& combos, int facing = 1) const;
private:
	struct Edge { std::string dir; double time; };
	std::vector<Edge> edges; std::string last; double maxAge;
};

// --- Grips ------------------------------------------------------------------
extern const char* const GRIPS[6];  // classic, double-wrist, lead-collar-biceps, double-collar, crossface, double-underhooks
struct GripTraits { int occupiedHands; bool maintainedHandStrikes; double exitSeconds; };
const GripTraits& gripTraits(const std::string& grip);
std::string gripForButton(const std::string& button);  // gripButtons
std::string styleGrip(const std::string& skin);
double retreatWindow(const std::string& grip, int owner, int defender);
bool maintainedGripStrikeAllowed(const std::string& grip, bool owner, const std::string& strike);
double holderExitWindow(const std::string& grip, bool owner);

struct Landmarks { Vec3 head, neck, chest, abdomen, leftWrist, rightWrist, leftBiceps, rightBiceps; };
std::array<Vec3, 2> gripTargets(const std::string& grip, bool owner, const Landmarks& other, const Vec3& dir, int lead = 0);
std::array<Vec3, 2> rangedGripTargets(const std::string& grip, bool owner, const Landmarks& other, const Vec3& elbow, const Vec3& fore, const Vec3& dir, double gap, int lead = 0);

class GripBook {
public:
	explicit GripBook(int n) : choices(n, {"classic", std::numeric_limits<double>::infinity()}) {}
	struct Choice { std::string grip; double order; };
	std::vector<Choice> choices;
	bool choose(int i, const std::string& grip);
	void reset(int i) { choices[i] = {"classic", std::numeric_limits<double>::infinity()}; }
	double retreat(int defender, int attacker) const;
	struct Resolution { int owner; std::string grip, kind; };
	Resolution resolution(int a, int b) const;
private:
	int next = 0;
};

} // namespace tttc
