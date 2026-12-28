#pragma once
// Port of simulator/skeleton/rig.ts: the full 105-joint humanoid skeleton that
// carries the 163-bone skin (Model A / the likeness body). The rig's
// constructor (anatomical frames, joint ranges, proportion scales, skin
// attachments) is run once by unreal/tools/export-rig.mts and read here from
// Content/Data/rig-combat.txt or rig-likeness.txt, so both builds start from
// the same numbers. Runtime: forward kinematics, joint limits, anatomical
// angles and the skin bone matrices. Web axes (metres, +Y up).
#include "TTTCMath.h"
#include <string>
#include <vector>
#include <map>

namespace tttc {

// Column-major like three.js Matrix4.elements.
struct Mat4 { double e[16] = {1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1}; };

struct JointFrame { Vec3 twist, flex, abd; };
struct JointRange { double flex[2] = {0, 0}, abd[2] = {0, 0}, twist[2] = {0, 0}; };
struct RigJoint {
	std::string name, side, limit;  // side: "left", "right" or "-"
	int parent = -1;
	std::vector<int> children;
	Vec3 restPos, restOffset;
	JointFrame frame;
	JointRange range;
	double bind = 0;
	double scale[9] = {1, 0, 0, 0, 1, 0, 0, 0, 1};  // proportion scale (three.js Matrix3, column-major)
	Vec3 scaled(const Vec3& v) const { return {scale[0] * v.x + scale[3] * v.y + scale[6] * v.z, scale[1] * v.x + scale[4] * v.y + scale[7] * v.z, scale[2] * v.x + scale[5] * v.y + scale[8] * v.z}; }
};
struct RigAttachment { std::string bone; int joint = 0; Vec3 offset; Mat4 linear; };
struct HandFrame { Vec3 x, y, z; };

struct RigData {
	std::string proportions;
	std::vector<RigJoint> joints;
	std::vector<Vec3> nativeRestPos;
	HandFrame hand[2];  // 0 left, 1 right
	std::vector<RigAttachment> attachments;
	// Reads the text written by export-rig.mts. Returns false with a reason on bad input.
	static bool parse(const std::string& text, RigData& out, std::string* error = nullptr);
};

struct SwingTwistResult { double twistAngle; Vec3 rotvec; };
SwingTwistResult swingTwist(const Quat& q, const Vec3& axis);
Quat fromRotvec(const Vec3& v);
// Rotation taking the frame (dirA, refA) onto (dirB, refB).
Quat alignFrames(const Vec3& dirA, const Vec3& refA, const Vec3& dirB, const Vec3& refB);
// three.js Quaternion.setFromRotationMatrix on a 3x3 given row by row.
Quat quatFromRows(double m11, double m12, double m13, double m21, double m22, double m23, double m31, double m32, double m33);

struct JointAngles { double flex, abd, twist; };

class HumanoidRig {
public:
	explicit HumanoidRig(const RigData& data);
	const RigData& data() const { return d; }
	const std::vector<RigJoint>& joints() const { return d.joints; }
	const HandFrame& handFrame(bool left) const { return d.hand[left ? 0 : 1]; }

	std::vector<Quat> local, world;
	std::vector<Vec3> position;
	Vec3 rootPosition;

	int get(const std::string& name) const;  // -1 when missing
	bool has(const std::string& name) const { return get(name) >= 0; }
	const JointFrame& frame(int i) const { return d.joints[i].frame; }
	const JointRange& range(int i) const { return d.joints[i].range; }
	void restPose();
	void forward(int from = 0);
	void setWorld(int i, const Quat& q, bool clampJoint = true);
	bool clamp(int i);
	JointAngles angles(int i) const;
	void setAngles(int i, double flex, double abd = 0, double twist = 0);
	void setAnatomical(int i, double flex, double abd = 0, double twist = 0) { setAngles(i, flex - d.joints[i].bind, abd, twist); }
	double anatomicalFlex(int i) const { return angles(i).flex + d.joints[i].bind; }
	Vec3 restVector(int from, int to) const { return d.joints[to].restPos - d.joints[from].restPos; }
	// Fighter-space matrix of every skin bone, in rest order.
	void nativeMatrices(std::vector<Mat4>& out) const;
	bool finite() const;

private:
	RigData d;
	std::map<std::string, int> index;
	std::vector<std::vector<int>> subtrees;
};

} // namespace tttc
