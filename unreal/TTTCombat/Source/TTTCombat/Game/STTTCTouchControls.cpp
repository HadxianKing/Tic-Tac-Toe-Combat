#include "STTTCTouchControls.h"
#include "TTTCCore/TTTCActions.h"
#include "Rendering/DrawElements.h"
#include "Styling/CoreStyle.h"
#include "Fonts/SlateFontInfo.h"

namespace
{
	const TCHAR* const ButtonActions[6] = {TEXT("jab"), TEXT("cross"), TEXT("leadHook"), TEXT("rearHook"), TEXT("leadKick"), TEXT("rearKick")};
	const TCHAR* const ButtonLabels[6] = {TEXT("Jab"), TEXT("Cross"), TEXT("L hook"), TEXT("R hook"), TEXT("L kick"), TEXT("R kick")};
	constexpr double KnobTapResolve = 0.300;  // CLN-001: taps resolved after 300 ms
}

void STTTCTouchControls::Construct(const FArguments& InArgs)
{
	State = InArgs._State;
	SetCanTick(true);
}

STTTCTouchControls::FLayout STTTCTouchControls::Layout(const FVector2D& S) const
{
	FLayout L;
	const float U = (float)FMath::Min(S.X, S.Y);
	L.StickRadius = U * .17f;
	L.KnobRadius = L.StickRadius * .38f;
	L.StickCentre = FVector2D(L.StickRadius * 1.35f, S.Y - L.StickRadius * 1.55f);
	const float W = U * .19f, H = U * .12f, Gap = U * .025f;
	for (int32 I = 0; I < 6; I++)
	{
		const int32 Col = I % 2, Row = I / 2;
		const FVector2D Min(S.X - (2 - Col) * (W + Gap), S.Y - (3 - Row) * (H + Gap) - Gap);
		L.Buttons.Add({ButtonActions[I], FBox2D(Min, Min + FVector2D(W, H))});
	}
	const float T = U * .11f;
	L.Camera = FBox2D(FVector2D(S.X - T * 3.3f, Gap * 3), FVector2D(S.X - T * 2.2f - Gap, Gap * 3 + T * .7f));
	L.Reset = FBox2D(FVector2D(S.X - T * 2.2f, Gap * 3), FVector2D(S.X - T * 1.1f - Gap, Gap * 3 + T * .7f));
	L.Pause = FBox2D(FVector2D(S.X - T * 1.1f, Gap * 3), FVector2D(S.X - Gap, Gap * 3 + T * .7f));
	return L;
}

FReply STTTCTouchControls::OnTouchStarted(const FGeometry& Geo, const FPointerEvent& E)
{
	const FVector2D P = Geo.AbsoluteToLocal(E.GetScreenSpacePosition());
	const FLayout L = Layout(Geo.GetLocalSize());
	FFinger F; F.Start = Clock; F.StartPos = F.Last = P;
	const float D = FVector2D::Distance(P, L.StickCentre);
	if (D <= L.KnobRadius * 1.3f) F.Kind = FFinger::Knob;
	else if (D <= L.StickRadius * 1.25f) F.Kind = FFinger::Stick;
	else if (L.Camera.IsInside(P)) { State->bCameraPressed = true; return FReply::Handled(); }
	else if (L.Reset.IsInside(P)) { State->bResetPressed = true; return FReply::Handled(); }
	else if (L.Pause.IsInside(P)) { State->bPausePressed = true; return FReply::Handled(); }
	else
	{
		for (const auto& B : L.Buttons) if (B.Value.IsInside(P)) { F.Kind = FFinger::Button; F.Button = B.Key; }
		if (F.Kind == FFinger::None) F.Kind = FFinger::View;
	}
	Fingers.Add(E.GetPointerIndex(), F);
	return OnTouchMoved(Geo, E).CaptureMouse(SharedThis(this));
}

FReply STTTCTouchControls::OnTouchMoved(const FGeometry& Geo, const FPointerEvent& E)
{
	FFinger* F = Fingers.Find(E.GetPointerIndex());
	if (!F) return FReply::Unhandled();
	const FVector2D P = Geo.AbsoluteToLocal(E.GetScreenSpacePosition());
	const FLayout L = Layout(Geo.GetLocalSize());
	// A thumb that starts on the knob and slides away is steering, not tapping.
	if (F->Kind == FFinger::Knob && FVector2D::Distance(P, F->StartPos) > L.KnobRadius * .6f) F->Kind = FFinger::Stick;
	if (F->Kind == FFinger::Stick)
	{
		const FVector2D V = (P - L.StickCentre) / L.StickRadius;
		State->Stick = V.Size() > 1 ? V.GetSafeNormal() : V;
	}
	if (F->Kind == FFinger::View) State->OrbitDrag += (float)((P.X - F->Last.X) / Geo.GetLocalSize().X) * 4.f;
	F->Last = P;
	return FReply::Handled();
}

FReply STTTCTouchControls::OnTouchEnded(const FGeometry& Geo, const FPointerEvent& E)
{
	FFinger F;
	if (!Fingers.RemoveAndCopyValue(E.GetPointerIndex(), F)) return FReply::Handled().ReleaseMouseCapture();
	if (F.Kind == FFinger::Stick) State->Stick = FVector2D::ZeroVector;
	if (F.Kind == FFinger::Knob) { PendingTaps = FMath::Min(3, PendingTaps + 1); LastTap = Clock; State->Stick = FVector2D::ZeroVector; }
	if (F.Kind == FFinger::Button && !F.bFiredHeld) State->Presses.Add({F.Button, false});
	return Fingers.Num() ? FReply::Handled() : FReply::Handled().ReleaseMouseCapture();
}

