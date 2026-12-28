#include "TTTCGameMode.h"
#include "TTTCombat.h"
#include "TTTCFighter.h"
#include "TTTCArenaActor.h"
#include "TTTCCameraActor.h"
#include "TTTCPlayerController.h"
#include "TTTCConvert.h"
#include "TTTCCore/TTTCActions.h"
#include "TTTCCore/TTTCCamera.h"
#include "TTTCCore/TTTCBodyVolumes.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "UObject/ConstructorHelpers.h"

using namespace tttc;

namespace
{
	constexpr double DT = 1.0 / 120.0;  // core.ts DT
	const FLinearColor Red(.72f, .29f, .27f), Blue(.27f, .48f, .72f);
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
	BuildMatch();
}

void ATTTCGameMode::ClearMatch()
{
	for (ATTTCFighter* F : Fighters) if (F) F->Destroy();
	Fighters.Reset();
	if (Arena) Arena->Destroy();
	if (RefereeActor) RefereeActor->Destroy();
}

void ATTTCGameMode::BuildMatch()
{
	ClearMatch();
	UWorld* W = GetWorld();
	Radius = arenaRadius(ArenaSize == TEXT("small") ? tttc::ArenaSize::Small : ArenaSize == TEXT("large") ? tttc::ArenaSize::Large : tttc::ArenaSize::Medium);
	Arena = W->SpawnActor<ATTTCArenaActor>();
	Arena->Build(Radius);
	// core.ts: Red at x = -1.35 facing Blue at x = +1.35.
	for (int32 I = 0; I < 2; I++)
	{
		ATTTCFighter* F = W->SpawnActor<ATTTCFighter>();
		F->Build(Ragdoll, I, Vec3(I == 0 ? -1.35 : 1.35, 0, 0), I == 0 ? 0 : kPi, I == 0 ? Red : Blue);
		// The player's own fighter wears the likeness body; the opponent the anatomy body.
		if (bSkins) F->SetupSkin(I == 0 ? ETTTCSkinBody::Likeness : ETTTCSkinBody::Anatomy);
		Fighters.Add(F);
	}
	if (bReferee && CylinderMesh)
	{
		RefereeActor = W->SpawnActor<AActor>();
		UStaticMeshComponent* M = NewObject<UStaticMeshComponent>(RefereeActor, TEXT("Referee"));
		M->SetStaticMesh(CylinderMesh);
		M->SetCollisionEnabled(ECollisionEnabled::NoCollision);
		M->SetWorldScale3D(FVector(.42, .42, 1.8));
		RefereeActor->SetRootComponent(M);
		M->RegisterComponent();
	}
	if (!CameraActor) CameraActor = W->SpawnActor<ATTTCCameraActor>();
	if (APlayerController* PC = W->GetFirstPlayerController()) PC->SetViewTarget(CameraActor);
	Grapple = tttc::Grapple();
	Match = std::make_unique<ArenaMatch>(2, Lives, false);
	Referee = RefereePolicy();
	Health = PracticeHealth();
	bSnapCamera = true;
	Accumulator = 0;
	Rise[0] = FRise(); Rise[1] = FRise(); bWasGround = false;
	Opponent = ProfileOpponent(TCHAR_TO_UTF8(*OpponentStyle)); Ticks = 0; Clock = 0; AutoClinchCooldown = 0;
	Gestures.clear(); ComboQueue.clear(); NowMs = 0; Grips = GripBook(2); bAiGripChosen = false;
}

FString ATTTCGameMode::StatusLine() const
{
	if (!Grapple.active())
	{
		const std::string& M = Fighters[0]->Actions.mode;
		if (M == "clinch")
		{
			const GripBook::Resolution R = Grips.resolution(0, 1);
			return FString::Printf(TEXT("Clinch \u00B7 %s grip"), UTF8_TO_TCHAR(R.grip.c_str()));
		}
		return M == "entering" ? TEXT("Entering the clinch") : TEXT("Standing");
	}
	static const TMap<FString, FString> Names = {{TEXT("half-guard"), TEXT("Half guard")}, {TEXT("turtle"), TEXT("Turtle")}, {TEXT("one-knee"), TEXT("One knee")},
		{TEXT("rear-body-lock"), TEXT("Rear body lock")}, {TEXT("mount"), TEXT("Mount")}, {TEXT("knee-on-belly"), TEXT("Knee on belly")}, {TEXT("back-control"), TEXT("Back control")}};
	const FString Pos = UTF8_TO_TCHAR(Grapple.position().c_str());
	FString Line = Names.Contains(Pos) ? Names[Pos] : Pos;
	// PF-08: half guard names the trapped leg (GRP-011: side 1 = left).
	if (Pos == TEXT("half-guard")) Line += Grapple.side == 1 ? TEXT(" (left leg trapped)") : TEXT(" (right leg trapped)");
	Line += Grapple.top == 0 ? TEXT(" \u00B7 you are on top") : TEXT(" \u00B7 you are underneath");
	return Line;
}

