#include "TTTCGameMode.h"
#include "TTTCombat.h"
#include "TTTCFighter.h"
#include "TTTCArenaActor.h"
#include "TTTCCameraActor.h"
#include "TTTCPlayerController.h"
#include "TTTCConvert.h"
#include "TTTCArenaSound.h"
#include "TTTCCore/TTTCActions.h"
#include "TTTCCore/TTTCCamera.h"
#include "TTTCCore/TTTCMatchStats.h"
#include <cmath>
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "UObject/ConstructorHelpers.h"

using namespace tttc;

namespace
{
	const FLinearColor Red(.72f, .29f, .27f), Blue(.27f, .48f, .72f);
	const std::vector<std::string> Styles = {"classic", "boxer", "muay-thai", "kickboxer", "bjj", "wrestler", "topknot", "undercut", "chinstrap", "mustache", "hadxian"};
	std::string Utf8(const FString& S) { return std::string(TCHAR_TO_UTF8(*S)); }
}

ATTTCGameMode::ATTTCGameMode()
{
	PrimaryActorTick.bCanEverTick = true;
	PrimaryActorTick.bTickEvenWhenPaused = true;
	PlayerControllerClass = ATTTCPlayerController::StaticClass();
	DefaultPawnClass = nullptr;
	static ConstructorHelpers::FObjectFinder<UStaticMesh> Cyl(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
	CylinderMesh = Cyl.Object;
}

void ATTTCGameMode::StartPlay()
{
	Super::StartPlay();
	if (!TTTCData::LoadRagdoll(Ragdoll)) UE_LOG(LogTTTC, Error, TEXT("Fighter data did not load; check Content/Data/ragdoll.json is staged."));
	// The celebration skeleton and clips, loaded before a match as the web game does.
	if (!celebrationsLoaded())
	{
		FString RigText, ClipText; RigData Rig; std::string Error;
		const FString Dir = FPaths::ProjectContentDir() / TEXT("Data");
		if (FFileHelper::LoadFileToString(RigText, *(Dir / TEXT("rig-combat.txt"))) && FFileHelper::LoadFileToString(ClipText, *(Dir / TEXT("celebration-clips.txt")))
			&& RigData::parse(TCHAR_TO_UTF8(*RigText), Rig, &Error) && loadCelebrations(Rig, TCHAR_TO_UTF8(*ClipText), &Error)) {}
		else UE_LOG(LogTTTC, Warning, TEXT("Celebrations did not load (%s); winners raise their hands instead."), UTF8_TO_TCHAR(Error.c_str()));
	}
	BuildMatch();
}

void ATTTCGameMode::ClearMatch()
{
	for (ATTTCFighter* F : Fighters) if (F) F->Destroy();
	Fighters.Reset();
	if (Arena) Arena->Destroy();
	if (RefereeActor) RefereeActor->Destroy();
	RefereeActor = nullptr; RefereeMesh = nullptr;
}

void ATTTCGameMode::BuildMatch()
{
	ClearMatch();
	UWorld* W = GetWorld();
	CrowdOptions O;
	O.size = ArenaSize == TEXT("small") ? tttc::ArenaSize::Small : ArenaSize == TEXT("large") ? tttc::ArenaSize::Large : tttc::ArenaSize::Medium;
	O.lives = Lives; O.teams = bTeams; O.referee = bReferee; O.arcadeReferee = bArcadeReferee; O.watch = bWatch;
	O.duration = MATCH_SECONDS; O.celebrate = true;  // STAT-001/011 (main.ts): a five-minute clock, and the winner celebrates
	const int Count = FMath::Clamp(Opponents, 1, 20);
	{
		// LOOK-002 (main.ts): a new lineup each match. The player stays; Random slots get a new style and look.
		const std::string Opp = Utf8(OpponentStyle);
		std::vector<std::string> Picks = {Utf8(PlayerStyle)};
		if (Opp == "all") for (const auto& S : crowdRoster(Count, "all", Styles)) Picks.push_back(S);
		else for (int I = 0; I < Count; I++) Picks.push_back(Opp);
		for (const auto& Id : resolveLineup(Picks, Styles, [] { return static_cast<double>(FMath::FRand()); })) { CrowdSlot Slot; Slot.skin = Id; O.roster.push_back(Slot); }
	}
	Match = std::make_unique<Crowd>(Count, Utf8(OpponentStyle), Utf8(PlayerStyle), Styles, Utf8(Behaviour), O);
	Arena = W->SpawnActor<ATTTCArenaActor>();
	Arena->Build(Match->limit);
	for (int32 I = 0; I < Match->count(); I++)
	{
		ATTTCFighter* F = W->SpawnActor<ATTTCFighter>();
		const VendorFighter& V = Match->fighters[I];
		const bool bRed = I == 0 || (Match->match.teams && (*Match->match.teams)[I] == 0);
		F->Build(Ragdoll, I, V.rootPosition, V.facingAngle, bRed ? Red : Blue);
		// The player's own fighter wears the likeness body; opponents the anatomy body.
		if (bSkins) F->SetupSkin(I == 0 ? ETTTCSkinBody::Likeness : ETTTCSkinBody::Anatomy);
		Fighters.Add(F);
	}
	if (CylinderMesh)
	{
		// The referee (official.ts draws a man; a stand-in column for now, 1.8 m tall).
		RefereeActor = W->SpawnActor<AActor>();
		RefereeMesh = NewObject<UStaticMeshComponent>(RefereeActor, TEXT("Referee"));
		RefereeMesh->SetStaticMesh(CylinderMesh);
		RefereeMesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		RefereeMesh->SetWorldScale3D(FVector(.42, .42, 1.8));
		RefereeActor->SetRootComponent(RefereeMesh);
		RefereeMesh->RegisterComponent();
	}
	if (!CameraActor) CameraActor = W->SpawnActor<ATTTCCameraActor>();
	if (!CrowdSound)
	{
		// The crowd's stadium wash (arena-audio.ts), on the camera so it is always heard.
		CrowdSound = NewObject<UTTTCArenaSound>(CameraActor, TEXT("CrowdSound"));
		CrowdSound->RegisterComponent();
		CrowdSound->Start();
	}
	Audience.reset();
	if (APlayerController* PC = W->GetFirstPlayerController()) PC->SetViewTarget(CameraActor);
	bSnapCamera = true; Accumulator = 0; ClinchSide = 0;
	Gestures.clear(); ComboQueue.clear(); NowMs = 0;
	Draw();
}

FString ATTTCGameMode::StatusLine() const
{
	const Crowd& C = *Match;
	if (const Grapple* G = C.grapple(0))
	{
		if (C.groundBreaking(0)) return TEXT("Standing up");
		static const TMap<FString, FString> Names = {{TEXT("half-guard"), TEXT("Half guard")}, {TEXT("turtle"), TEXT("Turtle")}, {TEXT("one-knee"), TEXT("One knee")},
			{TEXT("rear-body-lock"), TEXT("Rear body lock")}, {TEXT("mount"), TEXT("Mount")}, {TEXT("knee-on-belly"), TEXT("Knee on belly")}, {TEXT("back-control"), TEXT("Back control")}};
		const FString Pos = UTF8_TO_TCHAR(G->position().c_str());
		FString Line = Names.Contains(Pos) ? Names[Pos] : Pos;
		if (Pos == TEXT("half-guard")) Line += G->side == 1 ? TEXT(" (left leg trapped)") : TEXT(" (right leg trapped)");
		Line += C.groundTop(0) == 0 ? TEXT(" \u00B7 you are on top") : TEXT(" \u00B7 you are underneath");
		return Line;
	}
	if (C.isDown(0)) return TEXT("Down");
	const std::string& M = C.actions[0].mode;
	if (M == "clinch") return TEXT("Clinch");
	return M == "entering" ? TEXT("Entering the clinch") : TEXT("Standing");
}

void ATTTCGameMode::StepMatch(ATTTCPlayerController* PC)
{
	FTTTCTouchState& T = *PC->Touch;
	Crowd& C = *Match;
	const Vec3 P0 = C.position(0), P1 = C.position(1);
	// Player stick (main.ts settings): dead zone, gesture, then the screen-relative movement.
	const Stick S = stickVector(T.Stick.X, T.Stick.Y);
	const Vec3 Back = TTTCConvert::DirFromUE(-CameraActor->GetActorForwardVector());
	const double ViewYaw = js::atan2(Back.x, Back.z);
	const bool bTied = C.isClinch();
	// DEF-008 / GRD-ANG-001 (main.ts awayScreen): standing free, the stick within 62 degrees of straight away from the
	// opponent on screen is a guard. Fighter POV looks along the line, so away is straight down the screen.
	const bool bFirstPerson = CameraActor->Rig.mode == CameraMode::FirstPerson;
	double AwayX = 0, AwayZ = 1;
	if (!bFirstPerson) {
		const Vec3 D = P1 - P0; const Input2 Right = screenMovement({1, 0}, ViewYaw), Down = screenMovement({0, 1}, ViewYaw);
		const double Sx = D.x * Right.x + D.z * Right.z, Sz = D.x * Down.x + D.z * Down.z, N = std::hypot(Sx, Sz);
		if (N < 1e-6) { AwayX = -1; AwayZ = 0; } else { AwayX = -Sx / N; AwayZ = -Sz / N; }
	}
	const std::string Gesture = !bTied && !C.groundControlFrame() ? standingGesture(S.x, S.z, AwayX, AwayZ) : stickGesture(S.x, S.z);
	if (!bTied) ClinchSide = 0;
	Input2 Move;
	if (const auto Frame = C.groundControlFrame()) Move = groundScreenMovement({S.x, S.z}, Frame->forward, Frame->top, Gesture, ViewYaw);
	else
	{
		const int Side = bTied ? (ClinchSide = clinchSideForView(combatAzimuth(P0, P1), ViewYaw, ClinchSide)) : 0;
		Move = combatMovement({S.x, S.z}, P0, P1, bTied, ViewYaw, Side);
	}

	// Strike buttons; a stick gesture finished with a button runs its combo (PF-50).
	const int Toward = sideForView(combatAzimuth(P0, P1), ViewYaw);
	NowMs += Crowd::fixed * 1000.0;
	Gestures.update(S.x, S.z, NowMs);
	for (const FTTTCTouchState::FPress& Pr : T.Presses)
	{
		const std::string Action = Utf8(Pr.Action);
		if (const Combo* M = Gestures.match(Action, NowMs, Combos, Toward))
		{
			ComboQueue.clear();
			if (C.beginSequence()) for (const std::string& St : M->steps) ComboQueue.push_back(St);
			C.actions[0].last = M->name;
			Gestures.clear();
			continue;
		}
		ComboQueue.clear(); C.endSequence();
		C.action(Action, attackGesture(S.x, S.z, Toward), Pr.bHeld);
	}
	T.Presses.Reset();
	if (!ComboQueue.empty() && C.actions[0].punch.empty())
	{
		if (C.sequenceStrike(ComboQueue.front())) ComboQueue.erase(ComboQueue.begin());
		else { ComboQueue.clear(); C.endSequence(); }
		if (ComboQueue.empty()) C.endSequence();
	}
	if (T.KnobTaps)
	{
		// PF-16: one tap clinches (green knob) or lets go; three taps switch the favourite
		// ground position between knee on belly and mount.
		const bool bFree = C.actions[0].mode == "free" && !C.isGround(0);
		const bool bReady = C.ties[0] < 0 && (C.position(1) - C.position(0)).flat().length() <= CLINCH_ENTRY_RANGE;
		if (T.KnobTaps <= 2 && bFree && !bReady) C.last = "Move closer: the knob turns green in range";
		else if (T.KnobTaps <= 2) C.action("clinch");
		else C.setGround(C.preferredGround == AdvancedGround::Mount ? AdvancedGround::KneeOnBelly : AdvancedGround::Mount);
		T.KnobTaps = 0;
	}
	C.step({Move.x, Move.z}, Gesture);
}

void ATTTCGameMode::Draw()
{
	Crowd& C = *Match;
	const double Now = C.ticks * Crowd::fixed;
	for (int32 I = 0; I < Fighters.Num(); I++)
	{
		ATTTCFighter* F = Fighters[I];
		F->SetActorHiddenInGame(C.eliminated(I));
		if (C.eliminated(I)) continue;
		BodyPose P = C.drawPose(I);
		// crowd.ts sync: a landed hit rocks the struck part for a moment.
		const Crowd::Reaction& R = C.reaction(I);
		const double Remain = C.hitReaction(I);
		if (Remain > 0 && !C.isDown(I) && !C.isGround(I))
		{
			const double Wt = js::sin(kPi * Remain / HIT_REACTION_SECONDS) * R.strength;
			const Quat Q = Quat::fromAxisAngle(Vec3(-R.direction.z, 0, R.direction.x), (R.zone == "head" ? .32 : R.zone == "body" ? -.18 : .08) * Wt);
			const std::vector<const char*> Names = R.zone == "head" ? std::vector<const char*>{"head", "neck"}
				: R.zone == "body" ? std::vector<const char*>{"chest", "abdomen", "head", "neck"} : std::vector<const char*>{"leftThigh", "rightThigh"};
			for (const char* K : Names) { auto It = P.find(K); if (It == P.end()) continue; It->second.p += R.direction * ((R.zone == "head" ? .10 : .05) * Wt); It->second.q = Q * It->second.q; }
		}
		F->ShowPose(P, C.facing(I), Now, C.isGround(I), C.skeletonPose[I] ? &*C.skeletonPose[I] : nullptr);
	}
	if (RefereeActor)
	{
		const Crowd::RefView V = C.referee();
		RefereeActor->SetActorHiddenInGame(!V.visible);
		FVector At = TTTCConvert::ToUE(V.position + Vec3(0, V.lying ? .15 : .9, 0));
		RefereeActor->SetActorLocationAndRotation(At, V.lying ? FRotator(0, 0, 90) : FRotator::ZeroRotator);
	}
}

void ATTTCGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ATTTCPlayerController* PC = Cast<ATTTCPlayerController>(GetWorld()->GetFirstPlayerController());
	if (!PC || !Match || !CameraActor) return;
	FTTTCTouchState& T = *PC->Touch;
	if (T.bResetPressed) { T.bResetPressed = false; BuildMatch(); return; }
	if (T.bPausePressed) { T.bPausePressed = false; bPaused = !bPaused; PC->SetPause(bPaused); }
	if (T.bCameraPressed) { T.bCameraPressed = false; CameraActor->NextMode(); bSnapCamera = true; }
	if (!bPaused && !Match->match.done)
	{
		// main.ts frame(): fixed steps, at most eight a frame.
		Accumulator = FMath::Min(Accumulator + DeltaSeconds, .25);
		int32 Steps = 0;
		while (Accumulator >= Crowd::fixed && Steps++ < 8) { StepMatch(PC); Accumulator -= Crowd::fixed; }
	}
	Crowd& C = *Match;
	Draw();

	// Camera (camera.ts / fitCamera) from the engine's focus and body points.
	if (CameraActor->Rig.mode == CameraMode::Orbit) CameraActor->OrbitBy(T.OrbitDrag);
	T.OrbitDrag = 0;
	const Crowd::Focus Focus = C.cameraFocus();
	CameraInputs In;
	In.player = C.position(0);
	In.opponent = Focus.opponent ? *Focus.opponent : C.position(1);
	In.bodyPoints = Focus.points;
	In.crowd = true; In.fighterCount = C.count();
	if (Focus.target >= 0) In.fixedTarget = Focus.target;
	In.arenaRadius = C.limit;
	In.isGround = C.isGround(0);
	In.hasRefereeView = bReferee;
	const Crowd::RefCamera RC = C.refereeCamera();
	In.refereePosition = RC.position; In.refereeFocus = RC.focus;
	In.hasEye = true;
	const BodyPose& Me = C.pose(0);
	if (Me.count("head")) { In.eye.position = Me.at("head").p; In.eye.rotation = Me.at("head").q; }
	In.eye.fallback = (C.position(1) - C.position(0)).flat();
	In.eye.avoid.clear();
	if (C.isGround(0)) {
		const int Other = C.groundPartner(0); In.eye.fallback = (C.fighterPosition(Other) - C.position(0)).flat(); In.eye.hasTarget = true; In.eye.target = C.pose(Other).at("chest").p;
		// CAM-005: the eye stays out of the opponent's hips, belly, chest, head and thighs.
		const BodyPose& OP = C.pose(Other);
		for (const auto& A : std::vector<std::pair<const char*, double>>{{"pelvis", .22}, {"abdomen", .20}, {"chest", .22}, {"head", .16}, {"leftThigh", .12}, {"rightThigh", .12}})
			if (OP.count(A.first)) In.eye.avoid.push_back({OP.at(A.first).p, A.second});
	}
	CameraActor->Apply(DeltaSeconds, bSnapCamera, In);
	bSnapCamera = false;

	// Crowd reaction and sound (main.ts report: audienceReaction, arenaAudio).
	if (CrowdSound)
	{
		AudienceSample Sm; Sm.takedowns = C.arenaTakedowns; for (int K : C.koCount) Sm.knockdowns += K; Sm.health = C.health; Sm.maxHP = C.maxHP;
		const AudienceLevel L = Audience.step(Sm, FMath::Min(.25, double(bPaused ? 0 : DeltaSeconds)));
		CrowdSound->SetCrowd(float(L.energy), !bPaused && !C.match.done);
	}

	// HUD.
	const int J = C.playerTarget;
	T.Health[0] = C.health[0] / C.maxHP[0];
	T.Health[1] = J >= 0 && J < C.count() ? C.health[J] / C.maxHP[J] : 1;
	T.Status = StatusLine();
	T.Message = UTF8_TO_TCHAR(C.last.c_str());
	if (C.match.done) T.Message = TEXT("Match complete");
	T.CameraName = CameraActor->ModeName();
	const double Gap = (C.position(J) - C.position(0)).flat().length();
	T.bKnobGreen = !C.isGround(0) && C.ties[0] < 0 && C.actions[0].mode == "free" && Gap <= CLINCH_ENTRY_RANGE;
	T.KnobHint = C.isGround(0) ? (C.groundTop(0) == 0 ? TEXT("Hold down to advance, up to step back") : TEXT("Hold up to escape"))
		: C.isClinch() ? TEXT("Hold down: takedown \u00B7 tap: let go")
		: T.bKnobGreen ? TEXT("Tap: clinch") : TEXT("Get close to clinch");
}
