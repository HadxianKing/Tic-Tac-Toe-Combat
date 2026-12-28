#pragma once
#include "CoreMinimal.h"
#include "GameFramework/PlayerController.h"
#include "STTTCTouchControls.h"
#include "TTTCPlayerController.generated.h"

UCLASS()
class TTTCOMBAT_API ATTTCPlayerController : public APlayerController
{
	GENERATED_BODY()
public:
	TSharedPtr<FTTTCTouchState> Touch = MakeShared<FTTTCTouchState>();
protected:
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
private:
	TSharedPtr<STTTCTouchControls> Controls;
};
