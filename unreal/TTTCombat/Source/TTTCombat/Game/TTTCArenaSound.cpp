#include "TTTCArenaSound.h"

bool UTTTCArenaSound::Init(int32& SampleRate)
{
	NumChannels = 1;
	Sound = std::make_unique<tttc::ArenaSound>(SampleRate > 0 ? SampleRate : 48000);
	return true;
}

int32 UTTTCArenaSound::OnGenerateAudio(float* OutAudio, int32 NumSamples)
{
	if (!Sound) { FMemory::Memzero(OutAudio, NumSamples * sizeof(float)); return NumSamples; }
	Sound->volume = Volume;
	Sound->update(PendingEnergy.load(), bPendingActive.load());
	Sound->render(OutAudio, NumSamples);
	return NumSamples;
}
