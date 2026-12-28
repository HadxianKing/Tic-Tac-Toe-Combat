#pragma once
// The octagon: mat and eight fence panels where the web game puts its collision
// (core.ts), plus light. Built from engine shapes so the project needs no map asset.
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "TTTCArenaActor.generated.h"

class UStaticMeshComponent;
class UStaticMesh;
class UMaterialInterface;

UCLASS()
class TTTCOMBAT_API ATTTCArenaActor : public AActor
{
	GENERATED_BODY()
public:
	ATTTCArenaActor();
	// Arena radius in metres (2.65 small, 3.5 medium, 5.15 large).
	void Build(double RadiusMetres);

	UPROPERTY() TObjectPtr<UStaticMesh> CubeMesh;
	UPROPERTY() TObjectPtr<UMaterialInterface> ShapeMaterial;
	UPROPERTY() TArray<TObjectPtr<UStaticMeshComponent>> Pieces;
	UPROPERTY(VisibleAnywhere) TObjectPtr<class UDirectionalLightComponent> Sun;
	UPROPERTY(VisibleAnywhere) TObjectPtr<class USkyLightComponent> Sky;
	UPROPERTY(VisibleAnywhere) TObjectPtr<class USkyAtmosphereComponent> Atmosphere;

private:
	UStaticMeshComponent* AddBox(const FName& Name, const FVector& CentreCm, const FVector& HalfCm, const FQuat& Rot, const FLinearColor& Color, bool bVisible);
};
