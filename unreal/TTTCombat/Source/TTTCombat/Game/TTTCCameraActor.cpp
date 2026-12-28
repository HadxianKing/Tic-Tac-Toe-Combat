#include "TTTCCameraActor.h"
#include "TTTCConvert.h"
#include "Camera/CameraComponent.h"
#include "Engine/GameViewportClient.h"
#include "Engine/Engine.h"

ATTTCCameraActor::ATTTCCameraActor()
{
	PrimaryActorTick.bCanEverTick = false;
	Camera = CreateDefaultSubobject<UCameraComponent>(TEXT("Camera"));
	RootComponent = Camera;
	Camera->bConstrainAspectRatio = false;
	Camera->SetFieldOfView(48.f);
}

FString ATTTCCameraActor::ModeName() const
{
	switch (Rig.mode)
	{
	case tttc::CameraMode::Arcade: return TEXT("Arcade");
	case tttc::CameraMode::Referee: return TEXT("Ref cam");
	case tttc::CameraMode::Cinematic: return TEXT("Cinematic");
	case tttc::CameraMode::Fixed: return TEXT("Fixed (close)");
	case tttc::CameraMode::Orbit: return TEXT("Manual orbit");
	case tttc::CameraMode::FirstPerson: return TEXT("Fighter POV");
	}
	return TEXT("");
}

void ATTTCCameraActor::NextMode()
{
	using M = tttc::CameraMode;
	// Same order as the web game's camera picker (PF-10).
	static const M Order[] = {M::Arcade, M::Referee, M::Cinematic, M::Fixed, M::Orbit, M::FirstPerson};
	int32 I = 0;
	for (int32 K = 0; K < 6; K++) if (Order[K] == Rig.mode) I = K;
	Rig.mode = Order[(I + 1) % 6];
	Rig.followDistance = 0;
}

void ATTTCCameraActor::OrbitBy(float D) { OrbitYaw += D; }

void ATTTCCameraActor::Apply(float Dt, bool bSnap, const tttc::CameraInputs& In)
{
	FVector2D Size(1, 1);
	if (GEngine && GEngine->GameViewport) GEngine->GameViewport->GetViewportSize(Size);
	Rig.aspect = Size.Y > 0 ? Size.X / Size.Y : 1.0;
	tttc::Vec3 Eye, Focus; double Fov = 48;
	if (auto Pose = Rig.fit(Dt, bSnap, In))
	{
		Eye = Pose->eye; Focus = Pose->focus; Fov = Pose->fov;
		OrbitFocus = Focus; OrbitDistance = std::max(1.5, (Eye - Focus).length());
		OrbitYaw = std::atan2(Eye.x - Focus.x, Eye.z - Focus.z);
	}
	else
	{
		Focus = OrbitFocus;
		Eye = Focus + tttc::Vec3(std::sin(OrbitYaw), .45, std::cos(OrbitYaw)).normalized() * OrbitDistance;
	}
	// Unreal's field of view is horizontal; the web camera's 48 degrees is vertical.
	const double Vertical = FMath::DegreesToRadians(Fov);
	const double Horizontal = 2.0 * FMath::Atan(FMath::Tan(Vertical / 2) * Rig.aspect);
	Camera->SetFieldOfView((float)FMath::RadiansToDegrees(Horizontal));
	const FVector E = TTTCConvert::ToUE(Eye), F = TTTCConvert::ToUE(Focus);
	SetActorLocationAndRotation(E, FRotationMatrix::MakeFromX(F - E).Rotator());
}