void STTTCTouchControls::Tick(const FGeometry& Geo, const double Now, const float Dt)
{
	Clock += Dt;
	LastSize = Geo.GetLocalSize();
	for (auto& It : Fingers)
	{
		FFinger& F = It.Value;
		// PF-21: holding a strike button past HOLD_MS throws the long version straight away.
		if (F.Kind == FFinger::Button && !F.bFiredHeld && Clock - F.Start >= tttc::HOLD_MS / 1000.0) { F.bFiredHeld = true; State->Presses.Add({F.Button, true}); }
	}
	if (PendingTaps > 0 && Clock - LastTap >= KnobTapResolve) { State->KnobTaps = PendingTaps; PendingTaps = 0; }
}

int32 STTTCTouchControls::OnPaint(const FPaintArgs&, const FGeometry& Geo, const FSlateRect&, FSlateWindowElementList& Out, int32 Layer, const FWidgetStyle&, bool) const
{
	const FVector2D S = Geo.GetLocalSize();
	const FLayout L = Layout(S);
	const FSlateFontInfo Font = FCoreStyle::GetDefaultFontStyle("Bold", FMath::RoundToInt((float)FMath::Min(S.X, S.Y) * .032f));
	const FSlateFontInfo Small = FCoreStyle::GetDefaultFontStyle("Regular", FMath::RoundToInt((float)FMath::Min(S.X, S.Y) * .026f));
	auto Rect = [&](const FVector2D& Pos, const FVector2D& Size, const FSlateBrush* Brush, const FLinearColor& C, int32 Lay)
	{
		FSlateDrawElement::MakeBox(Out, Lay, Geo.ToPaintGeometry(FVector2f(Size), FSlateLayoutTransform(FVector2f(Pos))), Brush, ESlateDrawEffect::None, C);
	};
	auto Text = [&](const FVector2D& Pos, const FString& T, const FSlateFontInfo& F, const FLinearColor& C, int32 Lay)
	{
		FSlateDrawElement::MakeText(Out, Lay, Geo.ToPaintGeometry(FVector2f((float)S.X, 40.f), FSlateLayoutTransform(FVector2f(Pos))), T, F, ESlateDrawEffect::None, C);
	};

	// Health bars: you (left) and your target (right).
	const float BarW = (float)S.X * .4f, BarH = (float)S.Y * .012f, Top = (float)S.Y * .05f;
	for (int32 I = 0; I < 2; I++)
	{
		const FVector2D Pos(I == 0 ? S.X * .05 : S.X * .55, Top);
		Rect(Pos, FVector2D(BarW, BarH), &Box, FLinearColor(0, 0, 0, .45f), Layer);
		Rect(Pos, FVector2D(BarW * FMath::Clamp(State->Health[I], 0.f, 1.f), BarH), &Box, I == 0 ? FLinearColor(.85f, .25f, .22f) : FLinearColor(.25f, .45f, .85f), Layer + 1);
	}
	Text(FVector2D(S.X * .05f, Top + BarH * 2), State->Status, Small, FLinearColor::White, Layer + 1);
	if (!State->Message.IsEmpty()) Text(FVector2D(S.X * .05f, Top + BarH * 5), State->Message, Font, FLinearColor(1, .9f, .5f), Layer + 1);

	// Joystick and knob; the knob turns green in clinch range (PF-16), with the load ring (PF-18).
	const float R = L.StickRadius, K = L.KnobRadius;
	Rect(L.StickCentre - FVector2D(R, R), FVector2D(R, R) * 2, &Round, FLinearColor(1, 1, 1, .12f), Layer);
	if (State->bLoadRing)
	{
		const float RingR = R * (1.f + .12f * State->LoadRing);
		Rect(L.StickCentre - FVector2D(RingR, RingR), FVector2D(RingR, RingR) * 2, &Round, FLinearColor(.2f, .9f, .4f, .25f), Layer);
	}
	const FVector2D KnobAt = L.StickCentre + State->Stick * (R - K);
	Rect(KnobAt - FVector2D(K, K), FVector2D(K, K) * 2, &Round, State->bKnobGreen ? FLinearColor(.25f, .85f, .4f, .9f) : FLinearColor(1, 1, 1, .55f), Layer + 1);
	Text(FVector2D(L.StickCentre.X - R, L.StickCentre.Y + R * 1.08f), State->KnobHint, Small, FLinearColor(1, 1, 1, .8f), Layer + 1);

	// Strike buttons.
	for (int32 I = 0; I < L.Buttons.Num(); I++)
	{
		const FBox2D& B = L.Buttons[I].Value;
		bool bDown = false;
		for (const auto& F : Fingers) if (F.Value.Kind == FFinger::Button && F.Value.Button == L.Buttons[I].Key) bDown = true;
		Rect(B.Min, B.GetSize(), &Box, bDown ? FLinearColor(1, 1, 1, .45f) : FLinearColor(1, 1, 1, .18f), Layer);
		Text(B.Min + FVector2D(B.GetSize().X * .14f, B.GetSize().Y * .28f), ButtonLabels[I], Font, FLinearColor::White, Layer + 1);
	}
	// Camera, reset and pause.
	const FBox2D Tops[3] = {L.Camera, L.Reset, L.Pause};
	const FString TopText[3] = {State->CameraName.IsEmpty() ? FString(TEXT("Camera")) : State->CameraName, TEXT("Reset"), TEXT("Pause")};
	for (int32 I = 0; I < 3; I++)
	{
		Rect(Tops[I].Min, Tops[I].GetSize(), &Box, FLinearColor(0, 0, 0, .35f), Layer);
		Text(Tops[I].Min + FVector2D(6, Tops[I].GetSize().Y * .22f), TopText[I], Small, FLinearColor::White, Layer + 1);
	}
	return Layer + 2;
}
