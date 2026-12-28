#pragma once
// The crowd's stadium wash (web arena-audio.ts ArenaAudio), rendered by the engine-free
// TTTCCore/TTTCArenaAudio and played as a procedural sound. The match sets the crowd's
// energy each frame from the audience reaction.
#include "CoreMinimal.h"
#include "Components/SynthComponent.h"
#include "TTTCCore/TTTCArenaAudio.h"
#include <atomic>
#include <memory>
#include "TTTCArenaSound.generated.h"

UCLASS()
class TTTCOMBAT_API UTTTCArenaSound : public USynthComponent
{
	GENERATED_BODY()
public:
	// Game thread: energy 0..1, and whether the match is playing (paused or over: silent).
	void SetCrowd(float Energy, bool bActive) { PendingEnergy.store(Energy); bPendingActive.store(bActive); }
	UPROPERTY(EditAnywhere, Category = "TTTC") float Volume = .35f;
protected:
	virtual bool Init(int32& SampleRate) override;
	virtual int32 OnGenerateAudio(float* OutAudio, int32 NumSamples) override;
private:
	std::unique_ptr<tttc::ArenaSound> Sound;
	std::atomic<float> PendingEnergy{0};
	std::atomic<bool> bPendingActive{false};
};
