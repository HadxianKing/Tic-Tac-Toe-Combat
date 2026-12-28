#pragma once
// Ports of simulator/celebrations.ts (celebrationPose) and skeleton/clip.ts (playing an
// imported humanoid clip on the skeleton): a winner's celebration after a knockdown.
// The flips are skeleton moves (TTTCMoves); cheer, wave and dance are the imported clips,
// exported by unreal/tools/export-clips.mts to Content/Data/celebration-clips.txt.
#include "TTTCMoves.h"
#include <map>
#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace tttc {

struct SourceBone { Quat q; Vec3 p; };
using SourceFrame = std::map<std::string, SourceBone>;
struct ClipBinding { Quat basis; std::map<std::string, Quat> correction; double hipsScale = 1; Vec3 restHips; double restFloor = 0, ankleHeight = 0; };
ClipBinding bindSource(const HumanoidRig& rig, const SourceFrame& rest, const Vec3& srcForward = Vec3(0, 0, 1), const Vec3& srcUp = Vec3(0, 1, 0));
void applySourceFrame(HumanoidRig& rig, const ClipBinding& b, const SourceFrame& rest, const SourceFrame& frame, const Vec3& origin = Vec3(), const Quat& facing = Quat(), double weight = 1);

struct CelebrationClip { SourceFrame rest; std::vector<SourceFrame> frames; std::optional<ClipBinding> binding; };
// The shared celebration skeleton (combat proportions) and the imported clips, as the
// web game's module state. Until this is called every celebration uses the crowd's own
// hands-raised fallback.
bool loadCelebrations(const RigData& combatRig, const std::string& clipsText, std::string* error = nullptr);
bool celebrationsLoaded();
// celebrationPose: the 17 blocks for the celebration at this phase, or none for the
// fallback. skeleton receives the skeleton pose the skin plays directly (tttcSkeletonPose).
// blocksRig: the web Blocks view, where clips map onto the arms only (not ported: none).
std::optional<BodyPose> celebrationPose(const std::string& id, const BodyPose& p, const Vec3& forward, double phase, const Vec3& rootPosition,
	bool blocksRig, RigSnapshot* skeleton);

} // namespace tttc
