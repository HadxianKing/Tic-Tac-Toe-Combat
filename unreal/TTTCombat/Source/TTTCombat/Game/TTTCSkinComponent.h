#pragma once
// The fighter's skin body on the full skeleton, as the web game draws it
// (avatar-overlay.ts): each frame the 17 blocks' pose drives the 105-joint
// skeleton (TTTCCore/TTTCDrive), which places the 163 skin bones, and the
// body (17,062 vertices) is skinned on the CPU (TTTCCore/TTTCSkin) into a
// procedural mesh. The player's fighter wears the likeness body (likeness
// proportions, colours and shorts); every other fighter wears the anatomy body.
#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"
#include "TTTCCore/TTTCDrive.h"
#include "TTTCCore/TTTCSkin.h"
#include <memory>
class UTexture2D;

#include "TTTCSkinComponent.generated.h"

UENUM()
enum class ETTTCSkinBody : uint8 { Likeness, Anatomy };

UCLASS()
class TTTCOMBAT_API UTTTCSkinComponent : public UProceduralMeshComponent
{
	GENERATED_BODY()
public:
	UTTTCSkinComponent();
	// Loads the shared skeleton and body data and builds the mesh sections. False if
	// the data is missing or does not fit; the fighter then keeps showing its blocks.
	bool Setup(ETTTCSkinBody Body);
	// Poses the skeleton from the blocks (web space) and reskins the body.
	void UpdateFromPose(const tttc::BodyPose& PoseWeb, const tttc::DriveOptions& Options);
	// A move or clip playing on the skeleton itself (the web fighter's tttcSkeletonPose):
	// load it as is (HumanoidRig.load) and reskin.
	void UpdateFromSkeleton(const tttc::Vec3& RootWeb, const std::vector<tttc::Quat>& Local);
	bool IsReady() const { return bReady; }
	const tttc::HumanoidRig* Skeleton() const { return Rig.get(); }
	tttc::DriveReport LastReport;

private:
	void Reskin();
	struct FSection { TArray<int32> Vertices; };  // section vertex -> body vertex
	TArray<FSection> Sections;
	std::unique_ptr<tttc::HumanoidRig> Rig;
	std::unique_ptr<tttc::SkinnedBody> Body;
	TArray<FVector> Positions, Normals;
	bool bReady = false;
	UPROPERTY() TObjectPtr<UTexture2D> ShortsTexture;
};
