# Runs by itself each time the Unreal Editor opens this project (Python Editor
# Script Plugin). It makes the two skin materials the fighters' bodies use, once:
#   /Game/TTTC/M_SkinVertexColor  body colours from the vertices (both bodies)
#   /Game/TTTC/M_SkinTextured     the likeness shorts, texture parameter "Base"
# Both are two-sided with roughness .83 / .85, as the web game's materials.
# Nothing else in the project is changed.
import unreal

FOLDER = "/Game/TTTC"


def _make(name, textured):
    path = f"{FOLDER}/{name}"
    if unreal.EditorAssetLibrary.does_asset_exist(path):
        return
    tools = unreal.AssetToolsHelpers.get_asset_tools()
    mat = tools.create_asset(name, FOLDER, unreal.Material, unreal.MaterialFactoryNew())
    lib = unreal.MaterialEditingLibrary
    mat.set_editor_property("two_sided", True)
    if textured:
        tex = lib.create_material_expression(mat, unreal.MaterialExpressionTextureSampleParameter2D, -420, 0)
        tex.set_editor_property("parameter_name", "Base")
        tex.set_editor_property("texture", unreal.load_asset("/Engine/EngineResources/DefaultTexture.DefaultTexture"))
        lib.connect_material_property(tex, "RGB", unreal.MaterialProperty.MP_BASE_COLOR)
    else:
        colour = lib.create_material_expression(mat, unreal.MaterialExpressionVertexColor, -420, 0)
        lib.connect_material_property(colour, "", unreal.MaterialProperty.MP_BASE_COLOR)
    rough = lib.create_material_expression(mat, unreal.MaterialExpressionConstant, -420, 220)
    rough.set_editor_property("r", 0.85 if textured else 0.83)
    lib.connect_material_property(rough, "", unreal.MaterialProperty.MP_ROUGHNESS)
    lib.recompile_material(mat)
    unreal.EditorAssetLibrary.save_asset(path)
    unreal.log(f"TTTC: made {path}")


try:
    _make("M_SkinVertexColor", False)
    _make("M_SkinTextured", True)
except Exception as error:  # the game still runs with the engine's fallback materials
    unreal.log_warning(f"TTTC: skin materials not made: {error}")
