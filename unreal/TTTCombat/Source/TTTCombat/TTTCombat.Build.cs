using UnrealBuildTool;

public class TTTCombat : ModuleRules
{
	public TTTCombat(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		// TTTCCore/ is plain C++17 with no Unreal headers, shared with the desktop test
		// harness in unreal/core-tests so the ported rules are checked against the web game.
		PublicIncludePaths.Add(ModuleDirectory);
		PublicDependencyModuleNames.AddRange(new string[] {
			"Core", "CoreUObject", "Engine", "InputCore", "EnhancedInput",
			"PhysicsCore", "UMG", "Slate", "SlateCore", "Json", "JsonUtilities",
			"ProceduralMeshComponent", "ImageCore", "ImageWrapper", "AudioMixer"
		});
		bEnableExceptions = false;
		// Game/ files use the rules namespace; keep each file on its own.
		bUseUnity = false;
	}
}
