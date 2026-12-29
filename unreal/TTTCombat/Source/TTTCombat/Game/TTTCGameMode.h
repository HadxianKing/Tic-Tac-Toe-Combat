#pragma once
// A match: the web game's own fight engine (crowd.ts, ported as TTTCCore/TTTCCrowd)
// steps every 1/30 s exactly as the browser does, and this game mode only reads the
// touch controls into it and draws what it returns: each fighter's pose on its blocks
// and skin body, the referee, the camera and the HUD. The engine poses every body
// kinematically, so nothing here runs physics.
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "TTTCGameData.h"
#include "TTTCCore/TTTCCrowd.h"
#include "TTTCCore/TTTCCombos.h"
#include "TTTCCore/TTTCArenaAudio.h"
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

	// Setup (PF-04); the setup screen comes later, these are its defaults, as the web page's.
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") FString ArenaSize = TEXT("medium");
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") int32 Opponents = 1;
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") int32 Lives = 3;  // 3 lives by default, as the web page since Dec 28
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bTeams = false;
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bReferee = true;
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bArcadeReferee = false;
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bWatch = false;
	// Opponent behaviour (match-config.ts crowdBehaviorFor): nearest is Characters Default
	// style (each fighter's own style brain); also hunt (Approach + strike), defensive,
	// pressure, idle, grappler, clinch-attacker and ground-pound.
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") FString Behaviour = TEXT("nearest");
	// Fighter styles (profiles.ts): classic, boxer, muay-thai, kickboxer, bjj, wrestler, topknot, undercut, chinstrap, mustache, hadxian.
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") FString PlayerStyle = TEXT("hadxian");
	// "random" (the web page's default, Random mix): each opponent gets a new style and look every match.
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") FString OpponentStyle = TEXT("random");
	// Draw the skin bodies on the full skeleton (false: the blocks, as the web Blocks view).
	UPROPERTY(EditAnywhere, Config, Category = "TTTC") bool bSkins = true;

private:
	void BuildMatch();
	void ClearMatch();
	void StepMatch(ATTTCPlayerController* PC);
	void Draw();
	FString StatusLine() const;

	FTTTCRagdollData Ragdoll;
	UPROPERTY() TArray<TObjectPtr<ATTTCFighter>> Fighters;
	UPROPERTY() TObjectPtr<ATTTCArenaActor> Arena;
	UPROPERTY() TObjectPtr<ATTTCCameraActor> CameraActor;
	UPROPERTY() TObjectPtr<AActor> RefereeActor;
	UPROPERTY() TObjectPtr<UStaticMeshComponent> RefereeMesh;
	UPROPERTY() TObjectPtr<class UStaticMesh> CylinderMesh;
	UPROPERTY() TObjectPtr<class UTTTCArenaSound> CrowdSound;
	tttc::AudienceReaction Audience;

	std::unique_ptr<tttc::Crowd> Match;
	double Accumulator = 0;
	int ClinchSide = 0;  // main.ts clinchSide (0 = none yet)
	// Gesture combos (combinations.ts; the default Jab Cross Hook is on), run through the
	// engine's sequence (beginSequence, sequenceStrike) as main.ts does.
	tttc::GestureHistory Gestures;
	std::vector<tttc::Combo> Combos{tttc::defaultSequence()};
	std::vector<std::string> ComboQueue;
	double NowMs = 0;
	bool bPaused = false, bSnapCamera = true;
};
