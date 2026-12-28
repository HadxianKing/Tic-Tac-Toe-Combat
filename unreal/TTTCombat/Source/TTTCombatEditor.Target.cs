using UnrealBuildTool;

public class TTTCombatEditorTarget : TargetRules
{
	public TTTCombatEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("TTTCombat");
	}
}
