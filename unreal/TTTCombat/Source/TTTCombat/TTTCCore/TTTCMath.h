#pragma once
// Engine-free math for the ported game rules. Coordinates are the web game's:
// metres, +Y up, three.js conventions (right-handed). The Unreal layer converts
// at the boundary (see Game/TTTCConvert.h). Numbers are doubles, like JavaScript,
// so results match the web build to rounding.
#include <cmath>
#include "TTTCJsMath.h"
#include <algorithm>
#include <vector>
#include <limits>
#include <initializer_list>

namespace tttc {

constexpr double kPi = 3.14159265358979323846;
inline double clampd(double v, double lo, double hi) { return std::max(lo, std::min(hi, v)); }
inline double lerpd(double a, double b, double t) { return a + (b - a) * t; }
// three.js MathUtils.lerp
inline double threeLerp(double x, double y, double t) { return (1 - t) * x + t * y; }
// three.js MathUtils.smoothstep
inline double smoothstep(double x, double mn, double mx) {
	if (x <= mn) return 0;
	if (x >= mx) return 1;
	x = (x - mn) / (mx - mn);
	return x * x * (3 - 2 * x);
}
// JavaScript Math.hypot (V8): scale by the largest, compensated sum.
inline double jsHypot(std::initializer_list<double> vs) {
	double mx = 0; for (double v : vs) { double a = std::abs(v); if (std::isnan(a)) return a; mx = std::max(mx, a); }
	if (mx == 0) return 0;
	double sum = 0, comp = 0;
	for (double v : vs) { double k = std::abs(v) / mx, summand = k * k - comp, pre = sum + summand; comp = (pre - sum) - summand; sum = pre; }
	return std::sqrt(sum) * mx;
}
inline double jsSign(double v) { return v > 0 ? 1 : v < 0 ? -1 : v; }
inline double degToRad(double d) { return d * kPi / 180.0; }
inline double angleDelta(double from, double to) { return js::atan2(js::sin(to - from), js::cos(to - from)); }

struct Quat;

struct Vec3 {
	double x = 0, y = 0, z = 0;
	Vec3() = default;
	Vec3(double X, double Y, double Z) : x(X), y(Y), z(Z) {}
	Vec3 operator+(const Vec3& o) const { return {x + o.x, y + o.y, z + o.z}; }
	Vec3 operator-(const Vec3& o) const { return {x - o.x, y - o.y, z - o.z}; }
	Vec3 operator*(double s) const { return {x * s, y * s, z * s}; }
	Vec3 operator-() const { return {-x, -y, -z}; }
	Vec3& operator+=(const Vec3& o) { x += o.x; y += o.y; z += o.z; return *this; }
	Vec3& operator-=(const Vec3& o) { x -= o.x; y -= o.y; z -= o.z; return *this; }
	double dot(const Vec3& o) const { return x * o.x + y * o.y + z * o.z; }
	Vec3 cross(const Vec3& o) const { return {y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x}; }
	double lengthSq() const { return x * x + y * y + z * z; }
	double length() const { return std::sqrt(lengthSq()); }
	// three.js: divide by length, or by 1 when the length is 0.
	// three.js normalize: divideScalar(length || 1), which multiplies by the reciprocal.
	Vec3 normalized() const { double l = length(); if (l == 0) l = 1; l = 1 / l; return {x * l, y * l, z * l}; }
	Vec3 withLength(double len) const { return normalized() * len; }
	Vec3 flat() const { return {x, 0, z}; }  // setY(0)
	double distanceTo(const Vec3& o) const { return (*this - o).length(); }
	double distanceToSquared(const Vec3& o) const { return (*this - o).lengthSq(); }
	double angleTo(const Vec3& o) const {
		double d = std::sqrt(lengthSq() * o.lengthSq()); if (d == 0) return kPi / 2;
		return js::acos(clampd(dot(o) / d, -1, 1));
	}
	Vec3 lerp(const Vec3& o, double t) const { return {x + (o.x - x) * t, y + (o.y - y) * t, z + (o.z - z) * t}; }
	Vec3 applyQuaternion(const Quat& q) const;
};

struct Quat {
	double x = 0, y = 0, z = 0, w = 1;
	Quat() = default;
	Quat(double X, double Y, double Z, double W) : x(X), y(Y), z(Z), w(W) {}
	static Quat fromAxisAngle(const Vec3& axis, double angle) {
		double h = angle / 2, s = js::sin(h); return {axis.x * s, axis.y * s, axis.z * s, js::cos(h)};
	}
	// three.js multiply: this * b
	Quat operator*(const Quat& b) const {
		return {x * b.w + w * b.x + y * b.z - z * b.y, y * b.w + w * b.y + z * b.x - x * b.z,
			z * b.w + w * b.z + x * b.y - y * b.x, w * b.w - x * b.x - y * b.y - z * b.z};
	}
	Quat conjugate() const { return {-x, -y, -z, w}; }
	double length() const { return std::sqrt(x * x + y * y + z * z + w * w); }
	// three.js normalize: multiply by the reciprocal of the length.
	Quat normalized() const { double l = length(); if (l == 0) return {0, 0, 0, 1}; l = 1 / l; return {x * l, y * l, z * l, w * l}; }
	Quat negated() const { return {-x, -y, -z, -w}; }
	double dot(const Quat& o) const { return x * o.x + y * o.y + z * o.z + w * o.w; }
	double lengthSq() const { return x * x + y * y + z * z + w * w; }
	// three.js angleTo
	double angleTo(const Quat& o) const { return 2 * js::acos(std::abs(clampd(dot(o), -1, 1))); }
	// three.js setFromUnitVectors
	static Quat fromUnitVectors(const Vec3& from, const Vec3& to);
	Quat slerp(const Quat& b, double t) const;
};

inline Vec3 Vec3::applyQuaternion(const Quat& q) const {
	double tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x);
	return {x + q.w * tx + q.y * tz - q.z * ty, y + q.w * ty + q.z * tx - q.x * tz, z + q.w * tz + q.x * ty - q.y * tx};
}

