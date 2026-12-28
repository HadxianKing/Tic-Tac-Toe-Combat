#pragma once
// The skin body (Model A: the likeness body or the anatomy body) skinned on
// the CPU from the full skeleton, as three.js skins it in the web game
// (avatar-overlay.ts): every vertex follows up to four skin bones, each bone
// placed by HumanoidRig::nativeMatrices. Skinning here instead of on the GPU
// keeps the skeleton's stretched limbs exact (a bone's stretch along the limb
// is not one of an Unreal bone's own axes). Data: Content/Data/skin-*.bin,
// written by unreal/tools/export-skin.mts. Web axes.
#include "TTTCSkeleton.h"
#include <cstdint>

namespace tttc {

struct SkinTriangles { int material = 0; std::vector<uint32_t> indices; };  // material 0: vertex colour, 1: texture
struct SkinData {
	uint32_t vertexCount = 0;
	std::vector<std::string> boneNames;
	std::vector<Mat4> inverseBind;
	std::vector<float> positions, normals, weights, colors, uvs;  // 3, 3, 4, 3 (linear), 2 per vertex
	std::vector<uint16_t> joints;                                 // 4 per vertex
	std::vector<SkinTriangles> triangles;
	std::vector<uint8_t> texture;                                 // PNG bytes, or empty
	static bool parse(const uint8_t* bytes, size_t size, SkinData& out, std::string* error = nullptr);
};

class SkinnedBody {
public:
	// Fails (ok() false) if a skin bone has no matching skeleton bone.
	SkinnedBody(const SkinData& skin, const HumanoidRig& rig);
	bool ok() const { return valid; }
	const SkinData& data() const { return skin; }
	// Skins every vertex from the rig's current pose. Results are web-space.
	void update(const HumanoidRig& rig);
	std::vector<double> positions, normals;  // 3 per vertex

private:
	SkinData skin;
	std::vector<int> attachmentOf;  // skin bone -> rig attachment
	std::vector<Mat4> nativeM, boneM;
	bool valid = false;
};

// Bone names as the web loader compares them: letters and digits only, lower case.
std::string boneKey(const std::string& name);

} // namespace tttc
