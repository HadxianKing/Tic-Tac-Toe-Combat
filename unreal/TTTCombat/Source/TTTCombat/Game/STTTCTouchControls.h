#pragma once
// The phone controls, drawn and handled natively (no web view): joystick with dead zone
// and the clinch knob (PF-15..PF-18), the six strike buttons with hold for the long
// versions (PF-19..PF-21), camera and reset buttons (PF-10, PF-11), and the HUD lines
// (health bars, status line, knob hint; PF-07, PF-08, PF-17).
#include "CoreMinimal.h"
#include "Widgets/SLeafWidget.h"
#include "Widgets/DeclarativeSyntaxSupport.h"
#include "Brushes/SlateRoundedBoxBrush.h"
#include "InputCoreTypes.h"

struct FTTTCTouchState
{
	// Joystick, screen axes: x right, z down (the web stick's y), -1..1 before the dead zone.
	FVector2D Stick = FVector2D::ZeroVector;
	struct FPress { FString Action; bool bHeld; };
	TArray<FPress> Presses;     // strike buttons released or held past HOLD_MS
	int32 KnobTaps = 0;         // resolved tap count (1, 2 or 3) waiting for the game
	bool bCameraPressed = false, bResetPressed = false, bPausePressed = false;
	float OrbitDrag = 0;        // horizontal drag on the view, for the orbit camera

	// Written by the game for the HUD.
	float Health[2] = {1, 1};
	FString Status, KnobHint, CameraName, Message;
	bool bKnobGreen = false, bLoadRing = false; float LoadRing = 0;
};

class STTTCTouchControls : public SLeafWidget
{
public:
	SLATE_BEGIN_ARGS(STTTCTouchControls) {}
		SLATE_ARGUMENT(TSharedPtr<FTTTCTouchState>, State)
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);
	virtual FVector2D ComputeDesiredSize(float) const override { return FVector2D(100, 100); }
	virtual int32 OnPaint(const FPaintArgs& Args, const FGeometry& Geo, const FSlateRect& Cull, FSlateWindowElementList& Out, int32 Layer, const FWidgetStyle& Style, bool bParentEnabled) const override;
	virtual FReply OnTouchStarted(const FGeometry& Geo, const FPointerEvent& E) override;
	virtual FReply OnTouchMoved(const FGeometry& Geo, const FPointerEvent& E) override;
	virtual FReply OnTouchEnded(const FGeometry& Geo, const FPointerEvent& E) override;
	// The editor's mouse acts as one finger.
	virtual FReply OnMouseButtonDown(const FGeometry& Geo, const FPointerEvent& E) override { return OnTouchStarted(Geo, E); }
	virtual FReply OnMouseMove(const FGeometry& Geo, const FPointerEvent& E) override { return E.IsMouseButtonDown(EKeys::LeftMouseButton) ? OnTouchMoved(Geo, E) : FReply::Unhandled(); }
	virtual FReply OnMouseButtonUp(const FGeometry& Geo, const FPointerEvent& E) override { return OnTouchEnded(Geo, E); }
	virtual void Tick(const FGeometry& Geo, const double Now, const float Dt) override;

private:
	struct FLayout { FVector2D StickCentre; float StickRadius, KnobRadius; TArray<TPair<FString, FBox2D>> Buttons; FBox2D Camera, Reset, Pause; };
	FLayout Layout(const FVector2D& Size) const;
	struct FFinger { enum EKind { None, Stick, Knob, Button, View } Kind = None; FString Button; double Start = 0; FVector2D StartPos, Last; bool bFiredHeld = false; };
	TMap<uint32, FFinger> Fingers;
	TSharedPtr<FTTTCTouchState> State;
	FSlateRoundedBoxBrush Round{FLinearColor::White, 999.f};
	FSlateRoundedBoxBrush Box{FLinearColor::White, 10.f};
	int32 PendingTaps = 0; double LastTap = -1;
	FVector2D LastSize = FVector2D(400, 800);
	double Clock = 0;
};
