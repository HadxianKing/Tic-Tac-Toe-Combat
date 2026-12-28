#include "TTTCVendorFighter.h"
#include <map>

namespace tttc {

namespace {
double jsRound(double v) { return std::floor(v + 0.5); }
struct StrikeCost { double cost; bool isPower, isKick; };
const std::map<std::string, StrikeCost>& strikeCosts() {
	static const std::map<std::string, StrikeCost> C{
		{"JAB", {2.2, false, false}}, {"CROSS", {4.5, true, false}}, {"HOOK", {5.5, true, false}}, {"UPPERCUT", {5.5, true, false}}, {"OVERHAND", {8.5, true, false}},
		{"LOWKICK", {4.8, false, true}}, {"BODYKICK", {7.0, true, true}}, {"HEADKICK", {10.5, true, true}}, {"TEEP", {4.5, false, true}}};
	return C;
}
}

StaminaSystem::StaminaSystem(double baseMaxIn, double costMul, double regenMul, double minFloor)
	: baseMax(baseMaxIn ? baseMaxIn : 120), costMultiplier(costMul ? costMul : 1), regenMultiplier(regenMul ? regenMul : 1) {
	maxStamina = baseMax; current = baseMax;
	minCapFloor = minFloor ? minFloor : jsRound(baseMax * 0.85);
	regenDelay = 0; baseRegenRate = 28.0 * regenMultiplier;
}

double StaminaSystem::consumeStrike(const std::string& type) {
	auto it = strikeCosts().find(type);
	const StrikeCost data = it == strikeCosts().end() ? StrikeCost{4, false, false} : it->second;
	const double cost = data.cost * costMultiplier;
	current = std::max(0.0, current - cost);
	regenDelay = data.isKick ? 0.24 : (data.isPower ? 0.20 : 0.16);
	double capWear = 0;
	if (current < 12) { const double exhaustion = (12 - current) / 12; capWear = cost * 0.015 * exhaustion; }
	maxStamina = std::max(minCapFloor, maxStamina - capWear);
	current = std::min(current, maxStamina);
	return cost;
}

void StaminaSystem::consumeAction(double cost, double delay) {
	const double eff = cost * costMultiplier * 0.60;
	current = std::max(0.0, current - eff);
	regenDelay = std::max(regenDelay, delay);
	if (current < 10) maxStamina = std::max(minCapFloor, maxStamina - eff * 0.010);
	current = std::min(current, maxStamina);
}

void StaminaSystem::applyBodyTrauma(double damage) {
	current = std::max(0.0, current - damage * 0.28);
	const double permanentLoss = damage * 0.014 * std::min(1.0, costMultiplier);
	maxStamina = std::max(minCapFloor, maxStamina - permanentLoss);
	current = std::min(current, maxStamina);
	regenDelay = std::max(regenDelay, 0.40);
}

void StaminaSystem::update(double delta, bool isMoving, bool isSprinting, bool isBlocking) {
	if (isSprinting && isMoving) { current = std::max(0.0, current - delta * 4.5 * costMultiplier); regenDelay = std::max(regenDelay, 0.20); }
	if (regenDelay > 0) { regenDelay = std::max(0.0, regenDelay - delta); return; }
	if (current < maxStamina) {
		double speedMult = 1.0;
		if (!isMoving && !isBlocking) speedMult = 1.45;
		else if (isMoving && !isBlocking) speedMult = 0.90;
		else if (isBlocking) speedMult = isMoving ? 0.35 : 0.50;
		current = std::min(maxStamina, current + delta * baseRegenRate * speedMult);
	}
}

double StaminaSystem::fatigueDamageMultiplier() const {
	if (current >= 25) return 1.0;
	if (current < 10) return 0.85;
	return 0.85 + ((current - 10) / 15) * 0.15;
}

VendorFighter::VendorFighter(bool player, double startX, double startZ, double speedStat, double chinStat, double staminaStat, bool southpaw)
	: isPlayer(player), statSpeed(speedStat), statChin(chinStat), statStamina(staminaStat) {
	speedMultiplier = statSpeed / 90.0;
	maxHeadHealth = jsRound(112 + (statChin - 80) * 2.8); headHealth = maxHeadHealth;
	maxBodyHealth = jsRound(116 + (statChin - 80) * 2.4); bodyHealth = maxBodyHealth;
	maxLegHealth = jsRound(112 + (statChin - 80) * 2.2); legHealth = maxLegHealth;
	maxHealth = jsRound((maxHeadHealth + maxBodyHealth + maxLegHealth) / 3); health = maxHealth;
	maxBlockHealth = jsRound(105 + (statChin - 80) * 2.0); blockHealth = maxBlockHealth;
	const double cardio = std::max(80.0, std::min(99.0, statStamina ? statStamina : 90));
	const double baseCardioMax = jsRound(115 + (cardio - 80) * 1.2);
	stamina = StaminaSystem(baseCardioMax, 88.0 / cardio, cardio / 88.0, jsRound(baseCardioMax * 0.85));
	stance = southpaw ? "SOUTHPAW" : "ORTHODOX";
	stanceTransition = southpaw ? 1.0 : 0.0;
	rootPosition = Vec3(startX, 0, startZ);
	facingAngle = isPlayer ? 0 : kPi; targetFacingAngle = facingAngle; facingDir = isPlayer ? 1 : -1;
	currentPoseTarget = combatPose(0, idleTimer);  // snapBodiesToStance
}

void VendorFighter::reset(double x, double z) {
	headHealth = maxHeadHealth; bodyHealth = maxBodyHealth; legHealth = maxLegHealth; blockHealth = maxBlockHealth;
	headDamageTimer = bodyDamageTimer = legDamageTimer = 0; health = maxHealth;
	stamina.reset();
	concussionLevel = 0; isKnockedOut = false; limp = false; isRocked = false; state = "STAND_IDLE";
	strikeCooldown = 0; stumbleTimer = 0; rockTimer = 0; getUpTimer = 0;
	facingAngle = isPlayer ? 0 : kPi; targetFacingAngle = facingAngle;
	rootPosition = Vec3(x, 0, z); rootVelocity = Vec3(); targetMoveVelocity = Vec3();  // snapBodiesToStance
	currentPoseTarget = combatPose(0, idleTimer);  // emotes are not ported, so the time is idleTimer
}

void VendorFighter::move(double dirX, double dirZ, bool isSprint) {
	if (isKnockedOut || limp) return;
	isSprinting = isSprint && (dirX != 0 || dirZ != 0);
	const double fatigue = stamina.fatigueSpeedMultiplier();
	const double speedRatio = std::sqrt(speedMultiplier ? speedMultiplier : 1.0);
	const double baseSpeed = (isSprint ? 3.0 : (isCrouching ? 1.0 : 1.75)) * speedRatio;
	const double speed = (isRocked ? 0.9 : baseSpeed) * fatigue;
	targetMoveVelocity = Vec3(dirX * speed, 0, dirZ * speed);
	if (!hasTarget && (dirX != 0 || dirZ != 0)) targetFacingAngle = js::atan2(-dirZ, dirX);
}

void VendorFighter::jump() {
	if (cannotAct() || rootPosition.y > 0.04 || jumpState != "GROUNDED") return;
	if (!stamina.canThrow()) return;
	stamina.consumeAction(9, 0.45);
	jumpState = "WINDUP"; jumpTimer = 0.11; jumpCompression = 0;
}

void VendorFighter::crouch(bool c) { if (cannotAct()) return; isCrouching = c; }

void VendorFighter::setBlocking(bool b) {
	if (cannotAct() || blockBrokenTimer > 0 || state == "STRIKING") { isBlocking = false; return; }
	isBlocking = b;
}

void VendorFighter::slip(double direction, const std::string& type) {
	if (isKnockedOut || limp || getUpTimer > 0) return;
	stamina.consumeAction(5, 0.40);
	if (type == "BACK") { slipType = "BACK"; slipDirection = 0; slipDuration = 0.44; }
	else if (type == "DOWN") { slipType = "DOWN"; slipDirection = 0; slipDuration = 0.40; }
	else { slipType = "LATERAL"; slipDirection = direction; slipDuration = 0.42; }
	slipTimer = slipDuration;
	if (state != "STRIKING") state = "SLIPPING";
}

void VendorFighter::throwStrike(const std::string& type) {
	static const std::map<std::string, double> D{{"JAB", .40}, {"CROSS", .50}, {"HOOK", .56}, {"UPPERCUT", .52}, {"OVERHAND", .66}, {"HEADKICK", .76}, {"LOWKICK", .58}, {"BODYKICK", .66}, {"TEEP", .56}};
	auto it = D.find(type);
	if (it == D.end() || cannotAct() || !stamina.canThrow()) return;
	stamina.consumeStrike(type);
	triggerStrike(type, it->second);
}

void VendorFighter::triggerStrike(const std::string& type, double duration) {
	double eff = duration * (90.0 / (statSpeed ? statSpeed : 90));
	const bool canCombo = (state == "STRIKING" && strikeProgress >= 0.45) || comboTimer > 0;
	if (canCombo) { comboCount = std::min(4, (comboCount ? comboCount : 1) + 1); comboTimer = 0.95; eff *= 0.82; isComboStrike = true; }
	else { comboCount = 1; comboTimer = 0.95; isComboStrike = false; }
	state = "STRIKING"; strikeType = type; strikeDuration = eff; strikeProgress = 0; strikeCooldown = eff + 0.04;
}

std::string VendorFighter::switchStance() {
	if (cannotAct()) return stance;
	stance = stance == "ORTHODOX" ? "SOUTHPAW" : "ORTHODOX";
	return stance;
}

bool VendorFighter::cannotAct() const {
	if (isKnockedOut || limp || getUpTimer > 0 || state == "FLASH_KD") return true;
	if (state == "STRIKING") return strikeProgress < 0.45;
	return false;
}

void VendorFighter::triggerFlashKnockdown() {
	if (isKnockedOut || limp || state == "FLASH_KD") return;
	state = "FLASH_KD"; flashKdTimer = 1.15; flashKdCount++; isRocked = true; rockTimer = 2.5;
	headHealth = std::max(headHealth, 45.0); bodyHealth = std::max(bodyHealth, 45.0); legHealth = std::max(legHealth, 45.0);
}

void VendorFighter::update(double delta, const std::optional<Vec3>& opponentTorso) {
	stamina.update(delta, isMoving, isSprinting, isBlocking);
	if (concussionLevel > 0) concussionLevel = std::max(0.0, concussionLevel - delta * 10);
	if (!isBlocking && blockBrokenTimer <= 0) blockHealth = std::min(maxBlockHealth, blockHealth + delta * 40);
	if (blockBrokenTimer > 0) { blockBrokenTimer -= delta; if (blockBrokenTimer <= 0) blockHealth = 65; }
	if (!isKnockedOut && !limp) {
		if (headDamageTimer > 0) headDamageTimer -= delta; else if (headHealth < maxHeadHealth) headHealth = std::min(maxHeadHealth, headHealth + delta * 22.0);
		if (bodyDamageTimer > 0) bodyDamageTimer -= delta; else if (bodyHealth < maxBodyHealth) bodyHealth = std::min(maxBodyHealth, bodyHealth + delta * 25.0);
		if (legDamageTimer > 0) legDamageTimer -= delta; else if (legHealth < maxLegHealth) legHealth = std::min(maxLegHealth, legHealth + delta * 20.0);
		if (concussionLevel > 0) concussionLevel = std::max(0.0, concussionLevel - delta * 15.0);
	}
	health = (headHealth + bodyHealth + legHealth) / 3;
	if (comboTimer > 0) { comboTimer -= delta; if (comboTimer <= 0) { comboCount = 0; isComboStrike = false; } }
	if (state == "FLASH_KD") {
		flashKdTimer -= delta;
		if (flashKdTimer <= 0) {
			state = "STAND_IDLE";
			headHealth = std::max(headHealth, 50.0); bodyHealth = std::max(bodyHealth, 50.0); legHealth = std::max(legHealth, 50.0);
			isRocked = true; rockTimer = 1.0;
		}
	}
	if (strikeCooldown > 0) {
		strikeCooldown = std::max(0.0, strikeCooldown - delta);
		if (strikeCooldown == 0 && state != "KO" && state != "FLASH_KD" && stumbleTimer <= 0) state = slipTimer > 0 ? "SLIPPING" : "STAND_IDLE";
	}
	if (slipTimer > 0) { slipTimer = std::max(0.0, slipTimer - delta); if (slipTimer == 0 && state == "SLIPPING") state = "STAND_IDLE"; }
	if (stumbleTimer > 0) { stumbleTimer -= delta; if (stumbleTimer <= 0 && state == "STUMBLE") state = "STAND_IDLE"; }
	if (rockTimer > 0) { rockTimer -= delta; if (rockTimer <= 0) isRocked = false; }
	if (flinchTimer > 0) flinchTimer = std::max(0.0, flinchTimer - delta);

	// The passive ragdoll and the get-up blend belong to the game (TTTCRecovery).
	if (limp || getUpTimer > 0) return;

	const double targetStance = stance == "SOUTHPAW" ? 1.0 : 0.0;
	stanceTransition = threeLerp(stanceTransition, targetStance, std::min(1.0, delta * 7.5));
	if (state == "STRIKING") strikeProgress = std::min(1.0, strikeProgress + delta / strikeDuration);

	const double accel = isMoving ? 16 : 22;
	rootVelocity.x += (targetMoveVelocity.x - rootVelocity.x) * std::min(1.0, delta * accel);
	rootVelocity.z += (targetMoveVelocity.z - rootVelocity.z) * std::min(1.0, delta * accel);
	const double nextX = rootPosition.x + rootVelocity.x * delta, nextZ = rootPosition.z + rootVelocity.z * delta;
	const double maxSafe = hasArenaRadius ? arenaRadius : 3.96;
	const double nextDist = jsHypot({nextX, nextZ});
	if (nextDist > maxSafe) {
		const double scale = maxSafe / nextDist;
		rootPosition.x = nextX * scale; rootPosition.z = nextZ * scale;
		const double nx = nextX / nextDist, nz = nextZ / nextDist, outward = rootVelocity.x * nx + rootVelocity.z * nz;
		if (outward > 0) { rootVelocity.x -= outward * nx; rootVelocity.z -= outward * nz; }
	} else { rootPosition.x = nextX; rootPosition.z = nextZ; }
	const double currentSpeed = jsHypot({rootVelocity.x, rootVelocity.z});
	isMoving = currentSpeed > 0.15;

	if (opponentTorso) targetFacingAngle = js::atan2(-(opponentTorso->z - rootPosition.z), opponentTorso->x - rootPosition.x);
	double diff = targetFacingAngle - facingAngle;
	while (diff > kPi) diff -= kPi * 2;
	while (diff < -kPi) diff += kPi * 2;
	facingAngle += diff * std::min(1.0, delta * 14.0);
	facingDir = js::cos(facingAngle) >= 0 ? 1 : -1;

	if (jumpState == "WINDUP") {
		jumpTimer -= delta;
		const double t = std::max(0.0, std::min(1.0, 1.0 - (jumpTimer / 0.11)));
		jumpCompression = js::sin(t * kPi * 0.5) * 0.14;
		if (jumpTimer <= 0) { jumpState = "AIR"; rootVelocity.y = 3.6; jumpCompression = 0; }
	} else if (rootPosition.y > 0 || rootVelocity.y != 0) {
		jumpState = "AIR";
		rootVelocity.y -= 9.81 * delta;
		rootPosition.y += rootVelocity.y * delta;
		if (rootPosition.y <= 0) { rootPosition.y = 0; rootVelocity.y = 0; jumpState = "LAND"; jumpLandTimer = 0.16; }
	} else if (jumpState == "LAND") {
		jumpLandTimer -= delta;
		if (jumpLandTimer > 0) { const double t = jumpLandTimer / 0.16; jumpCompression = js::sin(t * kPi) * 0.14; }
		else { jumpCompression = 0; jumpState = "GROUNDED"; }
	} else { jumpCompression = 0; jumpState = "GROUNDED"; }

	if (isMoving) walkCycle += delta * currentSpeed * 4.8;
	else idleTimer += delta * 3.5;
	currentPoseTarget = combatPose(currentSpeed, idleTimer);
}

} // namespace tttc
