#include "TTTCFighter.h"
#include "TTTCConvert.h"
#include "TTTCombat.h"
#include "Components/StaticMeshComponent.h"
#include "PhysicsEngine/PhysicsConstraintComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

using namespace tttc;

ATTTCFighter::ATTTCFighter()
{
	PrimaryActorTick.bCanEverTick = false;  // the game mode steps fighters in a fixed order
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Sphere(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Mat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	CubeMesh = Cube.Object;
	SphereMesh = Sphere.Object;
	ShapeMaterial = Mat.Object;
}

UStaticMeshComponent* ATTTCFighter::Part(FName N) const
{
	const TObjectPtr<UStaticMeshComponent>* P = Parts.Find(N);
	return P ? P->Get() : nullptr;
}

void ATTTCFighter::Build(const FTTTCRagdollData& Data, int32 InIndex, const Vec3& Origin, double Yaw, const FLinearColor& Color)
{
	Index = InIndex;
	FacingYaw = Yaw;
	Vendor = VendorFighter(InIndex == 0, Origin.x, Origin.z);
	Vendor.facingAngle = Yaw; Vendor.targetFacingAngle = Yaw; Vendor.hasTarget = true;
	Vendor.currentPoseTarget = Vendor.combatPose(0, Vendor.idleTimer);
	const Quat Facing = Quat::fromAxisAngle({0, 1, 0}, Yaw);
	const FTTTCBody* Pelvis = Data.Find(TEXT("pelvis"));
	const Vec3 PelvisAt = Pelvis ? Pelvis->Position : Vec3();
	RestPelvisHeight = PelvisAt.y;
	// Red and blue collision groups as in RagdollFighter: a fighter's blocks never touch
	// each other, only the octagon and the other fighter.
	const ECollisionChannel Own = InIndex == 0 ? ECC_GameTraceChannel1 : ECC_GameTraceChannel2;
	const ECollisionChannel Other = InIndex == 0 ? ECC_GameTraceChannel2 : ECC_GameTraceChannel1;
	UMaterialInstanceDynamic* Skin = ShapeMaterial ? UMaterialInstanceDynamic::Create(ShapeMaterial, this) : nullptr;
	if (Skin) Skin->SetVectorParameterValue(TEXT("Color"), Color);
	UMaterialInstanceDynamic* Glove = ShapeMaterial ? UMaterialInstanceDynamic::Create(ShapeMaterial, this) : nullptr;
	if (Glove) Glove->SetVectorParameterValue(TEXT("Color"), FLinearColor(0.08f, 0.08f, 0.1f));

	for (const FTTTCBody& B : Data.Bodies)
	{
		UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, B.Name);
		C->SetStaticMesh(B.Shape.bSphere ? SphereMesh.Get() : CubeMesh.Get());
		C->SetupAttachment(RootComponent);
		const Vec3 Local = B.Position - PelvisAt;
		const Vec3 World = Origin + Vec3(0, PelvisAt.y, 0) + Local.applyQuaternion(Facing);
		C->SetWorldLocationAndRotation(TTTCConvert::ToUE(World), TTTCConvert::ToUE(Facing * B.Rotation));
		const Vec3 Half = B.Shape.bSphere ? Vec3(B.Shape.Radius, B.Shape.Radius, B.Shape.Radius) : B.Shape.HalfExtents;
		C->SetWorldScale3D(FVector(Half.x, Half.z, Half.y) * 2.0);  // engine shapes are 100 cm across
		C->SetCollisionObjectType(Own);
		C->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
		C->SetCollisionResponseToAllChannels(ECR_Ignore);
		C->SetCollisionResponseToChannel(ECC_WorldStatic, ECR_Block);
		C->SetCollisionResponseToChannel(Other, ECR_Block);
		C->SetNotifyRigidBodyCollision(true);
		C->OnComponentHit.AddDynamic(this, &ATTTCFighter::OnPartHit);
		C->SetMaterial(0, B.Name.ToString().Contains(TEXT("Glove")) ? Glove : Skin);
		C->RegisterComponent();
		C->SetMassOverrideInKg(NAME_None, B.Mass, true);
		C->SetLinearDamping(B.LinearDamping);
		C->SetAngularDamping(B.AngularDamping);
		C->SetSimulatePhysics(true);
		C->SetUseCCD(true);
		Parts.Add(B.Name, C);
		RestOffsetWeb.Add(B.Name, Local);
		RestRotationWeb.Add(B.Name, B.Rotation);
		TotalMassKg += B.Mass;
	}

	for (const FTTTCJoint& J : Data.Joints)
	{
		UStaticMeshComponent* A = Part(J.A);
		UStaticMeshComponent* Bc = Part(J.B);
		const FTTTCBody* BA = Data.Find(J.A);
		if (!A || !Bc || !BA) continue;
		const Quat RotA = Facing * BA->Rotation;
		const Vec3 Pivot = Origin + Vec3(0, PelvisAt.y, 0) + (BA->Position - PelvisAt).applyQuaternion(Facing) + J.PivotA.applyQuaternion(RotA);
		const Vec3 Axis = J.AxisA.applyQuaternion(RotA).normalized();
		UPhysicsConstraintComponent* C = NewObject<UPhysicsConstraintComponent>(this, *FString::Printf(TEXT("%s_%s"), *J.A.ToString(), *J.B.ToString()));
		C->SetupAttachment(RootComponent);
		C->SetWorldLocation(TTTCConvert::ToUE(Pivot));
		// Unreal twists about the constraint's X axis and a hinge swings about its Z axis.
		const FVector AxisUE = TTTCConvert::DirToUE(Axis);
		C->SetWorldRotation(J.bHinge ? FRotationMatrix::MakeFromZ(AxisUE).Rotator() : FRotationMatrix::MakeFromX(AxisUE).Rotator());
		C->RegisterComponent();
		C->SetDisableCollision(true);
		C->SetLinearXLimit(LCM_Locked, 0);
		C->SetLinearYLimit(LCM_Locked, 0);
		C->SetLinearZLimit(LCM_Locked, 0);
		if (J.bHinge)
		{
			C->SetAngularSwing1Limit(ACM_Free, 0);
			C->SetAngularSwing2Limit(ACM_Locked, 0);
			C->SetAngularTwistLimit(ACM_Locked, 0);
		}
		else
		{
			const float Cone = FMath::RadiansToDegrees(J.Angle), Twist = FMath::RadiansToDegrees(J.TwistAngle);
			C->SetAngularSwing1Limit(ACM_Limited, Cone);
			C->SetAngularSwing2Limit(ACM_Limited, Cone);
			C->SetAngularTwistLimit(ACM_Limited, Twist);
		}
		// Joint motors hold the spawn pose, which is the web fighter's guard.
		C->SetOrientationDriveSLERP(true);
		C->SetAngularOrientationTarget(FRotator::ZeroRotator);
		C->SetAngularDriveParams(4000.f, 120.f, 0.f);
		C->SetConstrainedComponents(A, NAME_None, Bc, NAME_None);
		Joints.Add(C);
	}
	UE_LOG(LogTTTC, Log, TEXT("Fighter %d: %d bodies, %d joints, %.1f kg"), Index, Parts.Num(), Joints.Num(), TotalMassKg);
	// Standing fighters are kinematic, posed by the web fighter (RagdollFighter.snapBodiesToStance).
	SetKinematic(true);
	ApplyKinematic(Vendor.currentPoseTarget);
}

