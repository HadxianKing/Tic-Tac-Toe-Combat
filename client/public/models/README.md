# 3D Models Directory

Place your Soldier.glb file here.

## Required Model

**Soldier.glb** - A 3D character model with the following embedded animations:
- Idle - Standing idle animation
- Walk - Walking animation
- Run - Running animation  
- TPose - T-pose reference animation

## Where to Get Models

You can download free 3D character models with animations from:

1. **Mixamo** (https://www.mixamo.com/)
   - Free Adobe service with hundreds of characters and animations
   - Recommended: Download a character model and select animations: Idle, Walking, Running
   - Export as FBX, then convert to GLB using online converters or Blender

2. **Sketchfab** (https://sketchfab.com/)
   - Search for "rigged character" or "animated character"
   - Filter by "Downloadable" and look for models with animations
   - Many models available under Creative Commons licenses

3. **Ready Player Me** (https://readyplayer.me/)
   - Create custom avatars
   - Export as GLB with animations

## Converting to GLB

If you have an FBX or other format:
- Use Blender (free) to import and export as GLB
- Use online converters like:
  - https://products.aspose.app/3d/conversion/fbx-to-glb
  - https://imagetostl.com/convert/file/fbx/to/glb

## File Placement

Once you have your Soldier.glb file with the required animations, place it at:
```
client/public/models/Soldier.glb
```

The application will automatically load it from this location.
