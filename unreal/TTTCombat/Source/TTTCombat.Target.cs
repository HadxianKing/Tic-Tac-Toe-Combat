using UnrealBuildTool;

public class TTTCombatTarget : TargetRules
{
	public TTTCombatTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("TTTCombat");
	}
}