Vec3 ATTTCFighter::PartWeb(FName N) const
{
	const UStaticMeshComponent* C = Part(N);
	return C ? TTTCConvert::FromUE(C->GetComponentLocation()) : Vec3();
}

Quat ATTTCFighter::PartRotationWeb(FName N) const
{
	const UStaticMeshComponent* C = Part(N);
	return C ? TTTCConvert::FromUE(C->GetComponentQuat()) : Quat();
}

void ATTTCFighter::BodyPointsWeb(std::vector<Vec3>& Out) const
{
	for (const auto& P : Parts) if (P.Value) Out.push_back(TTTCConvert::FromUE(P.Value->GetComponentLocation()));
}

FName ATTTCFighter::StrikingPart() const
{
	const std::string& S = Actions.punch;
	if (S.empty()) return NAME_None;
	// Orthodox stance: lead is the left side, as in the web fighters.
	// strikeSideIndex: lead (index 0, the left side) for jab, hook, shortPunch and lead*.
	const bool bLead = S == "jab" || S == "hook" || S == "shortPunch" || S.rfind("lead", 0) == 0;
	const TCHAR* Side = bLead ? TEXT("left") : TEXT("right");
	if (S.find("Kick") != std::string::npos) return FName(*FString::Printf(TEXT("%sFoot"), Side));
	if (S.find("Knee") != std::string::npos) return FName(*FString::Printf(TEXT("%sShin"), Side));
	if (S.find("Elbow") != std::string::npos) return FName(*FString::Printf(TEXT("%sForearm"), Side));
	return FName(*FString::Printf(TEXT("%sGlove"), Side));
}

