#pragma once
// Port of simulator/camera.ts: the six camera views' maths and the screen-relative
// joystick (screen movement, clinch side, ground turning). Web coordinates.
#include "TTTCMath.h"
#include <string>
#include <vector>

namespace tttc {

enum class CameraMode { Arcade, Cinematic, Fixed, Orbit, Referee, FirstPerson };
struct Input2 { double x = 0, z = 0; };

double combatAzimuth(const Vec3& player, const Vec3& opponent, double fallback = 0);
double smoothAzimuth(double current, double goal, double dt);
Vec3 cameraDirection(double azimuth);
Input2 screenMovement(Input2 in, double azimuth);
inline double firstPersonFov(double aspect) { return aspect < 1 ? 82 : 74; }

struct EyeAvoid { Vec3 p; double r; };
// avoid: the opponent's hips, belly, chest, head and thighs on the ground (CAM-005).
struct FighterEye { Vec3 position; Quat rotation; Vec3 fallback; bool hasTarget = false; Vec3 target; std::vector<EyeAvoid> avoid; };
struct EyeView { Vec3 eye, direction, focus; };
EyeView fighterEyeView(const FighterEye& head);

int sideForView(double pairYaw, double viewYaw);
int clinchSideForView(double pairYaw, double viewYaw, int previous = 0);
double followGoal(double pairYaw, bool cinematic, bool locked, int side, double anchor);
double trackingYaw(double current, double goal, double dt, bool cinematic);
struct Frame { Vec3 center; double distance; };
Frame combatFrame(const std::vector<Vec3>& points, double aspect, double fov, const Vec3& direction, double margin = .22, double vertical = .90);
// CAM-006: the follow cameras fit the fighters between 90% below the middle of the view and 62% above it,
// so heads clear the timer and camera buttons. Frame with FRAME_VERTICAL, then aim at frameAim().
constexpr double CAM_TOP = .62, CAM_BOTTOM = .90, FRAME_VERTICAL = (CAM_TOP + CAM_BOTTOM) / 2;
Vec3 frameAim(const Vec3& center, const Vec3& direction, double fov, double distance);
Input2 clinchScreenMovement(Input2 in, const Vec3& player, const Vec3& opponent, int side);
Input2 combatMovement(Input2 in, const Vec3& player, const Vec3& opponent, bool tied, double viewYaw, int lockedSide = 0);
Input2 groundScreenMovement(Input2 in, const Vec3& forward, bool top, const std::string& gesture, double viewYaw, int lockedSide = 0);

} // namespace tttc
