#include "TTTCArenaActor.h"
#include "TTTCConvert.h"
#include "Components/StaticMeshComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "UObject/ConstructorHelpers.h"

ATTTCArenaActor::ATTTCArenaActor()
{
	RootComponent = CreateDefaultSubobject<USceneComponent>(TEXT("Root"));
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cube(TEXT("/Engine/BasicShapes/Cube.Cube"));
	static ConstructorHelpers::FObjectFinder<UMaterialInterface> Mat(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
	CubeMesh = Cube.Object;
	ShapeMaterial = Mat.Object;
	Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
	Sun->SetupAttachment(RootComponent);
	Sun->SetWorldRotation(FRotator(-55.f, 35.f, 0.f));
	Sun->SetIntensity(6.f);
	Sun->SetMobility(EComponentMobility::Movable);
	Sun->SetAtmosphereSunLight(true);
	Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky"));
	Sky->SetupAttachment(RootComponent);
	Sky->SetMobility(EComponentMobility::Movable);
	Sky->SourceType = ESkyLightSourceType::SLS_CapturedScene;
	Sky->SetIntensity(1.0f);
	Sky->bLowerHemisphereIsBlack = false;
	Atmosphere = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Atmosphere"));
	Atmosphere->SetupAttachment(RootComponent);
}

UStaticMeshComponent* ATTTCArenaActor::AddBox(const FName& Name, const FVector& CentreCm, const FVector& HalfCm, const FQuat& Rot, const FLinearColor& Color, bool bVisible)
{
	UStaticMeshComponent* C = NewObject<UStaticMeshComponent>(this, Name);
	C->SetStaticMesh(CubeMesh);
	C->SetMobility(EComponentMobility::Static);
	C->SetupAttachment(RootComponent);
	C->SetWorldLocationAndRotation(CentreCm, Rot);
	C->SetWorldScale3D(HalfCm * 2.0 / 100.0);  // the engine cube is 100 cm
	C->SetCollisionObjectType(ECC_WorldStatic);
	C->SetCollisionEnabled(ECollisionEnabled::QueryAndPhysics);
	C->SetCollisionResponseToAllChannels(ECR_Block);
	C->SetCollisionResponseToChannel(ECC_Camera, ECR_Ignore);
	C->SetVisibility(bVisible);
	if (ShapeMaterial)
	{
		UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(ShapeMaterial, this);
		M->SetVectorParameterValue(TEXT("Color"), Color);
		C->SetMaterial(0, M);
	}
	C->RegisterComponent();
	Pieces.Add(C);
	return C;
}

void ATTTCArenaActor::Build(double R)
{
	for (UStaticMeshComponent* P : Pieces) if (P) P->DestroyComponent();
	Pieces.Reset();
	// Mat: web box half (6, .1, 6) at y = -.1, friction .85 (set by the fighters' physical material).
	AddBox(TEXT("Mat"), TTTCConvert::ToUE({0, -.1, 0}), FVector(600, 600, 10), FQuat::Identity, FLinearColor(0.12f, 0.12f, 0.14f), true);
	// Fence: eight panels, web half (.06, 1, (R+.196)/cos(pi/8)*sin(pi/8)) at distance R+.196,
	// rotated -a about +Y (web), which is +a about Unreal's Z after the handedness flip.
	const double Dist = R + .196, HalfLen = Dist / FMath::Cos(PI / 8) * FMath::Sin(PI / 8);
	for (int32 K = 0; K < 8; K++)
	{
		const double A = K * PI / 4;
		const tttc::Quat WebRot = tttc::Quat::fromAxisAngle({0, 1, 0}, -A);
		AddBox(*FString::Printf(TEXT("Fence%d"), K), TTTCConvert::ToUE({FMath::Cos(A) * Dist, 1, FMath::Sin(A) * Dist}),
			FVector(6, HalfLen * 100, 100), TTTCConvert::ToUE(WebRot), FLinearColor(0.3f, 0.3f, 0.33f, 1.f), true);
	}
	if (Sky) Sky->RecaptureSky();
}