namespace
{
	// The game's strike names to the vendor style's strikes, for the pose only. Knees and
	// elbows have no vendor pose (the guard holds) until combat-shared.ts is ported.
	std::string VendorStrikeFor(const std::string& P)
	{
		if (P == "jab" || P == "leadBodyPunch" || P == "shortPunch") return "JAB";
		if (P == "cross" || P == "rearBodyPunch") return "CROSS";
		if (P == "hook" || P == "leadHook" || P == "leadBodyHook" || P == "leadGazelleHook") return "HOOK";
		if (P == "rearHook" || P == "rearBodyHook") return "OVERHAND";
		if (P.find("Uppercut") != std::string::npos) return "UPPERCUT";
		if (P.find("HighKick") != std::string::npos) return "HEADKICK";
		if (P.find("BodyKick") != std::string::npos || P == "rearKick") return "BODYKICK";
		if (P.find("LowKick") != std::string::npos) return "LOWKICK";
		if (P == "leadKick") return "TEEP";
		return "";
	}
}

void ATTTCFighter::SetKinematic(bool bKinematic)
{
	for (const auto& It : Parts)
	{
		UStaticMeshComponent* C = It.Value;
		if (!C) continue;
		if (bKinematic && C->IsSimulatingPhysics()) C->SetSimulatePhysics(false);
		if (!bKinematic && !C->IsSimulatingPhysics()) { C->SetSimulatePhysics(true); C->SetPhysicsLinearVelocity(FVector::ZeroVector); C->SetPhysicsAngularVelocityInRadians(FVector::ZeroVector); }
	}
}

void ATTTCFighter::ApplyKinematic(const BodyPose& Pose)
{
	// RagdollFighter.applyKinematicTransforms: no part goes past the cage wire (4.16 m).
	for (const auto& It : Parts)
	{
		UStaticMeshComponent* C = It.Value;
		auto Found = Pose.find(TCHAR_TO_UTF8(*It.Key.ToString()));
		if (!C || Found == Pose.end()) continue;
		Vec3 P = Found->second.p;
		const double D = jsHypot({P.x, P.z});
		if (D > 4.16) { const double Sc = 4.16 / D; P.x *= Sc; P.z *= Sc; }
		C->SetWorldLocationAndRotation(TTTCConvert::ToUE(P), TTTCConvert::ToUE(Found->second.q));
	}
}

void ATTTCFighter::ShowPose(const BodyPose& Pose, double FacingAngle, double ClockSeconds, bool bGrounded, const RigSnapshot* Skeleton)
{
	if (!bShowOnly)
	{
		// The engine never simulates these bodies: no physics, and nothing for them to hit.
		SetKinematic(true);
		for (auto& It : Parts) if (It.Value) It.Value->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		bShowOnly = true;
	}
	FacingYaw = FacingAngle;
	ApplyKinematic(Pose);
	if (Skeleton && Skin && Skin->IsReady())
	{
		Skin->UpdateFromSkeleton(Skeleton->root, Skeleton->local);
		const bool bBlocks = !Skin->IsVisible();
		if (bBlocks != bShowingBlocks) { bShowingBlocks = bBlocks; for (auto& It : Parts) { if (It.Value) It.Value->SetVisibility(bBlocks); } }
	}
	else UpdateSkin(ClockSeconds, bGrounded);
}

void ATTTCFighter::Drive(float Dt, const FTTTCDriveInput& In)
{
	if (Dt <= 0 || bKnockedDown || bPosed) return;  // a ragdoll, or following a ground position or a rise
	Vendor.arenaRadius = In.ArenaLimit; Vendor.hasArenaRadius = true; Vendor.hasTarget = true;
	// core.ts: a new strike from the game's actions starts the vendor strike of that name.
	if (!Actions.punch.empty() && Actions.count != Dispatched)
	{
		const std::string S = VendorStrikeFor(Actions.punch);
		if (!S.empty() && !Vendor.cannotAct()) { Vendor.triggerStrike(S, Actions.duration()); Dispatched = Actions.count; }
	}
	Vendor.setBlocking(In.bGuard && Actions.punch.empty());
	Vendor.move(In.Move.x * .76, In.Move.z * .76);
	Vendor.update(Dt, In.OpponentChest);
	Vendor.clockMs += Dt * 1000.0;
	FacingYaw = Vendor.facingAngle;
	ApplyKinematic(Vendor.currentPoseTarget);
}

void ATTTCFighter::SetKnockedDown(bool bDown)
{
	// RagdollFighter.knockout: the passive ragdoll on the joints; back on its feet the
	// fighter is kinematic again from where the rise left it.
	bKnockedDown = bDown;
	for (UPhysicsConstraintComponent* J : Joints)
		if (J) J->SetAngularDriveParams(bDown ? 300.f : 4000.f, bDown ? 20.f : 120.f, 0.f);
	if (bDown) SetKinematic(false);
	else ResumeStanding();
}

