#include "TTTCSkeleton.h"
#include <sstream>

namespace tttc {

namespace {
bool readVec(std::istringstream& s, Vec3& v) { return bool(s >> v.x >> v.y >> v.z); }
}

bool RigData::parse(const std::string& text, RigData& out, std::string* error) {
	auto fail = [&](const std::string& why) { if (error) *error = why; return false; };
	out = RigData();
	std::istringstream lines(text);
	std::string line;
	size_t wantJoints = 0, wantAttach = 0;
	while (std::getline(lines, line)) {
		if (line.empty() || line[0] == '#') continue;
		std::istringstream s(line);
		std::string tag; s >> tag;
		if (tag == "RIG") { if (!(s >> out.proportions >> wantJoints >> wantAttach)) return fail("bad RIG line"); }
		else if (tag == "J") {
			RigJoint j; Vec3 nat;
			if (!(s >> j.name >> j.parent >> j.side >> j.limit >> j.bind)) return fail("bad joint line");
			if (!readVec(s, j.restPos) || !readVec(s, j.restOffset) || !readVec(s, j.frame.twist) || !readVec(s, j.frame.flex) || !readVec(s, j.frame.abd)) return fail("bad joint vectors " + j.name);
			if (!(s >> j.range.flex[0] >> j.range.flex[1] >> j.range.abd[0] >> j.range.abd[1] >> j.range.twist[0] >> j.range.twist[1])) return fail("bad joint range " + j.name);
			if (!readVec(s, nat)) return fail("bad native rest " + j.name);
			if (j.parent >= int(out.joints.size())) return fail("joint before its parent " + j.name);
			if (j.parent >= 0) out.joints[j.parent].children.push_back(int(out.joints.size()));
			out.joints.push_back(j); out.nativeRestPos.push_back(nat);
		} else if (tag == "S") {
			size_t i = 0; if (!(s >> i) || i >= out.joints.size()) return fail("bad scale line");
			for (double& e : out.joints[i].scale) if (!(s >> e)) return fail("bad scale " + out.joints[i].name);
		} else if (tag == "H") {
			std::string side; HandFrame f;
			if (!(s >> side) || !readVec(s, f.x) || !readVec(s, f.y) || !readVec(s, f.z)) return fail("bad hand frame");
			out.hand[side == "left" ? 0 : 1] = f;
		} else if (tag == "A") {
			RigAttachment a;
			if (!(s >> a.bone >> a.joint) || !readVec(s, a.offset)) return fail("bad attachment");
			for (double& e : a.linear.e) if (!(s >> e)) return fail("bad attachment matrix " + a.bone);
			out.attachments.push_back(a);
		}
	}
	if (out.joints.empty() || out.joints.size() != wantJoints || out.attachments.size() != wantAttach) return fail("joint or bone count does not match");
	return true;
}

SwingTwistResult swingTwist(const Quat& q, const Vec3& axis) {
	const double proj = q.x * axis.x + q.y * axis.y + q.z * axis.z;
	Quat twist(axis.x * proj, axis.y * proj, axis.z * proj, q.w);
	if (twist.lengthSq() < 1e-12) twist = Quat(); else twist = twist.normalized();
	if (twist.w < 0) twist = twist.negated();
	double sign = jsSign(twist.x * axis.x + twist.y * axis.y + twist.z * axis.z);
	if (sign == 0 || std::isnan(sign)) sign = 1;
	const double twistAngle = 2 * js::atan2(jsHypot({twist.x, twist.y, twist.z}), twist.w) * sign;
	Quat swing = q * twist.conjugate();
	if (swing.w < 0) swing = swing.negated();
	const double s = jsHypot({swing.x, swing.y, swing.z}), angle = 2 * js::atan2(s, swing.w);
	const Vec3 rotvec = s < 1e-9 ? Vec3() : Vec3(swing.x, swing.y, swing.z) * (angle / s);
	return {twistAngle, rotvec};
}

Quat fromRotvec(const Vec3& v) {
	const double a = v.length();
	return a < 1e-9 ? Quat() : Quat::fromAxisAngle(v * (1 / a), a);
}

Quat quatFromRows(double m11, double m12, double m13, double m21, double m22, double m23, double m31, double m32, double m33) {
	const double trace = m11 + m22 + m33;
	if (trace > 0) {
		const double s = 0.5 / std::sqrt(trace + 1.0);
		return {(m32 - m23) * s, (m13 - m31) * s, (m21 - m12) * s, 0.25 / s};
	}
	if (m11 > m22 && m11 > m33) {
		const double s = 2.0 * std::sqrt(1.0 + m11 - m22 - m33);
		return {0.25 * s, (m12 + m21) / s, (m13 + m31) / s, (m32 - m23) / s};
	}
	if (m22 > m33) {
		const double s = 2.0 * std::sqrt(1.0 + m22 - m11 - m33);
		return {(m12 + m21) / s, 0.25 * s, (m23 + m32) / s, (m13 - m31) / s};
	}
	const double s = 2.0 * std::sqrt(1.0 + m33 - m11 - m22);
	return {(m13 + m31) / s, (m23 + m32) / s, 0.25 * s, (m21 - m12) / s};
}

Quat alignFrames(const Vec3& dirA, const Vec3& refA, const Vec3& dirB, const Vec3& refB) {
	struct B { Vec3 x, y, z; };
	auto basis = [](const Vec3& dv, const Vec3& r) {
		const Vec3 y = dv.normalized();
		Vec3 x = r + y * (-r.dot(y));
		if (x.lengthSq() < 1e-10) x = Vec3(1, 0, 0) + y * (-y.x);
		if (x.lengthSq() < 1e-10) x = Vec3(0, 0, 1) + y * (-y.z);
		x = x.normalized();
		return B{x, y, x.cross(y)};
	};
	const B a = basis(dirA, refA), b = basis(dirB, refB);
	// three.js b.multiply(a.transpose()): entry (i, j) = sum over k of b[i][k] * a[j][k].
	auto bi = [&](int i, int k) { const Vec3& c = k == 0 ? b.x : k == 1 ? b.y : b.z; return i == 0 ? c.x : i == 1 ? c.y : c.z; };
	auto ai = [&](int j, int k) { const Vec3& c = k == 0 ? a.x : k == 1 ? a.y : a.z; return j == 0 ? c.x : j == 1 ? c.y : c.z; };
	auto m = [&](int i, int j) { return bi(i, 0) * ai(j, 0) + bi(i, 1) * ai(j, 1) + bi(i, 2) * ai(j, 2); };
	return quatFromRows(m(0, 0), m(0, 1), m(0, 2), m(1, 0), m(1, 1), m(1, 2), m(2, 0), m(2, 1), m(2, 2));
}

HumanoidRig::HumanoidRig(const RigData& data) : d(data) {
	for (size_t i = 0; i < d.joints.size(); i++) index[d.joints[i].name] = int(i);
	subtrees.resize(d.joints.size());
	for (size_t i = 0; i < d.joints.size(); i++) {
		auto& s = subtrees[i];
		// Depth first, children in order (as the web rig's recursive walk).
		struct W { static void go(const RigData& dd, int k, std::vector<int>& o) { o.push_back(k); for (int c : dd.joints[k].children) go(dd, c, o); } };
		W::go(d, int(i), s);
	}
	local.assign(d.joints.size(), Quat());
	world.assign(d.joints.size(), Quat());
	for (auto& j : d.joints) position.push_back(j.restPos);
	rootPosition = d.joints[0].restPos;
	forward();
}

int HumanoidRig::get(const std::string& name) const {
	auto it = index.find(name);
	return it == index.end() ? -1 : it->second;
}

void HumanoidRig::restPose() {
	for (auto& q : local) q = Quat();
	rootPosition = d.joints[0].restPos;
	forward();
}

void HumanoidRig::forward(int from) {
	auto step = [&](int i) {
		const RigJoint& j = d.joints[i];
		if (j.parent < 0) { world[i] = local[i]; position[i] = rootPosition; return; }
		const Quat& pw = world[j.parent];
		world[i] = pw * local[i];
		position[i] = j.restOffset.applyQuaternion(pw) + position[j.parent];
	};
	if (from == 0) for (size_t i = 0; i < d.joints.size(); i++) step(int(i));
	else for (int i : subtrees[from]) step(i);
}

void HumanoidRig::setWorld(int i, const Quat& q, bool clampJoint) {
	const RigJoint& j = d.joints[i];
	const Quat parent = j.parent < 0 ? Quat() : world[j.parent];
	local[i] = (parent.conjugate() * q).normalized();
	if (clampJoint) clamp(i);
	world[i] = parent * local[i];
	if (j.parent >= 0) position[i] = j.restOffset.applyQuaternion(parent) + position[j.parent];
}

bool HumanoidRig::clamp(int i) {
	const RigJoint& j = d.joints[i];
	if (j.limit == "root") return false;
	Quat& q = local[i];
	if (q.w < 0) q = q.negated();
	const SwingTwistResult st = swingTwist(q, j.frame.twist);
	const JointRange& r = j.range;
	const double f = st.rotvec.dot(j.frame.flex), a = st.rotvec.dot(j.frame.abd);
	const double cf = clampd(f, r.flex[0], r.flex[1]), ca = clampd(a, r.abd[0], r.abd[1]), ct = clampd(st.twistAngle, r.twist[0], r.twist[1]);
	const bool changed = std::abs(cf - f) > 1e-6 || std::abs(ca - a) > 1e-6 || std::abs(ct - st.twistAngle) > 1e-6;
	if (!changed) return false;
	Vec3 sv = j.frame.flex * cf + j.frame.abd * ca;
	if (sv.length() > kPi * .995) sv = sv.withLength(kPi * .995);
	q = (fromRotvec(sv) * Quat::fromAxisAngle(j.frame.twist, ct)).normalized();
	return true;
}

JointAngles HumanoidRig::angles(int i) const {
	const RigJoint& j = d.joints[i];
	const SwingTwistResult st = swingTwist(local[i], j.frame.twist);
	return {st.rotvec.dot(j.frame.flex), st.rotvec.dot(j.frame.abd), st.twistAngle};
}

void HumanoidRig::setAngles(int i, double flex, double abd, double twist) {
	const RigJoint& j = d.joints[i];
	local[i] = fromRotvec(j.frame.flex * flex + j.frame.abd * abd) * Quat::fromAxisAngle(j.frame.twist, twist);
	clamp(i);
}

void HumanoidRig::nativeMatrices(std::vector<Mat4>& out) const {
	out.resize(d.attachments.size());
	for (size_t k = 0; k < d.attachments.size(); k++) {
		const RigAttachment& a = d.attachments[k];
		const Quat& q = world[a.joint];
		const Vec3 p = a.offset.applyQuaternion(q) + position[a.joint];
		// makeRotationFromQuaternion (compose with unit scale)
		const double x = q.x, y = q.y, z = q.z, w = q.w, x2 = x + x, y2 = y + y, z2 = z + z;
		const double xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
		const double R[16] = {(1 - (yy + zz)), (xy + wz), (xz - wy), 0, (xy - wz), (1 - (xx + zz)), (yz + wx), 0, (xz + wy), (yz - wx), (1 - (xx + yy)), 0, 0, 0, 0, 1};
		const double* L = a.linear.e;
		Mat4& m = out[k];
		// three.js Matrix4.multiplyMatrices(R, L), column-major.
		for (int row = 0; row < 4; row++) for (int col = 0; col < 4; col++)
			m.e[col * 4 + row] = R[row] * L[col * 4] + R[4 + row] * L[col * 4 + 1] + R[8 + row] * L[col * 4 + 2] + R[12 + row] * L[col * 4 + 3];
		m.e[12] = p.x; m.e[13] = p.y; m.e[14] = p.z;
	}
}

bool HumanoidRig::finite() const {
	for (auto& q : world) if (!std::isfinite(q.x) || !std::isfinite(q.y) || !std::isfinite(q.z) || !std::isfinite(q.w)) return false;
	for (auto& p : position) if (!std::isfinite(p.x) || !std::isfinite(p.y) || !std::isfinite(p.z)) return false;
	return true;
}

} // namespace tttc
