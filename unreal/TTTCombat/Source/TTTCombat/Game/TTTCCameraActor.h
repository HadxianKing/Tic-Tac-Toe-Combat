#pragma once
// The game camera. Placement for all six views comes from the ported rules core
// (TTTCCore/TTTCCameraRig, fitCamera in the web game); this actor only copies it.
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TTTCCore/TTTCCameraRig.h"
#include "TTTCCameraActor.generated.h"

UCLASS()
class TTTCOMBAT_API ATTTCCameraActor : public AActor
{
	GENERATED_BODY()
public:
	ATTTCCameraActor();
	void Apply(float Dt, bool bSnap, const tttc::CameraInputs& In);
	void NextMode();
	// Orbit view: one finger drag turns the camera round the fighters.
	void OrbitBy(float DeltaYawRadians);
	FString ModeName() const;

	UPROPERTY(VisibleAnywhere) TObjectPtr<class UCameraComponent> Camera;
	tttc::CameraRig Rig;
private:
	tttc::Vec3 OrbitFocus{0, 1, 0};
	double OrbitYaw = 0, OrbitDistance = 4.2;
};
