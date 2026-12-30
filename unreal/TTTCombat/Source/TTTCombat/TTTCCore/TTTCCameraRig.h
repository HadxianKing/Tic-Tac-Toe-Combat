#pragma once
// Port of fitCamera() in simulator/main.ts: where the game camera sits for each of the
// six views (PF-10..PF-13). Engine-free; the Unreal camera actor copies eye and focus.
#include "TTTCCamera.h"
#include <optional>

namespace tttc {

struct Projection { double fov = 48, aspect = 1, nearPlane = .05, farPlane = 50; };
// three.js PerspectiveCamera.lookAt + Vector3.project, for framing checks.
Vec3 projectPoint(const Vec3& p, const Vec3& eye, const Vec3& focus, const Projection& pr);

struct CameraInputs {
	Vec3 player, opponent;             // lab.position(0/1), or the fixed-view focus pair
	std::vector<Vec3> bodyPoints;      // lab.bodyPoints() or the focus points
	bool crowd = false; int fighterCount = 2;
	std::optional<int> fixedTarget;    // lab.cameraFocus().target in the Fixed view
	// Referee view (lab.refereeCamera()):
	bool hasRefereeView = false; Vec3 refereePosition, refereeFocus; bool isGround = false; double arenaRadius = 3.5;
	// Fighter POV (lab.fighterEye()):
	bool hasEye = false; FighterEye eye;
};

struct CameraPose { Vec3 eye, focus; double fov = 48, nearPlane = .05; };

class CameraRig {
public:
	CameraMode mode = CameraMode::Arcade;
	std::optional<Vec3> camCenter;  // CAM-005: the aim point, which ignores the fighters' breathing sway
	double azimuth = 0, anchor = 0, followDistance = 0; bool lockSides = true; int lockedSide = 1;
	std::optional<int> fixedTarget; bool hadFixedTarget = false;
	double aspect = 1;
	// Returns nothing in Orbit (the player drives the camera by hand).
	std::optional<CameraPose> fit(double dt, bool snap, const CameraInputs& in);
};

} // namespace tttc
