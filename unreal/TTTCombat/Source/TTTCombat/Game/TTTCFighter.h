#pragma once
// One fighter: the web game's 17 physics blocks and 16 joints (vendor RagdollFighter,
// exported to Content/Data/ragdoll.json) rebuilt as Chaos bodies and constraints.
//
// The match (TTTCGameMode) draws the fight engine's poses on it with ShowPose: the
// engine (TTTCCore/TTTCCrowd, the web game's crowd.ts) poses every body kinematically,
// standing, striking, on the mat and knocked down, as the web game does. Drive and the
// ragdoll are the earlier stand-in duel's and are no longer used by the match.
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TTTCGameData.h"
#include "TTTCCore/TTTCActions.h"
#include "TTTCCore/TTTCGrapplePoses.h"
#include "TTTCCore/TTTCVendorFighter.h"
#include "TTTCCore/TTTCMoves.h"
#include "TTTCSkinComponent.h"
#include "TTTCFighter.generated.h"

class UStaticMeshComponent;
class UPhysicsConstraintComponent;
class UStaticMesh;
class UMaterialInterface;

struct FTTTCDriveInput
{
	tttc::Vec3 Move;          // web-space walking direction, length 0..1
	tttc::Vec3 OpponentPelvis;
	tttc::Vec3 OpponentHead;
	tttc::Vec3 OpponentChest;  // the point the fighter faces (getTorsoPosition)
	bool bGuard = false;       // hold the high guard (setBlocking)
	double ArenaLimit = 3.96;  // core.ts f.arenaRadius = limit
	double StanceHeight = .845;  // web pelvis height in guard
	bool bGrounded = false;      // on the mat in a grappling position (stand-in pose)
};

UCLASS()
class TTTCOMBAT_API ATTTCFighter : public AActor
{
	GENERATED_BODY()
public:
	ATTTCFighter();

	// Index 0 is the player (red collision group), 1 the opponent (blue), as in the web game.
	void Build(const FTTTCRagdollData& Data, int32 InIndex, const tttc::Vec3& OriginWeb, double YawWeb, const FLinearColor& Color);
	void Drive(float Dt, const FTTTCDriveInput& In);
	void SetKnockedDown(bool bDown);
	// The fight engine (TTTCCrowd) poses every body: draw that pose on the blocks and the
	// skin. Facing is the web facing angle; grounded: paired on the mat (tttcGrounded).
	// Skeleton: a move or clip playing on the skeleton itself, which the skin loads directly.
	void ShowPose(const tttc::BodyPose& Pose, double FacingAngle, double ClockSeconds, bool bGrounded, const tttc::RigSnapshot* Skeleton = nullptr);

	// Ground positions (grapple-poses.ts): while paired on the mat the blocks follow the
	// ported pose exactly, as the web fighters follow currentPoseTarget.
	tttc::BodyPose CapturePoseWeb() const;
	void FollowPose(const tttc::BodyPose& Pose);
	void ReleasePose();
	// The web guard pose standing at AnchorWeb (pelvis over it) facing along the web azimuth Yaw.
	tttc::BodyPose StandingPoseWeb(const tttc::Vec3& AnchorWeb, double Yaw) const;
	bool bPosed = false;
	FName StrikingPart() const;

	// The skin body on the full skeleton (avatar-overlay.ts). When it loads, the blocks
	// stay as the physics and collision but are no longer drawn.
	bool SetupSkin(ETTTCSkinBody Body);
	void UpdateSkin(double ClockSeconds, bool bGrounded);
	UPROPERTY() TObjectPtr<UTTTCSkinComponent> Skin;
	bool bShowingBlocks = true;

	tttc::Vec3 PartWeb(FName Part) const;
	tttc::Quat PartRotationWeb(FName Part) const;
	tttc::Vec3 PelvisWeb() const { return PartWeb(TEXT("pelvis")); }
	void BodyPointsWeb(std::vector<tttc::Vec3>& Out) const;

	int32 Index = 0;
	tttc::Actions Actions;
	tttc::VendorFighter Vendor;  // the standing fighter's state and pose (web axes)
	int32 Dispatched = -1;       // Actions.count last handed to the vendor strike
	bool bKnockedDown = false;

	// A strike that touched the other fighter this step: the part that struck and the part it hit.
	struct FStrikeContact { FName Striker; FName Target; };
	TArray<FStrikeContact> PendingContacts;

	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UStaticMesh> SphereMesh;
	UPROPERTY() TObjectPtr<UMaterialInterface> ShapeMaterial;
	UPROPERTY() TMap<FName, TObjectPtr<UStaticMeshComponent>> Parts;
	UPROPERTY() TArray<TObjectPtr<UPhysicsConstraintComponent>> Joints;

	UFUNCTION() void OnPartHit(UPrimitiveComponent* HitComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit);

private:
	double TotalMassKg = 0;
	TMap<FName, tttc::Vec3> RestOffsetWeb;  // each part's spawn offset from the pelvis, fighter frame
	TMap<FName, tttc::Quat> RestRotationWeb;
	double RestPelvisHeight = .845;
	double FacingYaw = 0;
	bool bShowOnly = false;
	UStaticMeshComponent* Part(FName N) const;
	void ApplyKinematic(const tttc::BodyPose& Pose);
	void SetKinematic(bool bKinematic);
	void ResumeStanding();
};
