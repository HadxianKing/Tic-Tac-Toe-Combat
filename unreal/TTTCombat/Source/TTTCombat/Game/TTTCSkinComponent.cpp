#include "TTTCSkinComponent.h"
#include "TTTCombat.h"
#include "TTTCConvert.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ImageUtils.h"
#include "Materials/MaterialInterface.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/Texture2D.h"

using namespace tttc;

namespace
{
	// Parsed once per run and shared by every fighter.
	const RigData* SharedRig(const TCHAR* Proportions)
	{
		static TMap<FString, TSharedPtr<RigData>> Cache;
		if (TSharedPtr<RigData>* Found = Cache.Find(Proportions)) return Found->Get();
		FString Text;
		const FString Path = FPaths::ProjectContentDir() / TEXT("Data") / FString::Printf(TEXT("rig-%s.txt"), Proportions);
		TSharedPtr<RigData> Data = MakeShared<RigData>();
		std::string Error;
		if (!FFileHelper::LoadFileToString(Text, *Path) || !RigData::parse(TCHAR_TO_UTF8(*Text), *Data, &Error))
		{
			UE_LOG(LogTTTC, Error, TEXT("Skeleton data %s could not be read: %s"), *Path, UTF8_TO_TCHAR(Error.c_str()));
			Data.Reset();
		}
		Cache.Add(Proportions, Data);
		return Data.Get();
	}
	const SkinData* SharedSkin(const TCHAR* Name)
	{
		static TMap<FString, TSharedPtr<SkinData>> Cache;
		if (TSharedPtr<SkinData>* Found = Cache.Find(Name)) return Found->Get();
		TArray<uint8> Bytes;
		const FString Path = FPaths::ProjectContentDir() / TEXT("Data") / FString::Printf(TEXT("skin-%s.bin"), Name);
		TSharedPtr<SkinData> Data = MakeShared<SkinData>();
		std::string Error;
		if (!FFileHelper::LoadFileToArray(Bytes, *Path) || !SkinData::parse(Bytes.GetData(), Bytes.Num(), *Data, &Error))
		{
			UE_LOG(LogTTTC, Error, TEXT("Skin data %s could not be read: %s"), *Path, UTF8_TO_TCHAR(Error.c_str()));
			Data.Reset();
		}
		Cache.Add(Name, Data);
		return Data.Get();
	}
	UMaterialInterface* LoadMaterial(const TCHAR* Path, const TCHAR* Fallback)
	{
		if (UMaterialInterface* M = LoadObject<UMaterialInterface>(nullptr, Path)) return M;
		return LoadObject<UMaterialInterface>(nullptr, Fallback);
	}
}

UTTTCSkinComponent::UTTTCSkinComponent()
{
	bUseAsyncCooking = true;
	SetCollisionEnabled(ECollisionEnabled::NoCollision);
	SetCastShadow(true);
	// The skin is written in world space each frame.
	SetUsingAbsoluteLocation(true);
	SetUsingAbsoluteRotation(true);
	SetUsingAbsoluteScale(true);
}

