// Canonical physical segment dimensions preserved from the existing rigs.
// Normal duel and crowd share RFC; Rapier remains a diagnostic adapter.
export const RIG_LENGTHS={cannon:[.35,.31,.42,.40],rapier:[.36,.34,.51,.50]} as const;
export const CANONICAL_BODY_PARTS={hips:'pelvis',spine:'abdomen',chest:'chest',neck:'neck',head:'head',leftUpperArm:'leftUpperArm',leftLowerArm:'leftForearm',leftHand:'leftGlove',rightUpperArm:'rightUpperArm',rightLowerArm:'rightForearm',rightHand:'rightGlove',leftUpperLeg:'leftThigh',leftLowerLeg:'leftShin',leftFoot:'leftFoot',rightUpperLeg:'rightThigh',rightLowerLeg:'rightShin',rightFoot:'rightFoot'} as const;
export const RIG_SIDES=['left','right'] as const;