void ATTTCGameMode::StepRules(double Dt, ATTTCPlayerController* PC)
{
	FTTTCTouchState& T = *PC->Touch;
	ATTTCFighter& Me = *Fighters[0];
	ATTTCFighter& Opp = *Fighters[1];
	const Vec3 P0 = Me.PelvisWeb(), P1 = Opp.PelvisWeb();
	const double Gap = (P1 - P0).flat().length();
	const bool bGround = Grapple.active();

	// Player stick: dead zone, gesture, then screen-relative movement (camera.ts).
	const Stick S = stickVector(T.Stick.X, T.Stick.Y);
	const std::string Gesture = stickGesture(S.x, S.z);
	const FVector CamBack = -CameraActor->GetActorForwardVector();
	const Vec3 Back = TTTCConvert::DirFromUE(CamBack);
	const double ViewYaw = std::atan2(Back.x, Back.z);
	const bool bTied = Me.Actions.mode == "clinch";
	Input2 Move{0, 0};
	if (!bGround) Move = combatMovement({S.x, S.z}, P0, P1, bTied, ViewYaw);

	// Strike buttons and knob taps.
	const int Toward = sideForView(combatAzimuth(P0, P1), ViewYaw);
	NowMs += Dt * 1000.0;
	Gestures.update(S.x, S.z, NowMs);
	for (const FTTTCTouchState::FPress& Pr : T.Presses)
	{
		const std::string Action = TCHAR_TO_UTF8(*Pr.Action);
		// PF-50: a stick gesture finished with a button runs its combo's strikes in order.
		if (const Combo* M = Gestures.match(Action, NowMs, Combos, Toward))
		{
			ComboQueue.clear();
			const ComboContext Ctx{bGround, Grapple.top == 0, bTied, Me.Actions.close, Gap};
			for (const std::string& St : M->steps)
				if (planComboStep(St, Ctx) == "strike" && sequenceStrikeAllowed(St, Me.Actions.mode, bGround, Grapple.canStrike(0))) ComboQueue.push_back(St);
			Me.Actions.last = M->name;
			if (!ComboQueue.empty()) { Me.Actions.requestStrike(ComboQueue.front()); ComboQueue.erase(ComboQueue.begin()); }
			Gestures.clear();
			continue;
		}
		Me.Actions.press(Action, attackGesture(S.x, S.z, Toward), Pr.bHeld);
	}
	T.Presses.Reset();
	if (!ComboQueue.empty() && Me.Actions.punch.empty()) { Me.Actions.requestStrike(ComboQueue.front()); ComboQueue.erase(ComboQueue.begin()); }
	const bool bClinchReady = !bGround && Me.Actions.mode == "free" && Gap <= CLINCH_ENTRY_RANGE;
	if (T.KnobTaps)
	{
		// PF-16: one tap clinches when the knob is green; two taps let go; three open the
		// ground choice (stand-in: switch the favourite between mount and knee on belly).
		if (T.KnobTaps == 1 && bClinchReady) Me.Actions.press("clinch");
		else if (T.KnobTaps == 2 && Me.Actions.mode == "clinch") { Me.Actions.press("clinch"); Me.Actions.press("clinch"); }
		else if (T.KnobTaps == 3) Grapple.setAdvanced(Grapple.advanced == AdvancedGround::Mount ? AdvancedGround::KneeOnBelly : AdvancedGround::Mount);
		T.KnobTaps = 0;
	}

	// Opponent: the web duel's profile behaviour (profiles.ts / core.ts), and the ground rules.
	Clock = Ticks * Dt; Ticks++;
	AutoClinchCooldown = FMath::Max(0.0, AutoClinchCooldown - Dt);
	std::array<IntentFlags, 2> In;
	In[0].down = Gesture == "down"; In[0].up = Gesture == "up"; In[0].striking = !Me.Actions.punch.empty();
	Vec3 AiMove;
	if (!bGround)
	{
		OpponentView V;
		V.clock = Clock; V.gap = Gap; V.delta = (P1 - P0).flat().normalized();
		V.health[0] = Health.health[0]; V.health[1] = Health.health[1]; V.maxHP[0] = Health.maxHP[0]; V.maxHP[1] = Health.maxHP[1];
		V.bothStanding = !Health.grounded[0] && !Health.grounded[1] && !Rise[0].bActive && !Rise[1].bActive;
		V.autoClinchCooldown = AutoClinchCooldown;
		const OpponentDecision D = Opponent.standing(Dt, V, Me.Actions, Opp.Actions);
		if (D.enterClinch) { Me.Actions.press("clinch"); Me.Actions.last = "Blue initiates collar tie"; }
		if (D.startExit) { Me.Actions.mode = "exiting"; Me.Actions.modeTime = 0; }
		In[1] = D.intent;
		AiMove = D.move;
		OpponentLabel = UTF8_TO_TCHAR(D.label.c_str());
		Me.Actions.update(Dt, Gap, V.bothStanding, true, D.pressure);
	}
	else
	{
		// core.ts groundStep: both keep their strikes; the clinch state waits at range 1.5.
		Me.Actions.update(Dt, 1.5, true);
		In[1] = Opponent.ground(Dt, Ticks, Grapple.top == 1, Opp.Actions);
		In[0].striking = !Me.Actions.punch.empty();
		OpponentLabel = Grapple.top == 1 ? TEXT("Working from the top") : TEXT("Trying to escape");
	}
	if (bGround && Grapple.bottom() == 0 && Gesture == "guard")
	{
		const GroundMotion GM = groundMotionIntent(S.x, S.z, P1.x - P0.x, P1.z - P0.z, false, Gesture, In[0].striking, Grapple.position());
		In[0].groundDefense = GM.defense;
	}
	if (!bGround)
	{
		const bool bTie = bTied;
		const bool bCloseTie = bTie && Me.Actions.clinchRange == "close" && !Me.Actions.extending;
		// Grips (grips.ts): the opponent takes its style's grip; the takedown defence windows follow them.
		if (bTie && !bAiGripChosen) { Grips.choose(1, styleGrip(TCHAR_TO_UTF8(*OpponentStyle))); bAiGripChosen = true; }
		if (Me.Actions.mode == "free") { bAiGripChosen = false; Grips.reset(1); }
		const std::array<double, 2> Windows{Grips.retreat(1, 0), Grips.retreat(0, 1)};
		if (Grapple.updateStanding(Dt, bCloseTie, In, bTie, Windows)) { Me.Actions = tttc::Actions(); Opp.Actions = tttc::Actions(); }
		T.bLoadRing = bTie && In[0].down; T.LoadRing = (float)FMath::Min(1.0, Grapple.shot[0] / TAKEDOWN_SECONDS);
	}
	else
	{
		if (Grapple.updateGround(Dt, In, bDamageThisStep)) { Me.Actions = tttc::Actions(); Opp.Actions = tttc::Actions(); AutoClinchCooldown = 2; }
		T.bLoadRing = Grapple.bottom() == 0 && In[0].up; T.LoadRing = (float)FMath::Min(1.0, Grapple.progress / ESCAPE_SECONDS);
	}
	bDamageThisStep = false;
	StepGroundPoses();

	// Drive both fighters (a fighter in a ground position follows its pose instead).
	Vec3 StrikeBefore[2]; FName StrikePart[2];
	for (int32 I = 0; I < 2; I++) { StrikePart[I] = Fighters[I]->StrikingPart(); StrikeBefore[I] = Fighters[I]->PartWeb(StrikePart[I]); }
	for (int32 I = 0; I < 2; I++)
	{
		ATTTCFighter& F = *Fighters[I];
		ATTTCFighter& O = *Fighters[1 - I];
		FTTTCDriveInput D;
		D.OpponentPelvis = O.PelvisWeb();
		D.OpponentHead = O.PartWeb(TEXT("head"));
		D.OpponentChest = O.PartWeb(TEXT("chest"));
		D.ArenaLimit = Radius;
		D.bGrounded = Grapple.active();
		D.Move = I == 0 ? Vec3(Move.x, 0, Move.z) : AiMove;
		if (D.bGrounded) D.Move = Vec3();
		F.Drive((float)Dt, D);
	}

	// Standing strikes land by swept contact on the other fighter's head and chest (core.ts
	// impact()), as on the ground: the standing blocks are kinematic, as in the web game.
	if (!Grapple.active())
		for (int32 I = 0; I < 2; I++)
		{
			ATTTCFighter& F = *Fighters[I];
			const tttc::Actions& A = F.Actions;
			if (A.punch.empty() || StrikePart[I] == NAME_None || F.bKnockedDown || F.bPosed) continue;
			const double Phase = A.time / A.duration();
			if (Phase <= .25 || Phase >= .78) continue;
			const ATTTCFighter& O = *Fighters[1 - I];
			if (O.bKnockedDown) continue;
			const std::vector<ContactTarget> Targets{{"head", O.PartWeb(TEXT("head")), .13}, {"body", O.PartWeb(TEXT("chest")), .17}};
			const Contact C = sweptContact({StrikeBefore[I], Targets}, {F.PartWeb(StrikePart[I]), Targets}, .06);
			if (C.hit && Health.land(I, A.count, C.zone, baseStrikeDamage(A.punch))) bDamageThisStep = true;
		}

	// Strikes that touched: practice health (impact.ts) with the ground damage scale.
	for (int32 I = 0; I < 2; I++)
	{
		ATTTCFighter& F = *Fighters[I];
		for (const ATTTCFighter::FStrikeContact& C : F.PendingContacts)
		{
			const FString Target = C.Target.ToString();
			const std::string Zone = Target.Contains(TEXT("head")) || Target.Contains(TEXT("neck")) ? "head" : "body";
			const double Amount = baseStrikeDamage(F.Actions.punch) * (Grapple.active() ? Grapple.damageScale(I) : 1.0);
			if (Health.land(I, F.Actions.count, Zone, Amount))
			{
				bDamageThisStep = true;
				if (Grapple.active() && I == Grapple.top) Grapple.noteBottomHit();
			}
		}
		F.PendingContacts.Reset();
	}
	StepRises(Dt);
	Health.tick(Dt);
	for (int32 I = 0; I < 2; I++)
	{
		ATTTCFighter& F = *Fighters[I];
		if (Health.grounded[I] && !F.bKnockedDown) { F.SetKnockedDown(true); Match->down(I, 1 - I); Grapple.reset(); }
		else if (F.bKnockedDown && !Rise[I].bActive && Health.canRise(I))
		{
			// core.ts: rise toward the opponent from where the body lies.
			const Vec3 Dir = (Fighters[1 - I]->PelvisWeb() - F.PelvisWeb()).flat();
			StartRise(I, F.PelvisWeb(), Dir.lengthSq() > 1e-6 ? Dir.normalized() : Vec3(1, 0, 0));
			Rise[I].bFromKnockdown = true;
		}
	}

	// Referee (arena-rules.ts), kept out of the camera's line (REF-001).
	if (RefereeActor)
	{
		Referee.view = TTTCConvert::FromUE(CameraActor->GetActorLocation()).flat();
		Referee.update(Dt, {P0, P1}, {Health.grounded[0], Health.grounded[1]}, Radius);
		RefereeActor->SetActorLocation(TTTCConvert::ToUE(Referee.position) + FVector(0, 0, 90));
	}
}