bool UTTTCSkinComponent::Setup(ETTTCSkinBody Which)
{
	bReady = false;
	const bool bLikeness = Which == ETTTCSkinBody::Likeness;
	const RigData* RD = SharedRig(bLikeness ? TEXT("likeness") : TEXT("combat"));
	const SkinData* SD = SharedSkin(bLikeness ? TEXT("likeness") : TEXT("anatomy"));
	if (!RD || !SD) return false;
	Rig = std::make_unique<HumanoidRig>(*RD);
	Body = std::make_unique<SkinnedBody>(*SD, *Rig);
	if (!Body->ok()) { UE_LOG(LogTTTC, Error, TEXT("Skin bones do not match the skeleton")); return false; }

	// One mesh section per material, holding only the vertices its triangles use.
	// Web to Unreal swaps Y and Z, which mirrors the body, so each triangle's winding flips.
	ClearAllMeshSections();
	Sections.Reset();
	Body->update(*Rig);
	UMaterialInterface* ColourMat = LoadMaterial(TEXT("/Game/TTTC/M_SkinVertexColor.M_SkinVertexColor"), TEXT("/Engine/EngineDebugMaterials/VertexColorMaterial.VertexColorMaterial"));
	UMaterialInterface* TexturedMat = LoadMaterial(TEXT("/Game/TTTC/M_SkinTextured.M_SkinTextured"), TEXT("/Engine/EngineMaterials/DefaultMaterial.DefaultMaterial"));
	if (!SD->texture.empty() && !ShortsTexture)
		ShortsTexture = FImageUtils::ImportBufferAsTexture2D(TArrayView64<const uint8>(SD->texture.data(), SD->texture.size()));
	for (int32 S = 0; S < int32(SD->triangles.size()); S++)
	{
		const SkinTriangles& T = SD->triangles[S];
		FSection& Sec = Sections.AddDefaulted_GetRef();
		TMap<int32, int32> Remap;
		TArray<int32> Tris; Tris.Reserve(int32(T.indices.size()));
		for (size_t K = 0; K < T.indices.size(); K += 3)
		{
			const uint32 Corner[3] = {T.indices[K], T.indices[K + 2], T.indices[K + 1]};
			for (uint32 V : Corner)
			{
				int32* Found = Remap.Find(int32(V));
				if (!Found) { Found = &Remap.Add(int32(V), Sec.Vertices.Num()); Sec.Vertices.Add(int32(V)); }
				Tris.Add(*Found);
			}
		}
		TArray<FVector> P, N; TArray<FVector2D> UV; TArray<FLinearColor> C; TArray<FProcMeshTangent> Tan;
		for (int32 V : Sec.Vertices)
		{
			P.Add(TTTCConvert::ToUE(Vec3(Body->positions[V * 3], Body->positions[V * 3 + 1], Body->positions[V * 3 + 2])));
			N.Add(TTTCConvert::DirToUE(Vec3(Body->normals[V * 3], Body->normals[V * 3 + 1], Body->normals[V * 3 + 2])));
			C.Add(FLinearColor(SD->colors[V * 3], SD->colors[V * 3 + 1], SD->colors[V * 3 + 2]));
			UV.Add(SD->uvs.empty() ? FVector2D::ZeroVector : FVector2D(SD->uvs[V * 2], SD->uvs[V * 2 + 1]));
		}
		CreateMeshSection_LinearColor(S, P, Tris, N, UV, C, Tan, false);
		if (T.material == 1 && ShortsTexture && TexturedMat)
		{
			UMaterialInstanceDynamic* M = UMaterialInstanceDynamic::Create(TexturedMat, this);
			M->SetTextureParameterValue(TEXT("Base"), ShortsTexture);
			SetMaterial(S, M);
		}
		else SetMaterial(S, ColourMat);
	}
	bReady = true;
	return true;
}

void UTTTCSkinComponent::UpdateFromPose(const BodyPose& PoseWeb, const DriveOptions& Options)
{
	if (!bReady) return;
	LastReport = driveFromSegments(*Rig, PoseWeb, Options);
	// The web game keeps the blocks when the skeleton pose is not finite (avatar-overlay.ts).
	Reskin();
}

void UTTTCSkinComponent::UpdateFromSkeleton(const Vec3& RootWeb, const std::vector<Quat>& Local)
{
	if (!bReady || Local.size() != Rig->local.size()) return;
	Rig->rootPosition = RootWeb;
	for (size_t I = 0; I < Local.size(); I++) Rig->local[I] = Local[I].normalized();
	Rig->forward();
	Reskin();
}

void UTTTCSkinComponent::Reskin()
{
	if (!Rig->finite()) { SetVisibility(false); return; }
	SetVisibility(true);
	Body->update(*Rig);
	for (int32 S = 0; S < Sections.Num(); S++)
	{
		const TArray<int32>& Map = Sections[S].Vertices;
		Positions.SetNumUninitialized(Map.Num(), EAllowShrinking::No);
		Normals.SetNumUninitialized(Map.Num(), EAllowShrinking::No);
		for (int32 I = 0; I < Map.Num(); I++)
		{
			const int32 V = Map[I] * 3;
			Positions[I] = FVector(Body->positions[V] * 100.0, Body->positions[V + 2] * 100.0, Body->positions[V + 1] * 100.0);
			Normals[I] = FVector(Body->normals[V], Body->normals[V + 2], Body->normals[V + 1]);
		}
		UpdateMeshSection_LinearColor(S, Positions, Normals, TArray<FVector2D>(), TArray<FLinearColor>(), TArray<FProcMeshTangent>());
	}
}
