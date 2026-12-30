#include "TTTCCameraRig.h"

namespace tttc {

Vec3 projectPoint(const Vec3& p, const Vec3& eye, const Vec3& focus, const Projection& pr) {
	// View basis as three.js Object3D.lookAt for a camera (looks down -Z, up +Y).
	Vec3 z = eye - focus; if (z.lengthSq() == 0) z = {0, 0, 1}; z = z.normalized();
	Vec3 up(0, 1, 0), x = up.cross(z);
	if (x.lengthSq() == 0) { z = Vec3(z.x + (std::abs(up.z) == 1 ? .0001 : 0), z.y, z.z + (std::abs(up.z) == 1 ? 0 : .0001)).normalized(); x = up.cross(z); }
	x = x.normalized(); Vec3 y = z.cross(x);
	Vec3 d = p - eye; double xc = d.dot(x), yc = d.dot(y), zc = d.dot(z);
	double top = pr.nearPlane * js::tan(degToRad(.5 * pr.fov)), height = 2 * top, width = pr.aspect * height;
	double f = 2 * pr.nearPlane / height, fx = 2 * pr.nearPlane / width;
	double a = -(pr.farPlane + pr.nearPlane) / (pr.farPlane - pr.nearPlane), b = -2 * pr.farPlane * pr.nearPlane / (pr.farPlane - pr.nearPlane);
	double w = -zc;
	return {fx * xc / w, f * yc / w, (a * zc + b) / w};
}

std::optional<CameraPose> CameraRig::fit(double dt, bool snap, const CameraInputs& in) {
	if (mode == CameraMode::Orbit) return std::nullopt;
	CameraPose out;
	out.fov = mode == CameraMode::FirstPerson ? firstPersonFov(aspect) : 48;
	out.nearPlane = mode == CameraMode::FirstPerson ? .035 : .05;
	if (mode == CameraMode::FirstPerson && in.hasEye) {
		EyeView v = fighterEyeView(in.eye); out.eye = v.eye; out.focus = v.focus; return out;
	}
	if (mode == CameraMode::Referee && in.hasRefereeView) {
		Vec3 focus = in.refereeFocus; focus.y = in.isGround ? .62 : 1.0;
		Vec3 eye = in.refereePosition; eye.y = 1.72;
		Vec3 d = (eye - focus).flat();
		if (d.length() < 1.15) { if (d.length() < .01) d = {0, 0, 1}; eye = focus + d.normalized() * 1.15; eye.y = 1.72; }
		Vec3 dir = (eye - focus).flat(); std::vector<Vec3> pts;
		for (auto& p : in.bodyPoints) if (p.distanceTo(focus) < 2.6) pts.push_back(p);
		double dist = std::max(1.15, dir.length()); if (dir.lengthSq() < 1e-6) dir = {0, 0, 1}; dir = dir.normalized();
		// CAM-003: stay inside the cage, so the cage wires never cross the view.
		double ar = in.arenaRadius - .35, fx = focus.x, fz = focus.z, fd = fx * dir.x + fz * dir.z;
		double inside = -fd + std::sqrt(std::max(0.0, fd * fd - (fx * fx + fz * fz) + ar * ar)), cap = std::max(1.15, std::min(3.4, inside));
		Projection pr{out.fov, aspect, out.nearPlane, 50}; Vec3 cam;
		for (int k = 0; k < 28; k++) {
			cam = focus + dir * dist; cam.y = 1.72; bool all = true;
			for (auto& p : pts) { Vec3 v = projectPoint(p, cam, focus, pr); if (!(std::abs(v.x) < .9 && std::abs(v.y) < .86 && v.z < 1)) { all = false; break; } }
			if (all || dist >= cap) break;
			dist = std::min(cap, dist + .15);
		}
		out.eye = cam; out.focus = focus; return out;
	}
	bool fixed = mode == CameraMode::Fixed;
	const Vec3& a = in.player; const Vec3& b = in.opponent;
	double gap = std::hypot(a.x - b.x, a.z - b.z), pair = combatAzimuth(a, b, azimuth);
	if (fixed && (snap || !hadFixedTarget || fixedTarget != in.fixedTarget)) { lockedSide = sideForView(pair, azimuth); fixedTarget = in.fixedTarget; hadFixedTarget = true; }
	bool wide = in.crowd && in.fighterCount > 2 && !fixed, cinematic = mode == CameraMode::Cinematic;
	double target = wide ? 0 : followGoal(pair, cinematic, fixed || lockSides, lockedSide, anchor);
	azimuth = snap ? target : trackingYaw(azimuth, target, dt, fixed || cinematic);
	double elevation = wide ? .95 : (cinematic ? .36 : .23) + .55 * smoothstep(gap, 2.4, 6.5);
	Vec3 direction = Vec3(js::sin(azimuth), elevation, js::cos(azimuth)).normalized();
	double padding = .17 + .13 * smoothstep(gap, .8, 2.6);
	// CAM-006: heads clear the top band.
	Frame f = combatFrame(in.bodyPoints, aspect, out.fov, direction, padding, wide ? .90 : FRAME_VERTICAL);
	double required = f.distance * (cinematic ? 1.06 : 1);
	// CAM-005: the aim point ignores moves under 8 cm and eases toward bigger ones; zoom widens at once for a real gap
	// but ignores a sway of a few percent, and eases back in slowly.
	if (snap || !camCenter) camCenter = f.center;
	else { const Vec3 d = f.center - *camCenter; const double len = d.length(), dead = .08; if (len > dead) *camCenter += d.withLength(len - dead) * (1 - std::exp(-5 * dt)); }
	followDistance = snap || followDistance < required * .96 ? required : std::abs(required - followDistance) < required * .04 ? followDistance
		: required + (followDistance - required) * std::exp(-(cinematic ? 1.5 : 3) * dt);
	const Vec3 aim = wide ? *camCenter : frameAim(*camCenter, direction, out.fov, followDistance);
	out.focus = aim; out.eye = aim + direction * followDistance; return out;
}

} // namespace tttc
