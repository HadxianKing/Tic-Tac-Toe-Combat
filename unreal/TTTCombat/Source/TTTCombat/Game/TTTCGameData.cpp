#include "TTTCGameData.h"
#include "TTTCombat.h"
#include "Dom/JsonObject.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"

namespace
{
	tttc::Vec3 Vec(const TSharedPtr<FJsonObject>& O, const FString& Key)
	{
		const TArray<TSharedPtr<FJsonValue>>* A = nullptr;
		if (!O->TryGetArrayField(Key, A) || A->Num() < 3) return tttc::Vec3();
		return tttc::Vec3((*A)[0]->AsNumber(), (*A)[1]->AsNumber(), (*A)[2]->AsNumber());
	}
}

TSharedPtr<FJsonObject> TTTCData::LoadJson(const FString& Name)
{
	const FString Path = FPaths::ProjectContentDir() / TEXT("Data") / Name;
	FString Text;
	if (!FFileHelper::LoadFileToString(Text, *Path))
	{
		UE_LOG(LogTTTC, Error, TEXT("Missing game data %s"), *Path);
		return nullptr;
	}
	TSharedPtr<FJsonObject> Root;
	TSharedRef<TJsonReader<>> Reader = TJsonReaderFactory<>::Create(Text);
	if (!FJsonSerializer::Deserialize(Reader, Root) || !Root.IsValid())
	{
		UE_LOG(LogTTTC, Error, TEXT("Could not read game data %s"), *Path);
		return nullptr;
	}
	return Root;
}

bool TTTCData::LoadRagdoll(FTTTCRagdollData& Out)
{
	TSharedPtr<FJsonObject> Root = LoadJson(TEXT("ragdoll.json"));
	if (!Root) return false;
	for (const TSharedPtr<FJsonValue>& V : Root->GetArrayField(TEXT("bodies")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject();
		FTTTCBody B;
		B.Name = FName(O->GetStringField(TEXT("name")));
		B.Mass = O->GetNumberField(TEXT("mass"));
		B.Position = Vec(O, TEXT("position"));
		const TArray<TSharedPtr<FJsonValue>>& Q = O->GetArrayField(TEXT("quaternion"));
		B.Rotation = tttc::Quat(Q[0]->AsNumber(), Q[1]->AsNumber(), Q[2]->AsNumber(), Q[3]->AsNumber());
		O->TryGetNumberField(TEXT("linearDamping"), B.LinearDamping);
		O->TryGetNumberField(TEXT("angularDamping"), B.AngularDamping);
		const TSharedPtr<FJsonObject> S = O->GetArrayField(TEXT("shapes"))[0]->AsObject();
		B.Shape.bSphere = S->GetStringField(TEXT("type")) == TEXT("sphere");
		if (B.Shape.bSphere) B.Shape.Radius = S->GetNumberField(TEXT("radius"));
		else B.Shape.HalfExtents = Vec(S, TEXT("halfExtents"));
		Out.Bodies.Add(B);
	}
	for (const TSharedPtr<FJsonValue>& V : Root->GetArrayField(TEXT("joints")))
	{
		const TSharedPtr<FJsonObject> O = V->AsObject();
		FTTTCJoint J;
		J.bHinge = O->GetStringField(TEXT("type")) == TEXT("hinge");
		J.A = FName(O->GetStringField(TEXT("a")));
		J.B = FName(O->GetStringField(TEXT("b")));
		J.PivotA = Vec(O, TEXT("pivotA"));
		J.PivotB = Vec(O, TEXT("pivotB"));
		J.AxisA = Vec(O, TEXT("axisA"));
		J.AxisB = Vec(O, TEXT("axisB"));
		O->TryGetNumberField(TEXT("angle"), J.Angle);
		O->TryGetNumberField(TEXT("twistAngle"), J.TwistAngle);
		Out.Joints.Add(J);
	}
	return Out.Bodies.Num() == 17;
}