void ATTTCFighter::ResumeStanding()
{
	SetKinematic(true);
	const Vec3 P = PelvisWeb();
	Vendor.rootPosition = Vec3(P.x, 0, P.z);
	Vendor.rootVelocity = Vec3(); Vendor.targetMoveVelocity = Vec3();
	Vendor.state = "STAND_IDLE"; Vendor.strikeCooldown = 0; Vendor.slipTimer = 0;
	const Vec3 Fwd = Vec3(1, 0, 0).applyQuaternion(PartRotationWeb(TEXT("pelvis"))).flat();
	if (Fwd.lengthSq() > 1e-6) { Vendor.facingAngle = std::atan2(-Fwd.z, Fwd.x); Vendor.targetFacingAngle = Vendor.facingAngle; }
}

void ATTTCFighter::OnPartHit(UPrimitiveComponent* HitComp, AActor* OtherActor, UPrimitiveComponent* OtherComp, FVector NormalImpulse, const FHitResult& Hit)
{
	if (!HitComp || !OtherComp || OtherActor == this || !OtherActor || !OtherActor->IsA<ATTTCFighter>()) return;
	if (HitComp->GetFName() != StrikingPart() || Actions.envelope() < .25) return;
	PendingContacts.Add({HitComp->GetFName(), OtherComp->GetFName()});
}

BodyPose ATTTCFighter::CapturePoseWeb() const
{
	BodyPose P;
	for (const auto& It : Parts)
		if (It.Value) P[TCHAR_TO_UTF8(*It.Key.ToString())] = {TTTCConvert::FromUE(It.Value->GetComponentLocation()), TTTCConvert::FromUE(It.Value->GetComponentQuat())};
	return P;
}

void ATTTCFighter::FollowPose(const BodyPose& Pose)
{
	for (const auto& It : Parts)
	{
		UStaticMeshComponent* C = It.Value;
		auto Found = Pose.find(TCHAR_TO_UTF8(*It.Key.ToString()));
		if (!C || Found == Pose.end()) continue;
		if (C->IsSimulatingPhysics()) C->SetSimulatePhysics(false);
		C->SetWorldLocationAndRotation(TTTCConvert::ToUE(Found->second.p), TTTCConvert::ToUE(Found->second.q));
	}
	bPosed = true;
}

void ATTTCFighter::ReleasePose()
{
	if (!bPosed) return;
	bPosed = false;
	if (bKnockedDown) SetKinematic(false);
	else ResumeStanding();
}

BodyPose ATTTCFighter::StandingPoseWeb(const Vec3& Anchor, double Yaw) const
{
	// The fighter's own guard (MMAStrikerStyle) standing at the anchor.
	VendorFighter Stand = Vendor;
	Stand.rootPosition = Anchor.flat(); Stand.rootVelocity = Vec3(); Stand.facingAngle = Yaw;
	Stand.state = "STAND_IDLE"; Stand.slipTimer = 0; Stand.isMoving = false; Stand.isBlocking = false; Stand.jumpCompression = 0;
	return Stand.combatPose(0, Stand.idleTimer);
}

bool ATTTCFighter::SetupSkin(ETTTCSkinBody Body)
{
	if (!Skin)
	{
		Skin = NewObject<UTTTCSkinComponent>(this, TEXT("Skin"));
		Skin->SetupAttachment(RootComponent);
		Skin->RegisterComponent();
	}
	const bool bOk = Skin->Setup(Body);
	bShowingBlocks = !bOk;
	for (auto& It : Parts) { if (It.Value) It.Value->SetVisibility(!bOk); }
	Skin->SetVisibility(bOk);
	if (bOk) UpdateSkin(0, false);
	return bOk;
}

void ATTTCFighter::UpdateSkin(double ClockSeconds, bool bGrounded)
{
	if (!Skin || !Skin->IsReady()) return;
	// avatar-overlay.ts: guard hands, floor at 0, block feet and block limbs on the mat,
	// facing toward the opponent, and the living layer only while standing.
	DriveOptions O;
	O.floorY = 0;
	O.stance = !bGrounded;
	O.followBlocks = bGrounded;
	O.facing = Vec3(1, 0, 0).applyQuaternion(Quat::fromAxisAngle({0, 1, 0}, FacingYaw));
	if (!bGrounded) O.life = ClockSeconds;
	Skin->UpdateFromPose(CapturePoseWeb(), O);
	// Show the blocks again for any frame the skeleton rejects, as the web game does.
	const bool bBlocks = !Skin->IsVisible();
	if (bBlocks != bShowingBlocks)
	{
		bShowingBlocks = bBlocks;
		for (auto& It : Parts) { if (It.Value) It.Value->SetVisibility(bBlocks); }
	}
}