inline Quat Quat::fromUnitVectors(const Vec3& f, const Vec3& t) {
	double r = f.dot(t) + 1; Quat q;
	if (r < 1e-8) { r = 0; if (std::abs(f.x) > std::abs(f.z)) q = {-f.y, f.x, 0, r}; else q = {0, -f.z, f.y, r}; }
	else { q = {f.y * t.z - f.z * t.y, f.z * t.x - f.x * t.z, f.x * t.y - f.y * t.x, r}; }
	return q.normalized();
}

// three.js r186 Quaternion.slerp: shortest arc, and lerp-then-normalize for small angles.
inline Quat Quat::slerp(const Quat& qb, double t) const {
	double bx = qb.x, by = qb.y, bz = qb.z, bw = qb.w;
	double d = x * qb.x + y * qb.y + z * qb.z + w * qb.w;
	if (d < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; d = -d; }
	double s = 1 - t;
	if (d < 0.9995) {
		double theta = js::acos(d), sn = js::sin(theta);
		s = js::sin(s * theta) / sn; t = js::sin(t * theta) / sn;
		return {x * s + bx * t, y * s + by * t, z * s + bz * t, w * s + bw * t};
	}
	return Quat{x * s + bx * t, y * s + by * t, z * s + bz * t, w * s + bw * t}.normalized();
}

// Centre of the axis-aligned box around points (three.js Box3.setFromPoints().getCenter()).
inline Vec3 boxCenter(const std::vector<Vec3>& pts) {
	if (pts.empty()) return {};
	Vec3 mn = pts[0], mx = pts[0];
	for (auto& p : pts) { mn = {std::min(mn.x, p.x), std::min(mn.y, p.y), std::min(mn.z, p.z)}; mx = {std::max(mx.x, p.x), std::max(mx.y, p.y), std::max(mx.z, p.z)}; }
	return (mn + mx) * 0.5;
}

} // namespace tttc
