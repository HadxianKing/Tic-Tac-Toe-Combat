#include "TTTCCamera.h"

namespace tttc {

double combatAzimuth(const Vec3& p, const Vec3& o, double fallback) {
	double dx = o.x - p.x, dz = o.z - p.z;
	return std::hypot(dx, dz) < .001 ? fallback : js::atan2(-dz, dx);
}

double smoothAzimuth(double c, double g, double dt) {
	double d = js::atan2(js::sin(g - c), js::cos(g - c));
	return c + d * (1 - std::exp(-14 * std::max(0.0, dt)));
}

Vec3 cameraDirection(double a) { return Vec3(js::sin(a), .23, js::cos(a)).normalized(); }

Input2 screenMovement(Input2 in, double a) {
	double c = js::cos(a), s = js::sin(a);
	return {in.x * c + in.z * s, -in.x * s + in.z * c};
}

EyeView fighterEyeView(const FighterEye& head) {
	const Vec3 up(0, 1, 0);
	Vec3 forward = Vec3(1, 0, 0).applyQuaternion(head.rotation).normalized();
	Vec3 horizontal = forward.flat();
	if (horizontal.lengthSq() < 1e-6) horizontal = head.fallback.flat();
	if (horizontal.lengthSq() < 1e-6) horizontal = {1, 0, 0};
	horizontal = horizontal.normalized();
	double pitch = clampd(js::atan2(forward.y, std::hypot(forward.x, forward.z)), -1.12, 1.12);
	Vec3 eye = head.position + forward * .185 + up.applyQuaternion(head.rotation) * .035;
	eye.y = std::max(.10, eye.y);
	// CAM-002: head down on the mat -> look toward the opponent, easing in as the head drops.
	double low = 1 - smoothstep(eye.y, .55, .95); Vec3 toward = head.fallback.flat();
	if (low > 0 && toward.lengthSq() > 1e-6) {
		horizontal = horizontal.lerp(toward.normalized(), low).normalized();
		pitch = lerpd(pitch, clampd(pitch, -.45, .40), low);
	}
	Vec3 direction = horizontal * js::cos(pitch) + up * js::sin(pitch);
	// CAM-004: on the ground look at the opponent's body; never straight down.
	if (head.hasTarget) {
		eye.y += .16; Vec3 to = head.target - eye; double len = to.length();
		if (len > 1e-6) {
			to = to * (1 / len);
			if (len < .75) eye += to * (len - .75);
			direction = direction.lerp(to, .85).normalized();
			if (direction.y < -.85) {
				double h = std::sqrt(1 - .85 * .85); Vec3 flat = direction.flat();
				if (flat.lengthSq() < 1e-6) flat = horizontal.flat();
				flat = flat.normalized() * h; direction = {flat.x, -.85, flat.z};
			}
		}
	}
	// CAM-006: when the view turns away from where the face points, the eye moves round to the side it looks from.
	{ const double ahead = (eye - head.position).dot(direction); if (ahead < .17) eye += direction * (.17 - ahead); }
	// CAM-005: on the ground the eye also stays out of the opponent's hips, belly and head.
	for (int pass = 0; pass < 3 && !head.avoid.empty(); pass++) for (const EyeAvoid& a : head.avoid) {
		Vec3 d = eye - a.p; const double l = d.length(), need = a.r + .06;
		if (l < need) { if (l < 1e-6) d = Vec3(0, 1, 0); else d = d * (1 / l); eye += d * (need - l); }
	}
	eye.y = std::max(.10, eye.y);
	return {eye, direction, eye + direction * 2.0};
}

int sideForView(double pairYaw, double viewYaw) { return js::cos(pairYaw - viewYaw) >= 0 ? 1 : -1; }

int clinchSideForView(double pairYaw, double viewYaw, int previous) {
	double c = js::cos(pairYaw - viewYaw);
	if (previous && std::abs(c) < .25) return previous;
	return c >= 0 ? 1 : -1;
}

double followGoal(double pairYaw, bool cinematic, bool locked, int side, double anchor) {
	double offset = cinematic ? .24 : 0;
	return locked ? pairYaw + (side == -1 ? kPi : 0) + offset : anchor + (.66 * js::sin(2 * (pairYaw - anchor))) + offset;
}

double trackingYaw(double current, double goal, double dt, bool cinematic) {
	double rate = !cinematic ? 14 : 3.2, limit = !cinematic ? 5.0 : 1.8;
	double d = std::max(0.0, dt), step = angleDelta(current, goal) * (1 - std::exp(-rate * d));
	return current + clampd(step, -limit * d, limit * d);
}

Vec3 frameAim(const Vec3& center, const Vec3& direction, double fov, double distance) {
	const Vec3 back = direction.normalized(), right = Vec3(0, 1, 0).cross(back).normalized(), up = back.cross(right).normalized();
	return center + up * ((CAM_BOTTOM - CAM_TOP) / 2 * js::tan(degToRad(fov / 2)) * distance);
}
Frame combatFrame(const std::vector<Vec3>& points, double aspect, double fov, const Vec3& direction, double margin, double vertical) {
	Vec3 center = boxCenter(points);
	Vec3 back = direction.normalized(), right = Vec3(0, 1, 0).cross(back).normalized(), up = back.cross(right);
	double v = js::tan(degToRad(fov / 2)), h = v * std::max(.1, aspect);
	double distance = 1.2;
	for (auto& p : points) {
		Vec3 d = p - center; double depth = d.dot(back) + margin;
		distance = std::max({distance, depth + (std::abs(d.dot(right)) + margin) / (h * .90), depth + (std::abs(d.dot(up)) + margin) / (v * vertical)});
	}
	return {center, distance};
}

Input2 clinchScreenMovement(Input2 in, const Vec3& player, const Vec3& opponent, int side) {
	Input2 v = std::abs(in.x) >= std::abs(in.z) * .85 ? Input2{in.x, 0} : in;
	return screenMovement(v, combatAzimuth(player, opponent) + (side == -1 ? kPi : 0));
}

Input2 combatMovement(Input2 in, const Vec3& player, const Vec3& opponent, bool tied, double viewYaw, int lockedSide) {
	int side = lockedSide ? lockedSide : sideForView(combatAzimuth(player, opponent), viewYaw);
	return tied ? clinchScreenMovement(in, player, opponent, side) : screenMovement(in, viewYaw);
}

Input2 groundScreenMovement(Input2 in, const Vec3& forward, bool top, const std::string& gesture, double viewYaw, int lockedSide) {
	Vec3 axis = forward.flat();
	if (axis.lengthSq() < 1e-8) return screenMovement(in, viewYaw);
	Vec3 facing = axis.normalized() * (top ? 1 : -1); double yaw = combatAzimuth({}, facing);
	int side = lockedSide ? lockedSide : sideForView(yaw, viewYaw);
	Input2 v = top && gesture == "neutral" ? Input2{in.z, in.x} : in;
	return screenMovement(v, yaw + (side == -1 ? kPi : 0));
}

} // namespace tttc
