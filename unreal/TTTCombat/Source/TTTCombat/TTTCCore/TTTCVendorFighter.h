#pragma once
// Port of the standing fighter the web game uses (vendor RagdollFighter.js and
// MMAStrikerStyle.js, MIT, with StaminaSystem.js): the fighter's state machine,
// footwork, facing, jumping and stamina, and the 17-block pose it computes each
// step. In the web game this pose is authoritative: the physics blocks are moved
// to it kinematically (applyKinematicTransforms), and Cannon only resolves hits.
// Knockouts, the passive ragdoll and the get-up blend are handled by the game
// (recovery.ts, TTTCRecovery) and are not part of this class. Web axes.
#include "TTTCGrapplePoses.h"  // BodyPose
#include <optional>
#include <string>

namespace tttc {

struct StaminaSystem {
	double baseMax = 120, costMultiplier = 1, regenMultiplier = 1, maxStamina = 120, current = 120, minCapFloor = 102, regenDelay = 0, baseRegenRate = 28;
	StaminaSystem() = default;
	StaminaSystem(double baseMaxIn, double costMul, double regenMul, double minFloor);
	bool canThrow() const { return current >= 1.0; }
	double consumeStrike(const std::string& type);
	void consumeAction(double cost, double delay);
	void applyBodyTrauma(double damage);
	void update(double delta, bool isMoving, bool isSprinting, bool isBlocking);
	double fatigueSpeedMultiplier() const { return current >= 18 ? 1.0 : 0.92 + (current / 18) * 0.08; }
	double fatigueDamageMultiplier() const;
	void reset() { maxStamina = baseMax; current = baseMax; regenDelay = 0; }
};

// Strike names are the vendor's: JAB CROSS HOOK UPPERCUT OVERHAND HEADKICK BODYKICK LOWKICK TEEP.
class VendorFighter {
public:
	explicit VendorFighter(bool isPlayer = true, double startX = 0, double startZ = 0, double statSpeed = 90, double statChin = 90, double statStamina = 90, bool southpaw = false);

	// Commands, as RagdollFighter's.
	void move(double dirX, double dirZ, bool isSprint = false);
	void jump();
	void crouch(bool isCrouching = true);
	void setBlocking(bool isBlocking);
	void slip(double direction, const std::string& type = "LATERAL");  // type LATERAL, BACK or DOWN
	void slipBack() { slip(0, "BACK"); }
	void slipDown() { slip(0, "DOWN"); }
	void throwStrike(const std::string& type);  // the throw* methods: stamina, then triggerStrike
	void triggerStrike(const std::string& type, double duration);
	std::string switchStance();
	bool cannotAct() const;
	void triggerFlashKnockdown();
	// RagdollFighter.reset: full health, standing, snapped to the stance pose at (x, z).
	void reset(double x = 0, double z = 0);

	// One standing step (RagdollFighter.update, hybrid and active modes). opponentTorso is the
	// point the fighter turns to face (lockTarget, or the opponent's torso); null keeps the move facing.
	void update(double delta, const std::optional<Vec3>& opponentTorso);
	// MMAStrikerStyle.calculateCombatPose. clockMs stands in for Date.now() in the stumble shuffle.
	BodyPose combatPose(double currentSpeed, double time) const;

	BodyPose currentPoseTarget;
	double clockMs = 0;  // advance with the game clock (milliseconds)
	double arenaRadius = 3.96;
	bool hasArenaRadius = false;

	// State (names as in RagdollFighter.js).
	bool isPlayer, isKnockedOut = false, limp = false, isRocked = false, isCrouching = false, isBlocking = false, isSprinting = false, isMoving = false, isEmoting = false, isComboStrike = false;
	double statSpeed, statChin, statStamina, speedMultiplier;
	double maxHeadHealth, headHealth, maxBodyHealth, bodyHealth, maxLegHealth, legHealth, maxHealth, health, maxBlockHealth, blockHealth;
	double blockBrokenTimer = 0, headDamageTimer = 0, bodyDamageTimer = 0, legDamageTimer = 0;
	StaminaSystem stamina;
	double concussionLevel = 0, rockTimer = 0, stumbleTimer = 0, getUpTimer = 0, getUpDuration = .85, autoRecoverTimer = 0;
	double flinchTimer = 0, flinchIntensity = 0, flinchSide = 1; bool flinchIsHead = false;
	int comboCount = 0, flashKdCount = 0; double comboTimer = 0, flashKdTimer = 0;
	std::string state = "STAND_IDLE", strikeType, slipType = "LATERAL", stance = "ORTHODOX", jumpState = "GROUNDED";
	double strikeProgress = 0, strikeDuration = .35, strikeCooldown = 0, slipDirection = 0, slipTimer = 0, slipDuration = .38;
	double stanceTransition = 0;
	Vec3 rootPosition, rootVelocity, targetMoveVelocity;
	double facingAngle, targetFacingAngle, facingDir;
	double walkCycle = 0, idleTimer = 0, jumpTimer = 0, jumpLandTimer = 0, jumpCompression = 0;
	double tttcStanceLift = 0;  // set by the host game (STANCE_LIFT) for a taller guard
	bool hasTarget = false;     // a lock target or opponent is set (move() then keeps the facing)
};

} // namespace tttc
