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

Vec3 ATTTCFighter::StrikeTarget(const FTTTCDriveInput& In) const
{
	const std::string& S = Actions.punch;
	if (S.find("Low") != std::string::npos) return In.OpponentPelvis + Vec3(0, -.35, 0);
	if (S.find("Body") != std::string::npos || S.find("Knee") != std::string::npos) return In.OpponentPelvis + Vec3(0, .30, 0);
	if (S == "leadKick" || S == "rearKick") return In.OpponentPelvis + Vec3(0, .25, 0);
	return In.OpponentHead;  // AIM: jab, cross, hooks, high kicks and leaps go to the head
}

void ATTTCFighter::HoldUpright(UStaticMeshComponent* C, double Kp, double Kd, double YawGoal, bool bFace)
{
	if (!C) return;
	const FQuat Q = C->GetComponentQuat();
	const FVector Up = Q.GetUpVector();
	FVector Torque = FVector::CrossProduct(Up, FVector::UpVector) * Kp;
	if (bFace)
	{
		// Yaw toward the goal: Unreal yaw of web azimuth a (facing +X rotated by a about web Y) is -a.
		const double Current = FMath::DegreesToRadians(Q.Rotator().Yaw);
		const double Err = FMath::FindDeltaAngleRadians(Current, -YawGoal);
		Torque.Z += Err * Kp * .6;
	}
	Torque -= C->GetPhysicsAngularVelocityInRadians() * Kd;
	C->AddTorqueInRadians(Torque, NAME_None, true);
}

void ATTTCFighter::Drive(float Dt, const FTTTCDriveInput& In)
{
	UStaticMeshComponent* Pelvis = Part(TEXT("pelvis"));
	if (!Pelvis || Dt <= 0) return;
	if (bKnockedDown || bPosed) return;  // limp, or following a ground position: the joints' motors alone, like a knockdown in the web game

	const Vec3 P = PelvisWeb();
	const Vec3 ToOpp = (In.OpponentPelvis - P).flat();
	if (ToOpp.lengthSq() > 1e-6) FacingYaw = std::atan2(-ToOpp.z, ToOpp.x);  // camera.ts combatAzimuth convention
	const double Height = In.bGrounded ? .35 : In.StanceHeight;

	// Height and walking: one force on the pelvis carrying the whole body's weight.
	const FVector V = Pelvis->GetPhysicsLinearVelocity() / 100.0;  // m/s, Unreal axes
	const double Up = (Height - P.y) * 60.0 - V.Z * 9.0 + 9.81;
	const Vec3 Want = In.Move * 1.6;  // m/s
	const FVector WantUE = TTTCConvert::DirToUE(Want);
	const FVector Accel(((WantUE.X - V.X) * 8.0), ((WantUE.Y - V.Y) * 8.0), Up);
	Pelvis->AddForce(Accel * 100.0 * TotalMassKg * .55);  // cm/s^2 * kg; the legs carry the rest
	HoldUpright(Pelvis, 900, 60, FacingYaw, true);
	HoldUpright(Part(TEXT("chest")), 700, 45, FacingYaw, true);
	HoldUpright(Part(TEXT("head")), 200, 15, FacingYaw, false);

	// Feet: keep each under the body at its stance offset, stepping when it falls behind.
	const Quat Facing = Quat::fromAxisAngle({0, 1, 0}, FacingYaw);
	for (const TCHAR* FootName : {TEXT("leftFoot"), TEXT("rightFoot")})
	{
		UStaticMeshComponent* Foot = Part(FootName);
		const Vec3* Rest = RestOffsetWeb.Find(FootName);
		if (!Foot || !Rest) continue;
		Vec3 Target = P + Vec3(Rest->x, 0, Rest->z).applyQuaternion(Facing) + Want * .18;
		Target.y = .04;
		const Vec3 F = PartWeb(FootName);
		if ((Target - F).flat().length() > .22) Target.y = .14;  // lift to step
		const FVector Err = TTTCConvert::ToUE(Target) - Foot->GetComponentLocation();
		Foot->AddForce((Err * 120.0 - Foot->GetPhysicsLinearVelocity() * 14.0), NAME_None, true);
	}

	// The active strike: drive the striking part to its target over the strike's envelope.
	const FName Striker = StrikingPart();
	if (UStaticMeshComponent* S = Part(Striker))
	{
		const double E = Actions.envelope();
		const FVector Err = TTTCConvert::ToUE(StrikeTarget(In)) - S->GetComponentLocation();
		S->AddForce((Err * 420.0 - S->GetPhysicsLinearVelocity() * 18.0) * E, NAME_None, true);
	}
}

void ATTTCFighter::SetKnockedDown(bool bDown)
{
	bKnockedDown = bDown;
	for (UPhysicsConstraintComponent* J : Joints)
		if (J) J->SetAngularDriveParams(bDown ? 300.f : 4000.f, bDown ? 20.f : 120.f, 0.f);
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
	for (const auto& It : Parts) if (It.Value) { It.Value->SetSimulatePhysics(true); It.Value->SetPhysicsLinearVelocity(FVector::ZeroVector); It.Value->SetPhysicsAngularVelocityInRadians(FVector::ZeroVector); }
	bPosed = false;
}

BodyPose ATTTCFighter::StandingPoseWeb(const Vec3& Anchor, double Yaw) const
{
	const Quat Facing = Quat::fromAxisAngle({0, 1, 0}, Yaw);
	BodyPose P;
	for (const auto& It : RestOffsetWeb)
	{
		const Quat* R = RestRotationWeb.Find(It.Key);
		P[TCHAR_TO_UTF8(*It.Key.ToString())] = {Anchor.flat() + Vec3(0, RestPelvisHeight, 0) + It.Value.applyQuaternion(Facing), Facing * (R ? *R : Quat())};
	}
	return P;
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