void ATTTCGameMode::StartRise(int32 I, const Vec3& StandAt, const Vec3& FacingDir)
{
	ATTTCFighter& F = *Fighters[I];
	FRise& R = Rise[I];
	R = FRise();
	R.bActive = true;
	R.Start = F.CapturePoseWeb();
	const double Yaw = std::atan2(-FacingDir.z, FacingDir.x);
	R.Frames = recoveryFrames(F.StandingPoseWeb(StandAt, Yaw), FacingDir);
	F.FollowPose(R.Start);
}

void ATTTCGameMode::StepRises(double Dt)
{
	for (int32 I = 0; I < 2; I++)
	{
		FRise& R = Rise[I];
		if (!R.bActive) continue;
		ATTTCFighter& F = *Fighters[I];
		R.Elapsed = FMath::Min(GET_UP_DURATION, R.Elapsed + Dt);
		F.FollowPose(recoveryPose(R.Start, R.Frames, R.Elapsed));
		if (R.Elapsed < GET_UP_DURATION - 1e-8) continue;
		R.bActive = false;
		F.ReleasePose();
		if (R.bFromKnockdown) { Health.ready(I); F.SetKnockedDown(false); }
	}
}

void ATTTCGameMode::StepGroundPoses()
{
	const bool bGround = Grapple.active();
	if (!bGround)
	{
		if (bWasGround)
		{
			if (Grapple.last == "Turn into close clinch" || Health.grounded[0] || Health.grounded[1])
				for (ATTTCFighter* F : Fighters) F->ReleasePose();
			else
				// core.ts startRefBreak: both stand up, the top fighter behind the anchor, the bottom in front.
				for (int32 I = 0; I < 2; I++)
				{
					const bool bTop = I == LastTop;
					StartRise(I, GroundAnchor + GroundForward * (bTop ? -.45 : .45), bTop ? GroundForward : -GroundForward);
				}
		}
		bWasGround = false;
		return;
	}
	if (!bWasGround)
	{
		for (int32 I = 0; I < 2; I++) { GroundBase[I] = Fighters[I]->CapturePoseWeb(); GroundStart[I] = GroundBase[I]; }
		GroundAnchor = (Fighters[0]->PelvisWeb() + Fighters[1]->PelvisWeb()) * .5;
		GroundForward = (Fighters[Grapple.bottom()]->PelvisWeb() - Fighters[Grapple.top]->PelvisWeb()).flat();
		GroundForward = GroundForward.lengthSq() > 1e-8 ? GroundForward.normalized() : Vec3(1, 0, 0);
	}
	else if (Grapple.top != LastTop) { GroundForward = -GroundForward; for (int32 I = 0; I < 2; I++) GroundStart[I] = Fighters[I]->CapturePoseWeb(); }
	else if (Grapple.stage != LastStage) for (int32 I = 0; I < 2; I++) GroundStart[I] = Fighters[I]->CapturePoseWeb();
	bWasGround = true; LastTop = Grapple.top; LastStage = Grapple.stage;

	const bool bKnee = Grapple.advanced == AdvancedGround::KneeOnBelly;
	BodyPose Goals[2];
	for (int32 I = 0; I < 2; I++) Goals[I] = grapplePose(GroundBase[I], GroundAnchor, GroundForward, Grapple.stage, I == Grapple.top, 0, 0, nullptr, 0, bKnee, Grapple.side);
	BodyPose Poses[2]; Vec3 Before[2]; FName Striker[2]; double Strike[2];
	for (int32 I = 0; I < 2; I++)
	{
		ATTTCFighter& F = *Fighters[I];
		const tttc::Actions& A = F.Actions;
		Strike[I] = !A.punch.empty() && Grapple.canStrike(I) ? A.envelope() : 0;
		const bool bLead = A.punch == "jab" || A.punch == "hook" || A.punch == "shortPunch" || A.punch.rfind("lead", 0) == 0;
		const bool bElbow = A.punch.find("Elbow") != std::string::npos && Grapple.stage == 4 && !bKnee;
		Striker[I] = F.StrikingPart();
		Before[I] = F.PartWeb(Striker[I]);
		const BodyPose Pose = grapplePose(GroundBase[I], GroundAnchor, GroundForward, Grapple.stage, I == Grapple.top, Strike[I], bLead ? 0 : 1, &Goals[1 - I], 0, bKnee, Grapple.side, bElbow);
		Poses[I] = blendPose(GroundStart[I], Pose, Grapple.transition);
	}
	// VOL-002 / CAGE-001: the pair stays inside the cage and no limb goes into the other body.
	std::vector<BodyPose*> Pair{&Poses[0], &Poses[1]};
	keepInsideCage(Pair, GroundAnchor, Radius - .02);
	settlePair(Poses[0], Poses[1], GroundForward);
	for (int32 I = 0; I < 2; I++) Fighters[I]->FollowPose(Poses[I]);
	for (int32 I = 0; I < 2; I++)
	{
		// Ground strikes land by swept contact on the other fighter's head and chest (core.ts impact()).
		const ATTTCFighter& F = *Fighters[I];
		const tttc::Actions& A = F.Actions;
		const double Phase = A.punch.empty() ? 0 : A.time / A.duration();
		if (Strike[I] > 0 && Striker[I] != NAME_None && Phase > .25 && Phase < .78)
		{
			const ATTTCFighter& O = *Fighters[1 - I];
			const std::vector<ContactTarget> T{{"head", O.PartWeb(TEXT("head")), .13}, {"body", O.PartWeb(TEXT("chest")), .17}};
			const Contact C = sweptContact({Before[I], T}, {F.PartWeb(Striker[I]), T}, .06);
			if (C.hit && Health.land(I, A.count, C.zone, baseStrikeDamage(A.punch) * Grapple.damageScale(I)))
			{
				bDamageThisStep = true;
				if (I == Grapple.top) Grapple.noteBottomHit();
			}
		}
	}
}

