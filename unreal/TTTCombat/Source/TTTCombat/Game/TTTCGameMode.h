#pragma once
// The duel (web core.ts createLab, 1 v 1): builds the octagon, two physics fighters,
// the referee and the camera, then steps the ported rules every 1/120 s, as the web game does.
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "TTTCGameData.h"
#include "TTTCCore/TTTCGrapple.h"
#include "TTTCCore/TTTCArena.h"
#include "TTTCCore/TTTCImpact.h"
#include "TTTCCore/TTTCGrapplePoses.h"
#include "TTTCCore/TTTCRecovery.h"
#include "TTTCCore/TTTCProfiles.h"
#include "TTTCCore/TTTCCombos.h"
#include <memory>
#include "TTTCGameMode.generated.h"

class ATTTCFighter;
class ATTTCArenaActor;
class ATTTCCameraActor;
class ATTTCPlayerController;
class UStaticMeshComponent;

UCLASS(Config = Game)
class TTTCOMBAT_API ATTTCGameMode : public AGameModeBase
{
	GENERATED_BODY()
public:
	ATTTCGameMode();
	virtual void StartPlay() override;
	virtual void Tick(float DeltaSeconds) override;

	// Setup (PF-04); the setup screen comes later, these are its defaults.
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") FString ArenaSize = TEXT("medium");
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") int32 Lives = 0;
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bReferee = true;
	// Draw the skin bodies on the full skeleton (false: the physics blocks, as the web Blocks view).
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bSkins = true;
	// Opponent style (profiles.ts): classic, boxer, muay-thai, kickboxer, bjj, wrestler, topknot, undercut, chinstrap, mustache.
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") FString OpponentStyle = TEXT("classic");

private:
	void BuildMatch();
	void ClearMatch();
	void StepRules(double Dt, ATTTCPlayerController* PC);
	void StepGroundPoses();
	void StartRise(int32 I, const tttc::Vec3& StandAt, const tttc::Vec3& FacingDir);
	void StepRises(double Dt);
	FString StatusLine() const;

	FTTTCRagdollData Ragdoll;
	UPROPERTY() TArray<TObjectPtr<ATTTCFighter>> Fighters;
	UPROPERTY() TObjectPtr<ATTTCArenaActor> Arena;
	UPROPERTY() TObjectPtr<ATTTCCameraActor> CameraActor;
	UPROPERTY() TObjectPtr<AActor> RefereeActor;
	UPROPERTY() TObjectPtr<class UStaticMesh> CylinderMesh;

	tttc::Grapple Grapple;
	std::unique_ptr<tttc::ArenaMatch> Match;
	tttc::RefereePolicy Referee;
	tttc::PracticeHealth Health;
	double Radius = 3.5, Accumulator = 0, Clock = 0, AutoClinchCooldown = 0;
	int32 Ticks = 0;
	tttc::ProfileOpponent Opponent;
	FString OpponentLabel;
	// Gesture combos (combinations.ts; the default Jab Cross Hook is on) and clinch grips (grips.ts).
	tttc::GestureHistory Gestures;
	std::vector<tttc::Combo> Combos{tttc::defaultSequence()};
	std::vector<std::string> ComboQueue;
	double NowMs = 0;
	tttc::GripBook Grips{2};
	bool bAiGripChosen = false;
	bool bPaused = false, bSnapCamera = true, bDamageThisStep = false;
	// Ground pairing (core.ts groundBase / groundStart / groundAnchor / groundForward).
	tttc::BodyPose GroundBase[2], GroundStart[2];
	tttc::Vec3 GroundAnchor, GroundForward{1, 0, 0};
	int32 LastTop = -1, LastStage = -1;
	bool bWasGround = false;
	// Getting up (recovery.ts): after a knockdown, or both fighters after a referee stand-up.
	struct FRise { bool bActive = false; tttc::BodyPose Start; std::vector<tttc::BodyPose> Frames; double Elapsed = 0; bool bFromKnockdown = false; };
	FRise Rise[2];
};
