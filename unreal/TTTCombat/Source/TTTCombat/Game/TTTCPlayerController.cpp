#include "TTTCPlayerController.h"
#include "Engine/GameViewportClient.h"
#include "Engine/LocalPlayer.h"
#include "Widgets/SWeakWidget.h"

void ATTTCPlayerController::BeginPlay()
{
	Super::BeginPlay();
	if (!IsLocalController() || !GetWorld() || !GetWorld()->GetGameViewport()) return;
	SAssignNew(Controls, STTTCTouchControls).State(Touch);
	GetWorld()->GetGameViewport()->AddViewportWidgetContent(Controls.ToSharedRef(), 10);
	bShowMouseCursor = true;
	SetInputMode(FInputModeGameAndUI().SetHideCursorDuringCapture(false));
}

void ATTTCPlayerController::EndPlay(const EEndPlayReason::Type Reason)
{
	if (Controls.IsValid() && GetWorld() && GetWorld()->GetGameViewport())
		GetWorld()->GetGameViewport()->RemoveViewportWidgetContent(Controls.ToSharedRef());
	Super::EndPlay(Reason);
}