void ATTTCGameMode::Tick(float DeltaSeconds)
{
	Super::Tick(DeltaSeconds);
	ATTTCPlayerController* PC = Cast<ATTTCPlayerController>(GetWorld()->GetFirstPlayerController());
	if (!PC || Fighters.Num() < 2 || !CameraActor) return;
	FTTTCTouchState& T = *PC->Touch;
	if (T.bResetPressed) { T.bResetPressed = false; BuildMatch(); return; }
	if (T.bPausePressed) { T.bPausePressed = false; bPaused = !bPaused; GetWorld()->GetFirstPlayerController()->SetPause(bPaused); }
	if (T.bCameraPressed) { T.bCameraPressed = false; CameraActor->NextMode(); bSnapCamera = true; }
	if (!bPaused)
	{
		Accumulator = FMath::Min(Accumulator + DeltaSeconds, .25);
		while (Accumulator >= DT) { StepRules(DT, PC); Accumulator -= DT; }
	}
	// Skin bodies follow the blocks once per frame (the web game syncs them per render).
	for (ATTTCFighter* F : Fighters) F->UpdateSkin(GetWorld()->GetTimeSeconds(), Grapple.active());

	// Camera (camera.ts / fitCamera) from the fighters' blocks.
	if (CameraActor->Rig.mode == CameraMode::Orbit) CameraActor->OrbitBy(T.OrbitDrag);
	T.OrbitDrag = 0;
	CameraInputs In;
	In.player = Fighters[0]->PelvisWeb();
	In.opponent = Fighters[1]->PelvisWeb();
	for (ATTTCFighter* F : Fighters) F->BodyPointsWeb(In.bodyPoints);
	In.arenaRadius = Radius;
	In.isGround = Grapple.active();
	In.hasRefereeView = RefereeActor != nullptr;
	In.refereePosition = Referee.position;
	In.refereeFocus = (In.player + In.opponent) * .5;
	In.hasEye = true;
	In.eye.position = Fighters[0]->PartWeb(TEXT("head"));
	In.eye.rotation = Fighters[0]->PartRotationWeb(TEXT("head"));
	In.eye.fallback = (In.opponent - In.player).flat();
	if (Grapple.active()) { In.eye.hasTarget = true; In.eye.target = Fighters[1]->PartWeb(TEXT("chest")); }
	CameraActor->Apply(DeltaSeconds, bSnapCamera, In);
	bSnapCamera = false;

	// HUD.
	T.Health[0] = Health.health[0] / Health.maxHP[0];
	T.Health[1] = Health.health[1] / Health.maxHP[1];
	T.Status = StatusLine() + TEXT(" \u00B7 Opponent: ") + OpponentLabel;
	T.Message = UTF8_TO_TCHAR(Health.last.c_str());
	for (int32 I = 0; I < 2; I++) if (Rise[I].bActive) T.Message = FString(I == 0 ? TEXT("You: ") : TEXT("Opponent: ")) + UTF8_TO_TCHAR(recoveryStage(Rise[I].Elapsed));
	T.CameraName = CameraActor->ModeName();
	const double Gap = (In.opponent - In.player).flat().length();
	T.bKnobGreen = !Grapple.active() && Fighters[0]->Actions.mode == "free" && Gap <= CLINCH_ENTRY_RANGE;
	T.KnobHint = Grapple.active() ? (Grapple.top == 0 ? TEXT("Hold down to advance, up to step back") : TEXT("Hold up to escape"))
		: Fighters[0]->Actions.mode == "clinch" ? TEXT("Hold down: takedown \u00B7 two taps: let go")
		: T.bKnobGreen ? TEXT("Tap: clinch") : TEXT("Get close to clinch");
}
