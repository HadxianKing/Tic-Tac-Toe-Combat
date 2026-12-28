// Port of vendor MMAStrikerStyle.calculateCombatPose (MIT): the standing fighter's
// 17-block pose from its state. Kept in the vendor's order and wording so a line
// here can be found in the original.
#include "TTTCVendorFighter.h"

namespace tttc {

namespace {
struct V : Vec3 {
	V() = default;
	V(double X, double Y, double Z) : Vec3(X, Y, Z) {}
	V(const Vec3& v) : Vec3(v) {}
	V& addScaledVector(const Vec3& v, double s) { x += v.x * s; y += v.y * s; z += v.z * s; return *this; }
	V& add(const Vec3& v) { x += v.x; y += v.y; z += v.z; return *this; }
	V& multiplyScalar(double s) { x *= s; y *= s; z *= s; return *this; }
	V& normalize() { double l = length(); if (l == 0) l = 1; return multiplyScalar(1 / l); }
	V& copy(const Vec3& v) { x = v.x; y = v.y; z = v.z; return *this; }
	V& lerp(const Vec3& v, double a) { x += (v.x - x) * a; y += (v.y - y) * a; z += (v.z - z) * a; return *this; }
	V& lerpVectors(const Vec3& a, const Vec3& b, double t) { x = a.x + (b.x - a.x) * t; y = a.y + (b.y - a.y) * t; z = a.z + (b.z - a.z) * t; return *this; }
	V& applyQuaternion(const Quat& q) { Vec3 r = Vec3::applyQuaternion(q); x = r.x; y = r.y; z = r.z; return *this; }
	V clone() const { return *this; }
};
using OV = std::optional<V>;
V sub(const Vec3& a, const Vec3& b) { return V(a.x - b.x, a.y - b.y, a.z - b.z); }
V addv(const Vec3& a, const Vec3& b) { return V(a.x + b.x, a.y + b.y, a.z + b.z); }
Quat eulerYXZ(double x, double y, double z) {
	const double c1 = std::cos(x / 2), c2 = std::cos(y / 2), c3 = std::cos(z / 2), s1 = std::sin(x / 2), s2 = std::sin(y / 2), s3 = std::sin(z / 2);
	return {s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3};
}
double lerp(double a, double b, double t) { return threeLerp(a, b, t); }
Quat safeGloveQuat(const Vec3& fromElbow, const Vec3& toWrist, const Vec3& forwardDir, double pronationAngle) {
	V dir = sub(toWrist, fromElbow);
	const double len = dir.length();
	if (len < 1e-4) return Quat();
	dir.multiplyScalar(1 / len);
	V knuckle = V(forwardDir);
	knuckle.addScaledVector(dir, -knuckle.dot(dir));
	if (knuckle.lengthSq() < 1e-4) { knuckle = V(0, 0, 1); knuckle.addScaledVector(dir, -knuckle.dot(dir)); }
	knuckle.normalize();
	V lateral = V(dir.cross(knuckle)).normalize();
	V trueKnuckle = V(lateral.cross(dir)).normalize();
	if (pronationAngle != 0) { const Quat q = Quat::fromAxisAngle(dir, pronationAngle); lateral.applyQuaternion(q); trueKnuckle.applyQuaternion(q); }
	return quatFromBasis(lateral, dir, trueKnuckle);
}
JointPose solveArticulatedFoot(const Vec3& ankle, const Vec3& knee, const Quat& shinQuat, const Vec3& groundPos, const Quat& groundQuat, bool isKicking, const std::string& strikeType, double kickExt, const Vec3& F, const Vec3& U) {
	if (!isKicking || kickExt <= 0.001) return {groundPos, groundQuat};
	V shinVec = sub(ankle, knee);
	const double sLen = shinVec.length();
	const V shinDir = sLen > 1e-4 ? V(shinVec.multiplyScalar(1 / sLen)) : V(F);
	V footPos = V(ankle);
	Quat footQuat;
	if (strikeType == "TEEP") { footPos.addScaledVector(F, 0.12).addScaledVector(U, -0.04); footQuat = shinQuat * Quat::fromAxisAngle({0, 0, 1}, -kPi / 2.2); }
	else { footPos.addScaledVector(shinDir, 0.14); footQuat = shinQuat * Quat::fromAxisAngle({0, 0, 1}, 0.12); }
	return {footPos, footQuat};
}
bool isOneOf(const std::string& s, std::initializer_list<const char*> names) { for (const char* n : names) if (s == n) return true; return false; }
}

BodyPose VendorFighter::combatPose(double /*currentSpeed*/, double time) const {
	const VendorFighter& fighter = *this;
	// 1. Root basis vectors and stance polarity.
	const Quat rootQuat = Quat::fromAxisAngle({0, 1, 0}, fighter.facingAngle);
	const V F = V(1, 0, 0).applyQuaternion(rootQuat);
	const V R = V(0, 0, 1).applyQuaternion(rootQuat);
	const V L = V(0, 0, -1).applyQuaternion(rootQuat);
	const V U(0, 1, 0);
	const double stanceSign = lerp(1.0, -1.0, fighter.stanceTransition);
	const bool isOrthodox = stanceSign >= 0;

	// 2. Slips.
	double slipWeight = 0;
	if (fighter.slipTimer > 0 && fighter.slipDuration > 0) {
		const double sp = std::max(0.0, std::min(1.0, 1.0 - (fighter.slipTimer / fighter.slipDuration)));
		slipWeight = std::sin(sp * kPi);
	}
	const double sDir = fighter.slipDirection;
	const bool isSlipBack = fighter.slipType == "BACK";
	const bool isSlipDown = fighter.slipType == "DOWN";

	// 3. Idle rhythm.
	const double idleOsc = !fighter.isMoving ? std::sin(time * 2.6) : std::sin(fighter.walkCycle * 2.0);
	const double weightSway = !fighter.isMoving ? std::cos(time * 2.6) * 0.024 : 0;
	const double breath = std::sin(time * 3.2) * 0.008;

	// B. Rocked, stumbling or badly hurt.
	double rockIntensity = 0;
	if (fighter.isRocked || fighter.rockTimer > 0) rockIntensity = std::max(rockIntensity, std::min(1.0, (fighter.rockTimer ? fighter.rockTimer : 1.0) / 1.5));
	if (fighter.stumbleTimer > 0) rockIntensity = std::max(rockIntensity, std::min(1.2, fighter.stumbleTimer * 1.8));
	const double headCrit = fighter.headHealth < 30 ? (30 - fighter.headHealth) / 30 : 0;
	const double bodyCrit = fighter.bodyHealth < 30 ? (30 - fighter.bodyHealth) / 30 : 0;
	const double legCrit = fighter.legHealth < 30 ? (30 - fighter.legHealth) / 30 : 0;
	const double damageCrit = std::max({headCrit, bodyCrit, legCrit});
	if (damageCrit > 0) rockIntensity = std::max(rockIntensity, 0.35 + damageCrit * 0.65);

	double jellyLegsDrop = 0, wobblePelvisX = 0, wobblePelvisZ = 0, wobblePelvisYaw = 0, wobbleChestRoll = 0, wobbleChestPitch = 0;
	double wobbleHeadPitch = 0, wobbleHeadRoll = 0, wobbleHeadYaw = 0, emergencyFootSpread = 0;
	if (rockIntensity > 0.02) {
		const double buckleCycle = std::sin(time * 6.5);
		jellyLegsDrop = std::pow(std::max(0.0, buckleCycle), 2.8) * 0.12 * rockIntensity;
		wobblePelvisX = (std::sin(time * 8.5) * 0.05 + std::cos(time * 14.2) * 0.03) * rockIntensity;
		wobblePelvisZ = (std::cos(time * 6.5) * 0.06 + std::sin(time * 11.8) * 0.035) * rockIntensity;
		wobblePelvisYaw = (std::sin(time * 5.8) * 0.22 + std::cos(time * 9.5) * 0.10) * rockIntensity;
		wobbleChestRoll = -wobblePelvisZ * 1.5;
		wobbleChestPitch = (std::sin(time * 7.5) * 0.18 - 0.06) * rockIntensity;
		wobbleHeadPitch = (std::cos(time * 9.0) * 0.18) * rockIntensity;
		wobbleHeadRoll = (std::sin(time * 8.2) * 0.22) * rockIntensity;
		wobbleHeadYaw = (std::cos(time * 7.0) * 0.20) * rockIntensity;
		emergencyFootSpread = (0.11 + std::sin(time * 6.0) * 0.03) * rockIntensity;
		if (bodyCrit > 0.15) { wobbleChestPitch += 0.24 * bodyCrit; jellyLegsDrop += 0.035 * bodyCrit; }
		if (headCrit > 0.15) { wobbleHeadPitch += 0.18 * headCrit; wobbleHeadRoll += std::sin(time * 4.2) * 0.26 * headCrit; }
		if (legCrit > 0.15) jellyLegsDrop += std::sin(time * 8.5) * 0.04 * legCrit;
	}

	// C. Height.
	const double crouchDrop = fighter.isCrouching ? 0.22 : 0;
	const double slipDip = isSlipBack ? (slipWeight * 0.10) : (isSlipDown ? (slipWeight * 0.38) : (slipWeight * 0.22));
	const double jumpDip = fighter.jumpCompression;
	const double baseHeight = 0.845 + fighter.tttcStanceLift + fighter.rootPosition.y - crouchDrop - slipDip - jumpDip - jellyLegsDrop + idleOsc * 0.016;
	const double leadHandPump = (!fighter.isMoving && rockIntensity < 0.3) ? std::sin(time * 3.0) * 0.016 : 0;

	// 4. Rotations and offsets.
	double pelvisPitch = 0.03 + idleOsc * 0.01;
	double pelvisYaw = 0.32 * stanceSign + (isSlipBack ? 0 : (sDir * 0.28 * slipWeight)) + wobblePelvisYaw;
	double pelvisRoll = wobblePelvisZ;
	double pelvisLift = 0.0;
	double pelvisFwd = weightSway + wobblePelvisX;
	double lumbarPitch = 0.07 + breath;
	double lumbarYaw = 0.22 * stanceSign;
	double lumbarRoll = 0.0;
	double chestPitch = 0.06 - breath + wobbleChestPitch;
	double chestYaw = 0.40 * stanceSign;
	double chestRoll = wobbleChestRoll;
	double chestFwd = 0.05;
	if (jumpDip > 0.001) {
		const double dipRatio = std::min(1.0, jumpDip / 0.15);
		pelvisPitch += 0.22 * dipRatio; pelvisFwd -= 0.06 * dipRatio; chestPitch += 0.26 * dipRatio;
	}
	const bool isFlashKd = fighter.state == "FLASH_KD";
	double flashKdFactor = 0;
	if (isFlashKd) {
		flashKdFactor = std::min(1.0, (fighter.flashKdTimer ? fighter.flashKdTimer : 1.0) / 1.15);
		pelvisLift -= 0.36 * flashKdFactor; pelvisPitch += 0.38 * flashKdFactor; pelvisFwd -= 0.12 * flashKdFactor;
		lumbarPitch += 0.44 * flashKdFactor; chestPitch += 0.52 * flashKdFactor; chestFwd += 0.16 * flashKdFactor;
	}
	double leftShoulderFwd = 0.0, leftShoulderUp = isOrthodox ? 0.025 : 0.0, rightShoulderFwd = 0.0, rightShoulderUp = !isOrthodox ? 0.025 : 0.0;
	OV leftGloveTarget, rightGloveTarget;
	double leftGlovePronation = 0, rightGlovePronation = 0;
	double plantFootYawL = 0.0, plantFootYawR = 0.0, footLiftL = 0.0, footLiftR = 0.0, footPitchL = 0.0, footPitchR = 0.0;
	OV customLeftKneeHint, customRightKneeHint, customLeftElbowHint, customRightElbowHint;

	// 5. Slips.
	if (slipWeight > 0) {
		if (isSlipBack) {
			pelvisFwd -= 0.18 * slipWeight; pelvisPitch += 0.14 * slipWeight; pelvisLift -= 0.06 * slipWeight;
			lumbarPitch += 0.34 * slipWeight; lumbarYaw -= 0.14 * stanceSign * slipWeight;
			chestPitch += 0.54 * slipWeight; chestFwd -= 0.20 * slipWeight; chestYaw -= 0.18 * stanceSign * slipWeight;
			if (isOrthodox) {
				leftShoulderUp += 0.09 * slipWeight; leftShoulderFwd += 0.05 * slipWeight;
				customRightKneeHint = V().addScaledVector(F, 0.75).addScaledVector(R, 0.45).normalize();
				customLeftKneeHint = V().addScaledVector(F, 0.95).addScaledVector(L, 0.10).normalize();
			} else {
				rightShoulderUp += 0.09 * slipWeight; rightShoulderFwd += 0.05 * slipWeight;
				customLeftKneeHint = V().addScaledVector(F, 0.75).addScaledVector(L, 0.45).normalize();
				customRightKneeHint = V().addScaledVector(F, 0.95).addScaledVector(R, 0.10).normalize();
			}
		} else if (isSlipDown) {
			pelvisFwd -= 0.08 * slipWeight; pelvisPitch += 0.22 * slipWeight; lumbarPitch += 0.35 * slipWeight;
			chestPitch += 0.52 * slipWeight; chestFwd += 0.12 * slipWeight;
			leftShoulderUp += 0.08 * slipWeight; rightShoulderUp += 0.08 * slipWeight;
			customLeftKneeHint = V().addScaledVector(F, 0.88).addScaledVector(L, 0.45).normalize();
			customRightKneeHint = V().addScaledVector(F, 0.88).addScaledVector(R, 0.45).normalize();
		} else {
			pelvisRoll -= sDir * 0.28 * slipWeight; pelvisYaw += sDir * 0.28 * slipWeight;
			lumbarPitch += 0.14 * slipWeight; lumbarYaw += sDir * 0.32 * slipWeight; lumbarRoll -= sDir * 0.45 * slipWeight;
			chestPitch += 0.26 * slipWeight; chestYaw += sDir * 0.38 * slipWeight; chestRoll -= sDir * 0.65 * slipWeight;
		}
	}

	// 6. Four-phase strikes.
	if (fighter.state == "STRIKING") {
		const double p = fighter.strikeProgress;
		const bool isPunch = isOneOf(fighter.strikeType, {"JAB", "CROSS", "HOOK", "UPPERCUT", "OVERHAND"});
		double coil = 0, kineticWave = 0, ext = 0, pronate = 0;
		if (isPunch) {
			if (p < 0.16) { const double t = p / 0.16; coil = std::sin(t * kPi * 0.5); ext = -0.05 * coil; }
			else if (p < 0.46) { const double t = (p - 0.16) / 0.30; kineticWave = t; ext = 1.0 - std::pow(1.0 - t, 3.2); pronate = std::pow(t, 2.2) * (kPi * 0.5); }
			else if (p < 0.56) { ext = 1.0; kineticWave = 1.0; pronate = kPi * 0.5; }
			else { const double t = (p - 0.56) / 0.44; const double ease = t * t * (3.0 - 2.0 * t); ext = 1.0 - ease; kineticWave = 1.0 - ease; pronate = (1.0 - ease) * (kPi * 0.5); }
		} else { ext = std::sin(p * kPi); kineticWave = ext; }
		const double restLeadFwd = 0.34 + leadHandPump, restLeadLat = isOrthodox ? -0.08 : 0.08, restLeadUp = 0.025;
		const double restRearFwd = 0.26, restRearLat = isOrthodox ? 0.08 : -0.08, restRearUp = 0.065;
		const std::string& st = fighter.strikeType;
		if (st == "JAB") {
			pelvisFwd += 0.18 * kineticWave - 0.02 * coil;
			pelvisYaw -= 0.18 * kineticWave * stanceSign - 0.03 * coil * stanceSign;
			lumbarYaw -= 0.22 * kineticWave * stanceSign; lumbarPitch += 0.04 * kineticWave;
			chestFwd += 0.025 * kineticWave; chestYaw -= 0.64 * kineticWave * stanceSign; chestPitch += 0.06 * kineticWave;
			if (isOrthodox) {
				leftShoulderFwd += 0.065 * kineticWave; leftShoulderUp += 0.025 * kineticWave; leftGlovePronation = -pronate;
				leftGloveTarget = V().addScaledVector(F, lerp(restLeadFwd, 0.64, ext)).addScaledVector(R, lerp(restLeadLat, 0.0, ext)).addScaledVector(U, lerp(restLeadUp, 0.06, ext));
				rightGloveTarget = V().addScaledVector(F, restRearFwd).addScaledVector(R, restRearLat).addScaledVector(U, restRearUp + 0.03 * ext);
				customLeftElbowHint = V().addScaledVector(U, -0.55).addScaledVector(L, 0.35).addScaledVector(F, 0.15).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(R, 0.25).normalize();
			} else {
				rightShoulderFwd += 0.065 * kineticWave; rightShoulderUp += 0.025 * kineticWave; rightGlovePronation = pronate;
				rightGloveTarget = V().addScaledVector(F, lerp(restLeadFwd, 0.64, ext)).addScaledVector(R, lerp(restLeadLat, 0.0, ext)).addScaledVector(U, lerp(restLeadUp, 0.06, ext));
				leftGloveTarget = V().addScaledVector(F, restRearFwd).addScaledVector(R, restRearLat).addScaledVector(U, restRearUp + 0.03 * ext);
				customRightElbowHint = V().addScaledVector(U, -0.55).addScaledVector(R, 0.35).addScaledVector(F, 0.15).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(L, 0.25).normalize();
			}
		} else if (st == "CROSS") {
			pelvisFwd += 0.08 * kineticWave - 0.02 * coil;
			pelvisYaw += (0.28 * kineticWave - 0.06 * coil) * stanceSign;
			lumbarYaw += 0.38 * kineticWave * stanceSign; chestYaw += 0.65 * kineticWave * stanceSign; chestPitch += 0.05 * kineticWave;
			if (isOrthodox) {
				footLiftR = 0.035 * kineticWave; footPitchR = -0.38 * kineticWave;
				rightShoulderFwd += 0.07 * kineticWave; rightShoulderUp += 0.025 * kineticWave; rightGlovePronation = pronate;
				rightGloveTarget = V().addScaledVector(F, lerp(restRearFwd, 0.60, ext)).addScaledVector(R, lerp(restRearLat, 0.0, ext)).addScaledVector(U, lerp(restRearUp, 0.05, ext));
				leftGloveTarget = V().addScaledVector(F, restLeadFwd * 0.70).addScaledVector(R, restLeadLat).addScaledVector(U, restLeadUp + 0.04 * ext);
				customRightElbowHint = V().addScaledVector(U, -0.68).addScaledVector(R, 0.42).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(L, 0.25).normalize();
			} else {
				footLiftL = 0.035 * kineticWave; footPitchL = -0.38 * kineticWave;
				leftShoulderFwd += 0.07 * kineticWave; leftShoulderUp += 0.025 * kineticWave; leftGlovePronation = -pronate;
				leftGloveTarget = V().addScaledVector(F, lerp(restRearFwd, 0.60, ext)).addScaledVector(R, lerp(restRearLat, 0.0, ext)).addScaledVector(U, lerp(restRearUp, 0.05, ext));
				rightGloveTarget = V().addScaledVector(F, restLeadFwd * 0.70).addScaledVector(R, restLeadLat).addScaledVector(U, restLeadUp + 0.04 * ext);
				customLeftElbowHint = V().addScaledVector(U, -0.68).addScaledVector(L, 0.42).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(R, 0.25).normalize();
			}
		} else if (st == "HOOK") {
			pelvisFwd += 0.08 * kineticWave - 0.02 * coil;
			pelvisYaw -= 0.35 * kineticWave * stanceSign - 0.08 * coil * stanceSign;
			lumbarYaw -= 0.45 * kineticWave * stanceSign; chestYaw -= 0.72 * kineticWave * stanceSign;
			chestPitch += 0.05 * kineticWave; chestRoll += 0.12 * kineticWave * stanceSign;
			if (isOrthodox) {
				plantFootYawL = -0.55 * kineticWave; footPitchL = -0.28 * kineticWave;
				leftShoulderFwd += 0.14 * kineticWave; leftShoulderUp += 0.07 * kineticWave; leftGlovePronation = -kPi * 0.45;
				const double hookFwd = lerp(restLeadFwd, 0.46, ext), hookLat = lerp(restLeadLat - 0.12 * coil, 0.12, ext), hookUp = restLeadUp + 0.09 * ext;
				leftGloveTarget = V().addScaledVector(F, hookFwd).addScaledVector(R, hookLat).addScaledVector(U, hookUp);
				rightGloveTarget = V().addScaledVector(F, restRearFwd).addScaledVector(R, restRearLat).addScaledVector(U, restRearUp + 0.04 * ext);
				customLeftElbowHint = V().addScaledVector(L, 0.88).addScaledVector(U, 0.35).addScaledVector(F, 0.20).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(R, 0.25).normalize();
			} else {
				plantFootYawR = 0.55 * kineticWave; footPitchR = -0.28 * kineticWave;
				rightShoulderFwd += 0.14 * kineticWave; rightShoulderUp += 0.07 * kineticWave; rightGlovePronation = kPi * 0.45;
				const double hookFwd = lerp(restLeadFwd, 0.46, ext), hookLat = lerp(restLeadLat + 0.12 * coil, -0.12, ext), hookUp = restLeadUp + 0.09 * ext;
				rightGloveTarget = V().addScaledVector(F, hookFwd).addScaledVector(R, hookLat).addScaledVector(U, hookUp);
				leftGloveTarget = V().addScaledVector(F, restRearFwd).addScaledVector(R, restRearLat).addScaledVector(U, restRearUp + 0.04 * ext);
				customRightElbowHint = V().addScaledVector(R, 0.88).addScaledVector(U, 0.35).addScaledVector(F, 0.20).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(L, 0.25).normalize();
			}
		} else if (st == "UPPERCUT") {
			pelvisLift = 0.10 * kineticWave - 0.06 * coil; pelvisFwd += 0.08 * kineticWave - 0.03 * coil;
			chestFwd += 0.10 * kineticWave; chestPitch -= 0.14 * kineticWave;
			pelvisYaw += (0.24 * kineticWave - 0.05 * coil) * stanceSign; lumbarYaw += 0.36 * kineticWave * stanceSign; chestYaw += 0.54 * kineticWave * stanceSign;
			if (isOrthodox) {
				footLiftR = 0.04 * kineticWave; footPitchR = -0.42 * kineticWave;
				rightShoulderFwd += 0.15 * kineticWave; rightShoulderUp += 0.12 * kineticWave; rightGlovePronation = pronate * 0.5;
				const double uf = lerp(restRearFwd - 0.04 * coil, 0.48, ext), ul = lerp(restRearLat, 0.0, ext), uu = lerp(restRearUp - 0.14 * coil, 0.34, ext);
				rightGloveTarget = V().addScaledVector(F, uf).addScaledVector(R, ul).addScaledVector(U, uu);
				leftGloveTarget = V().addScaledVector(F, restLeadFwd * 0.70).addScaledVector(R, restLeadLat).addScaledVector(U, restLeadUp + 0.04 * ext);
				customRightElbowHint = V().addScaledVector(F, 0.65).addScaledVector(U, -0.68).addScaledVector(R, 0.25).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(L, 0.25).normalize();
			} else {
				footLiftL = 0.04 * kineticWave; footPitchL = -0.42 * kineticWave;
				leftShoulderFwd += 0.15 * kineticWave; leftShoulderUp += 0.12 * kineticWave; leftGlovePronation = -pronate * 0.5;
				const double uf = lerp(restRearFwd - 0.04 * coil, 0.48, ext), ul = lerp(restRearLat, 0.0, ext), uu = lerp(restRearUp - 0.14 * coil, 0.34, ext);
				leftGloveTarget = V().addScaledVector(F, uf).addScaledVector(R, ul).addScaledVector(U, uu);
				rightGloveTarget = V().addScaledVector(F, restLeadFwd * 0.70).addScaledVector(R, restLeadLat).addScaledVector(U, restLeadUp + 0.04 * ext);
				customLeftElbowHint = V().addScaledVector(F, 0.65).addScaledVector(U, -0.68).addScaledVector(L, 0.25).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(R, 0.25).normalize();
			}
		} else if (st == "OVERHAND") {
			pelvisFwd += 0.09 * kineticWave; pelvisYaw += 0.34 * kineticWave * stanceSign; lumbarYaw += 0.44 * kineticWave * stanceSign;
			chestYaw += 0.72 * kineticWave * stanceSign; chestPitch += 0.12 * kineticWave; chestRoll += (isOrthodox ? -0.16 : 0.16) * kineticWave;
			if (isOrthodox) {
				footLiftR = 0.04 * kineticWave; footPitchR = -0.42 * kineticWave;
				rightShoulderFwd += 0.09 * kineticWave; rightShoulderUp += 0.07 * kineticWave; rightGlovePronation = pronate * 1.25;
				const double arcHeight = std::sin(ext * kPi) * 0.10;
				rightGloveTarget = V().addScaledVector(F, lerp(restRearFwd, 0.54, ext)).addScaledVector(R, lerp(restRearLat, -0.04, ext)).addScaledVector(U, lerp(restRearUp, 0.12, ext) + arcHeight);
				leftGloveTarget = V().addScaledVector(F, restLeadFwd * 0.65).addScaledVector(R, restLeadLat).addScaledVector(U, restLeadUp + 0.05 * ext);
				customRightElbowHint = V().addScaledVector(R, 0.72).addScaledVector(U, 0.45).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(L, 0.25).normalize();
			} else {
				footLiftL = 0.04 * kineticWave; footPitchL = -0.42 * kineticWave;
				leftShoulderFwd += 0.09 * kineticWave; leftShoulderUp += 0.07 * kineticWave; leftGlovePronation = -pronate * 1.25;
				const double arcHeight = std::sin(ext * kPi) * 0.10;
				leftGloveTarget = V().addScaledVector(F, lerp(restRearFwd, 0.54, ext)).addScaledVector(R, lerp(restRearLat, 0.04, ext)).addScaledVector(U, lerp(restRearUp, 0.12, ext) + arcHeight);
				rightGloveTarget = V().addScaledVector(F, restLeadFwd * 0.65).addScaledVector(R, restLeadLat).addScaledVector(U, restLeadUp + 0.05 * ext);
				customLeftElbowHint = V().addScaledVector(L, 0.72).addScaledVector(U, 0.45).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(R, 0.25).normalize();
			}
		} else if (st == "HEADKICK") {
			pelvisRoll = -0.78 * ext * stanceSign; pelvisYaw = (0.42 + 0.88 * ext) * stanceSign; pelvisLift = 0.14 * ext; pelvisFwd = 0.12 * ext; pelvisPitch = 0.14 * ext;
			lumbarRoll = -0.62 * ext * stanceSign; lumbarYaw = 0.45 * ext * stanceSign; lumbarPitch = 0.18 * ext;
			chestPitch = 0.42 * ext; chestRoll = -0.85 * ext * stanceSign; chestYaw = 0.52 * ext * stanceSign; chestFwd = -0.26 * ext;
			if (isOrthodox) {
				rightGloveTarget = V().addScaledVector(F, 0.22).addScaledVector(U, -0.02 + 0.08 * ext).addScaledVector(R, 0.08);
				leftGloveTarget = V().addScaledVector(F, 0.24).addScaledVector(U, 0.16 + 0.10 * ext).addScaledVector(L, 0.10);
				plantFootYawL = 2.15 * ext; footLiftL = 0.04 * ext;
			} else {
				leftGloveTarget = V().addScaledVector(F, 0.22).addScaledVector(U, -0.02 + 0.08 * ext).addScaledVector(L, 0.08);
				rightGloveTarget = V().addScaledVector(F, 0.24).addScaledVector(U, 0.16 + 0.10 * ext).addScaledVector(R, 0.10);
				plantFootYawR = -2.15 * ext; footLiftR = 0.04 * ext;
			}
		} else if (st == "BODYKICK") {
			pelvisRoll = -0.65 * ext * stanceSign; pelvisYaw = (0.35 + 0.78 * ext) * stanceSign; pelvisLift = 0.10 * ext; pelvisFwd = 0.12 * ext; pelvisPitch = 0.10 * ext;
			lumbarRoll = -0.50 * ext * stanceSign; lumbarYaw = 0.38 * ext * stanceSign; lumbarPitch = 0.12 * ext;
			chestPitch = 0.30 * ext; chestRoll = -0.68 * ext * stanceSign; chestYaw = 0.44 * ext * stanceSign; chestFwd = -0.18 * ext;
			if (isOrthodox) {
				rightGloveTarget = V().addScaledVector(F, 0.24).addScaledVector(U, 0.02 + 0.06 * ext).addScaledVector(R, 0.10);
				leftGloveTarget = V().addScaledVector(F, 0.26).addScaledVector(U, 0.14 + 0.08 * ext).addScaledVector(L, 0.10);
				plantFootYawL = 1.75 * ext; footLiftL = 0.03 * ext;
			} else {
				leftGloveTarget = V().addScaledVector(F, 0.24).addScaledVector(U, 0.02 + 0.06 * ext).addScaledVector(L, 0.10);
				rightGloveTarget = V().addScaledVector(F, 0.26).addScaledVector(U, 0.14 + 0.08 * ext).addScaledVector(R, 0.10);
				plantFootYawR = -1.75 * ext; footLiftR = 0.03 * ext;
			}
		} else if (st == "LOWKICK") {
			pelvisRoll = -0.45 * ext * stanceSign; pelvisYaw = (0.28 + 0.62 * ext) * stanceSign; pelvisLift = 0.04 * ext; pelvisFwd = 0.14 * ext;
			lumbarRoll = -0.32 * ext * stanceSign; lumbarYaw = 0.30 * ext * stanceSign;
			chestPitch = 0.18 * ext; chestRoll = -0.46 * ext * stanceSign; chestYaw = 0.36 * ext * stanceSign; chestFwd = -0.12 * ext;
			if (isOrthodox) {
				rightGloveTarget = V().addScaledVector(F, 0.24).addScaledVector(U, 0.04).addScaledVector(R, 0.12);
				leftGloveTarget = V().addScaledVector(F, 0.26).addScaledVector(U, 0.12).addScaledVector(L, 0.10);
				plantFootYawL = 1.45 * ext;
			} else {
				leftGloveTarget = V().addScaledVector(F, 0.24).addScaledVector(U, 0.04).addScaledVector(L, 0.12);
				rightGloveTarget = V().addScaledVector(F, 0.26).addScaledVector(U, 0.12).addScaledVector(R, 0.10);
				plantFootYawR = -1.45 * ext;
			}
		} else if (st == "TEEP") {
			pelvisFwd = 0.24 * ext; pelvisPitch = -0.26 * ext; pelvisRoll = (isOrthodox ? 0.10 : -0.10) * ext; pelvisLift = 0.06 * ext;
			lumbarPitch = -0.18 * ext; chestPitch = -0.28 * ext; chestFwd = -0.18 * ext;
			if (isOrthodox) {
				leftGloveTarget = V().addScaledVector(F, 0.30).addScaledVector(U, 0.14 * ext);
				rightGloveTarget = V().addScaledVector(F, 0.22).addScaledVector(U, 0.08);
			} else {
				rightGloveTarget = V().addScaledVector(F, 0.30).addScaledVector(U, 0.14 * ext);
				leftGloveTarget = V().addScaledVector(F, 0.22).addScaledVector(U, 0.08);
			}
		}
	}

	// 7. Flinch and stumble.
	if (fighter.flinchTimer > 0) {
		const double flinchProgress = std::max(0.0, std::min(1.0, fighter.flinchTimer / 0.38));
		const double flinchCurve = std::sin(flinchProgress * kPi) * fighter.flinchIntensity;
		if (!fighter.flinchIsHead) { lumbarPitch += 0.40 * flinchCurve; chestPitch += 0.48 * flinchCurve; pelvisPitch -= 0.15 * flinchCurve; }
	}
	if (fighter.stumbleTimer > 0) {
		const double stumbleFactor = fighter.stumbleTimer / 0.65;
		const double stumbleOsc = std::sin(fighter.clockMs * 0.014);
		pelvisRoll += stumbleOsc * 0.14 * stumbleFactor;
		pelvisYaw += std::cos(fighter.clockMs * 0.010) * 0.18 * stumbleFactor;
		chestRoll += stumbleOsc * 0.26 * stumbleFactor;
		chestPitch -= 0.16 * stumbleFactor;
		leftShoulderUp += 0.42 * stumbleFactor; rightShoulderUp += 0.42 * stumbleFactor;
	}

	// 8. Spine chain.
	const double pelvisSlipLateral = isSlipBack ? 0 : (sDir * 0.24 * slipWeight);
	const double hipSway = fighter.isMoving ? std::sin(fighter.walkCycle) * 0.03 : 0;
	const V pelvisPos(fighter.rootPosition.x + R.x * (hipSway + pelvisSlipLateral) + F.x * pelvisFwd, baseHeight + pelvisLift, fighter.rootPosition.z + R.z * (hipSway + pelvisSlipLateral) + F.z * pelvisFwd);
	const Quat pelvisQuat = rootQuat * eulerYXZ(pelvisRoll, pelvisYaw, pelvisPitch);
	const V leftHip = pelvisPos.clone().add(V(0, -0.06, -0.15).applyQuaternion(pelvisQuat));
	const V rightHip = pelvisPos.clone().add(V(0, -0.06, 0.15).applyQuaternion(pelvisQuat));
	const V pelvisTopJoint = pelvisPos.clone().add(V(0.01, 0.10, 0).applyQuaternion(pelvisQuat));
	const Quat abdomenQuat = rootQuat * eulerYXZ(lumbarRoll, lumbarYaw, lumbarPitch);
	const V abdomenPos = pelvisTopJoint.clone().add(V(0, 0.08, 0).applyQuaternion(abdomenQuat));
	const V abdomenTopJoint = abdomenPos.clone().add(V(0.01, 0.08, 0).applyQuaternion(abdomenQuat));
	const Quat chestQuat = rootQuat * eulerYXZ(chestRoll, chestYaw, chestPitch);
	const V chestPos = abdomenTopJoint.clone().add(V(0.01 + chestFwd, 0.11, 0).applyQuaternion(chestQuat));
	const V chestTopJoint = chestPos.clone().add(V(0.02, 0.11, 0).applyQuaternion(chestQuat));
	double neckPitch = chestPitch * 0.4 - 0.05, neckYaw = chestYaw * 0.5, neckRoll = chestRoll * 0.5;
	if (slipWeight > 0) { if (isSlipBack) neckPitch += 0.22 * slipWeight; else neckRoll += sDir * 0.08 * slipWeight; }
	if (fighter.flinchTimer > 0 && fighter.flinchIsHead) {
		const double flinchProgress = std::max(0.0, std::min(1.0, fighter.flinchTimer / 0.38));
		const double flinchCurve = std::sin(flinchProgress * kPi) * fighter.flinchIntensity;
		neckPitch -= 0.35 * flinchCurve; neckRoll += fighter.flinchSide * 0.28 * flinchCurve; neckYaw += fighter.flinchSide * 0.18 * flinchCurve;
	}
	const Quat neckQuat = rootQuat * eulerYXZ(neckRoll, neckYaw, neckPitch);
	const V neckPos = chestTopJoint.clone().add(V(0, 0.055, 0).applyQuaternion(neckQuat));
	const V neckTopJoint = neckPos.clone().add(V(0, 0.055, 0).applyQuaternion(neckQuat));
	double headPitch = -0.11, headYaw = 0.0, headRoll = 0.0;
	if (fighter.state == "STRIKING" && fighter.strikeType == "JAB") { headPitch = -0.18; headYaw = 0.08 * stanceSign; }
	if (slipWeight > 0) {
		if (isSlipBack) headPitch -= 0.38 * slipWeight;
		else if (isSlipDown) headPitch -= 0.30 * slipWeight;
		else { headYaw = sDir * 0.12 * slipWeight; headRoll = sDir * 0.16 * slipWeight; }
	}
	if (fighter.flinchTimer > 0 && fighter.flinchIsHead) {
		const double flinchProgress = std::max(0.0, std::min(1.0, fighter.flinchTimer / 0.38));
		const double flinchCurve = std::sin(flinchProgress * kPi) * fighter.flinchIntensity;
		headPitch -= 0.58 * flinchCurve; headRoll += fighter.flinchSide * 0.44 * flinchCurve; headYaw += fighter.flinchSide * 0.32 * flinchCurve;
	}
	headPitch += wobbleHeadPitch; headRoll += wobbleHeadRoll; headYaw += wobbleHeadYaw;
	const Quat headQuat = rootQuat * eulerYXZ(headRoll, headYaw, headPitch);
	const V headPos = neckTopJoint.clone().add(V(0.02, 0.10, 0).applyQuaternion(headQuat));

	// 9. Legs and feet.
	const double stepL = fighter.isMoving ? std::sin(fighter.walkCycle) * 0.16 : 0;
	const double stepR = fighter.isMoving ? -std::sin(fighter.walkCycle) * 0.16 : 0;
	const double liftL = fighter.isMoving ? std::max(0.0, std::cos(fighter.walkCycle)) * 0.08 : 0;
	const double liftR = fighter.isMoving ? std::max(0.0, -std::cos(fighter.walkCycle)) * 0.08 : 0;
	double stumbleStepL = 0, stumbleStepR = 0, stumbleLiftL = 0, stumbleLiftR = 0;
	if (fighter.stumbleTimer > 0 || rockIntensity > 0.25) {
		const double factor = std::max(rockIntensity * 0.75, fighter.stumbleTimer / 0.65);
		const double stumblePhase = (fighter.clockMs * 0.001) * 15.0;
		stumbleStepL = std::sin(stumblePhase) * 0.14 * factor; stumbleStepR = -std::sin(stumblePhase) * 0.14 * factor;
		stumbleLiftL = std::max(0.0, std::cos(stumblePhase)) * 0.085 * factor; stumbleLiftR = std::max(0.0, -std::cos(stumblePhase)) * 0.085 * factor;
	}
	const double lateralVel = fighter.isMoving ? (fighter.rootVelocity.x * R.x + fighter.rootVelocity.z * R.z) : 0;
	const double strafeL = fighter.isMoving ? std::sin(fighter.walkCycle) * (lateralVel * 0.04) : 0;
	const double strafeR = fighter.isMoving ? -std::sin(fighter.walkCycle) * (lateralVel * 0.04) : 0;
	const bool isAirborne = fighter.rootPosition.y > 0.04;
	const double airProgress = std::min(1.0, fighter.rootPosition.y / 0.52);
	const double midAirKneeTuck = isAirborne ? std::sin(airProgress * kPi) * 0.16 : 0;
	const double footGroundY = (fighter.jumpState == "WINDUP" || fighter.jumpState == "LAND") ? 0.04 : (0.04 + fighter.rootPosition.y);
	const double leadFwdL = 0.02 + 0.25 * stanceSign, leadFwdR = 0.02 - 0.20 * stanceSign, lateralOffsetL = 0.06 * stanceSign, lateralOffsetR = -0.12 * stanceSign;
	V leftAnkle = leftHip.clone().addScaledVector(F, leadFwdL + stepL + stumbleStepL).addScaledVector(L, 0.06 + lateralOffsetL + strafeL + emergencyFootSpread);
	leftAnkle.y = footGroundY + liftL + footLiftL + stumbleLiftL + midAirKneeTuck + 0.04;
	V rightAnkle = rightHip.clone().addScaledVector(F, leadFwdR + stepR + stumbleStepR).addScaledVector(R, 0.08 + lateralOffsetR + strafeR + emergencyFootSpread);
	rightAnkle.y = footGroundY + liftR + footLiftR + stumbleLiftR + midAirKneeTuck + 0.04 + (isOrthodox ? 0.012 : 0);
	if (isAirborne) { footPitchL += 0.38 * airProgress; footPitchR += 0.38 * airProgress; }

	if (fighter.state == "STRIKING") {
		const double p = fighter.strikeProgress;
		const double ext = std::sin(p * kPi);
		const V groundLeftAnkle = leftAnkle.clone(), groundRightAnkle = rightAnkle.clone();
		const std::string& st = fighter.strikeType;
		auto roundKick = [&](double fwd, double side, double apexY, double chamber) {
			const V& kickingHip = isOrthodox ? rightHip : leftHip;
			V& kickingAnkle = isOrthodox ? rightAnkle : leftAnkle;
			const V& groundPos = isOrthodox ? groundRightAnkle : groundLeftAnkle;
			const V& oppSideVec = isOrthodox ? L : R;
			const V& outSideVec = isOrthodox ? R : L;
			V apex = kickingHip.clone().addScaledVector(F, fwd).addScaledVector(oppSideVec, side);
			apex.y = apexY;
			V kickDelta = sub(apex, kickingHip);
			const double kLen = kickDelta.length();
			if (kLen > 0.812) { kickDelta.multiplyScalar(0.812 / kLen); apex.copy(kickingHip).add(kickDelta); }
			kickingAnkle.lerpVectors(groundPos, apex, ext);
			const double lateralChamber = std::sin(p * kPi) * (1.0 - p) * chamber;
			kickingAnkle.addScaledVector(outSideVec, lateralChamber);
		};
		if (st == "HEADKICK") {
			roundKick(0.62, 0.28, 1.54, 0.24);
			if (isOrthodox) {
				customRightKneeHint = V().addScaledVector(F, 0.72).addScaledVector(L, 0.68).addScaledVector(U, 0.10).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(R, 0.25).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(L, 0.25).normalize();
			} else {
				customLeftKneeHint = V().addScaledVector(F, 0.72).addScaledVector(R, 0.68).addScaledVector(U, 0.10).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(L, 0.25).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(R, 0.25).normalize();
			}
		} else if (st == "BODYKICK") {
			roundKick(0.60, 0.26, 1.05, 0.20);
			if (isOrthodox) {
				customRightKneeHint = V().addScaledVector(F, 0.75).addScaledVector(L, 0.64).addScaledVector(U, 0.05).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(R, 0.25).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(L, 0.25).normalize();
			} else {
				customLeftKneeHint = V().addScaledVector(F, 0.75).addScaledVector(R, 0.64).addScaledVector(U, 0.05).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(L, 0.25).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(R, 0.25).normalize();
			}
		} else if (st == "LOWKICK") {
			roundKick(0.58, 0.22, 0.42, 0.16);
			if (isOrthodox) {
				customRightKneeHint = V().addScaledVector(F, 0.80).addScaledVector(L, 0.55).addScaledVector(U, -0.22).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(R, 0.25).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(L, 0.25).normalize();
			} else {
				customLeftKneeHint = V().addScaledVector(F, 0.80).addScaledVector(R, 0.55).addScaledVector(U, -0.22).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(L, 0.25).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.80).addScaledVector(F, 0.45).addScaledVector(R, 0.25).normalize();
			}
		} else if (st == "TEEP") {
			const V& teepHip = isOrthodox ? leftHip : rightHip;
			V& teepAnkle = isOrthodox ? leftAnkle : rightAnkle;
			const V& groundPos = isOrthodox ? groundLeftAnkle : groundRightAnkle;
			V apex = teepHip.clone().addScaledVector(F, 0.62);
			apex.y = 0.98;
			V kickDelta = sub(apex, teepHip);
			const double kLen = kickDelta.length();
			if (kLen > 0.812) { kickDelta.multiplyScalar(0.812 / kLen); apex.copy(teepHip).add(kickDelta); }
			teepAnkle.lerpVectors(groundPos, apex, ext);
			if (isOrthodox) customLeftKneeHint = V().addScaledVector(F, 0.92).addScaledVector(U, 0.38).normalize();
			else customRightKneeHint = V().addScaledVector(F, 0.92).addScaledVector(U, 0.38).normalize();
		}
	}

	const V defaultLeadKnee = F.clone().addScaledVector(isOrthodox ? L : R, 0.06).normalize();
	const V defaultRearKnee = F.clone().addScaledVector(isOrthodox ? R : L, 0.22).normalize();
	const V leftKneeHint = customLeftKneeHint ? *customLeftKneeHint : (isOrthodox ? defaultLeadKnee : defaultRearKnee);
	const V rightKneeHint = customRightKneeHint ? *customRightKneeHint : (isOrthodox ? defaultRearKnee : defaultLeadKnee);
	const V leftKnee = solve2BoneIK(leftHip, leftAnkle, 0.42, 0.40, leftKneeHint);
	const V rightKnee = solve2BoneIK(rightHip, rightAnkle, 0.42, 0.40, rightKneeHint);
	const V leftThighPos = addv(leftHip, leftKnee).multiplyScalar(0.5);
	const V rightThighPos = addv(rightHip, rightKnee).multiplyScalar(0.5);
	const V leftShinPos = addv(leftKnee, leftAnkle).multiplyScalar(0.5);
	const V rightShinPos = addv(rightKnee, rightAnkle).multiplyScalar(0.5);
	const Quat leftThighQuat = safeLimbQuat(leftHip, leftKnee, &leftKneeHint, &U);
	const Quat rightThighQuat = safeLimbQuat(rightHip, rightKnee, &rightKneeHint, &U);
	const Quat leftShinQuat = safeLimbQuat(leftKnee, leftAnkle, &leftKneeHint, &U);
	const Quat rightShinQuat = safeLimbQuat(rightKnee, rightAnkle, &rightKneeHint, &U);

	double kickExt = 0; bool isKick = false;
	if (fighter.state == "STRIKING") { kickExt = std::sin(fighter.strikeProgress * kPi); isKick = isOneOf(fighter.strikeType, {"HEADKICK", "BODYKICK", "LOWKICK", "TEEP"}); }
	const bool roundhouse = isOneOf(fighter.strikeType, {"HEADKICK", "BODYKICK", "LOWKICK"});
	const bool isKickingRight = isKick && kickExt > 0.001 && ((roundhouse && isOrthodox) || (fighter.strikeType == "TEEP" && !isOrthodox));
	const bool isKickingLeft = isKick && kickExt > 0.001 && ((roundhouse && !isOrthodox) || (fighter.strikeType == "TEEP" && isOrthodox));
	V leftGroundPos = leftAnkle.clone().addScaledVector(F, 0.04);
	leftGroundPos.y = footGroundY + liftL + footLiftL * 0.5;
	const Quat leftGroundQuat = rootQuat * eulerYXZ(footPitchL, (isOrthodox ? 0.16 : 0.65) * stanceSign + plantFootYawL, 0);
	V rightGroundPos = rightAnkle.clone().addScaledVector(F, 0.04);
	rightGroundPos.y = footGroundY + liftR + footLiftR * 0.5;
	const Quat rightGroundQuat = rootQuat * eulerYXZ(footPitchR, (isOrthodox ? 0.65 : 0.16) * stanceSign + plantFootYawR, 0);
	const JointPose leftFootSolved = solveArticulatedFoot(leftAnkle, leftKnee, leftShinQuat, leftGroundPos, leftGroundQuat, isKickingLeft, fighter.strikeType, kickExt, F, U);
	const JointPose rightFootSolved = solveArticulatedFoot(rightAnkle, rightKnee, rightShinQuat, rightGroundPos, rightGroundQuat, isKickingRight, fighter.strikeType, kickExt, F, U);

	// 10. Arms and gloves.
	const double safeLeftFwd = clampd(leftShoulderFwd, -0.04, 0.22), safeLeftUp = clampd(leftShoulderUp, -0.02, 0.10);
	const double safeRightFwd = clampd(rightShoulderFwd, -0.04, 0.22), safeRightUp = clampd(rightShoulderUp, -0.02, 0.10);
	const V leftShoulder = chestPos.clone().add(V(0.01 + safeLeftFwd, 0.06 + safeLeftUp, -0.21).applyQuaternion(chestQuat));
	const V rightShoulder = chestPos.clone().add(V(0.01 + safeRightFwd, 0.06 + safeRightUp, 0.21).applyQuaternion(chestQuat));
	V leftWristPos, rightWristPos;
	if (fighter.isBlocking) {
		leftWristPos = leftShoulder.clone().addScaledVector(F, 0.26).addScaledVector(L, isOrthodox ? 0.05 : -0.05).addScaledVector(U, 0.10);
		rightWristPos = rightShoulder.clone().addScaledVector(F, 0.26).addScaledVector(R, isOrthodox ? 0.05 : -0.05).addScaledVector(U, 0.10);
		if (slipWeight > 0) {
			if (isSlipBack) { leftWristPos.addScaledVector(U, 0.02 * slipWeight); rightWristPos.addScaledVector(U, 0.02 * slipWeight); }
			else if (isSlipDown) {
				leftWristPos.addScaledVector(F, 0.04 * slipWeight).addScaledVector(U, -0.04 * slipWeight);
				rightWristPos.addScaledVector(F, 0.04 * slipWeight).addScaledVector(U, -0.04 * slipWeight);
			} else if (sDir < 0) {
				leftWristPos.addScaledVector(U, 0.05 * slipWeight).addScaledVector(L, 0.04 * slipWeight);
				rightWristPos.addScaledVector(F, 0.03 * slipWeight).addScaledVector(L, 0.05 * slipWeight);
			} else {
				rightWristPos.addScaledVector(U, 0.05 * slipWeight).addScaledVector(R, 0.04 * slipWeight);
				leftWristPos.addScaledVector(F, 0.03 * slipWeight).addScaledVector(R, 0.05 * slipWeight);
			}
		}
		customLeftElbowHint = V().addScaledVector(U, -0.85).addScaledVector(F, 0.35).addScaledVector(L, 0.15).normalize();
		customRightElbowHint = V().addScaledVector(U, -0.85).addScaledVector(F, 0.35).addScaledVector(R, 0.15).normalize();
	} else {
		if (isOrthodox) {
			leftWristPos = leftShoulder.clone().addScaledVector(F, 0.34 + leadHandPump).addScaledVector(L, 0.025).addScaledVector(U, 0.025);
			rightWristPos = rightShoulder.clone().addScaledVector(F, 0.26).addScaledVector(R, 0.025).addScaledVector(U, 0.065);
		} else {
			leftWristPos = leftShoulder.clone().addScaledVector(F, 0.26).addScaledVector(L, 0.025).addScaledVector(U, 0.065);
			rightWristPos = rightShoulder.clone().addScaledVector(F, 0.34 + leadHandPump).addScaledVector(R, 0.025).addScaledVector(U, 0.025);
		}
		if (slipWeight > 0 && isSlipBack) {
			if (isOrthodox) {
				leftWristPos.addScaledVector(F, 0.10 * slipWeight).addScaledVector(U, -0.02 * slipWeight).addScaledVector(R, 0.03 * slipWeight);
				rightWristPos.addScaledVector(F, -0.04 * slipWeight).addScaledVector(U, 0.06 * slipWeight).addScaledVector(R, 0.02 * slipWeight);
				customRightElbowHint = V().addScaledVector(U, -0.85).addScaledVector(R, 0.35).addScaledVector(F, 0.05).normalize();
				customLeftElbowHint = V().addScaledVector(U, -0.70).addScaledVector(F, 0.40).addScaledVector(L, 0.20).normalize();
			} else {
				rightWristPos.addScaledVector(F, 0.10 * slipWeight).addScaledVector(U, -0.02 * slipWeight).addScaledVector(L, 0.03 * slipWeight);
				leftWristPos.addScaledVector(F, -0.04 * slipWeight).addScaledVector(U, 0.06 * slipWeight).addScaledVector(L, 0.02 * slipWeight);
				customLeftElbowHint = V().addScaledVector(U, -0.85).addScaledVector(L, 0.35).addScaledVector(F, 0.05).normalize();
				customRightElbowHint = V().addScaledVector(U, -0.70).addScaledVector(F, 0.40).addScaledVector(R, 0.20).normalize();
			}
		}
	}
	if (rockIntensity > 0.02 && fighter.state != "STRIKING") {
		const double survivalLift = 0.15 * rockIntensity;
		leftWristPos.addScaledVector(U, survivalLift + std::sin(time * 7.4) * 0.05 * rockIntensity);
		rightWristPos.addScaledVector(U, survivalLift + std::cos(time * 7.4) * 0.05 * rockIntensity);
		leftWristPos.addScaledVector(R, 0.04 * rockIntensity);
		rightWristPos.addScaledVector(L, 0.04 * rockIntensity);
		leftWristPos.addScaledVector(L, (0.05 + std::sin(time * 8.8) * 0.04) * rockIntensity);
		rightWristPos.addScaledVector(R, (0.05 + std::cos(time * 8.8) * 0.04) * rockIntensity);
		leftWristPos.addScaledVector(F, (std::sin(time * 18.0) * 0.02) * rockIntensity);
		rightWristPos.addScaledVector(F, (std::cos(time * 18.0) * 0.02) * rockIntensity);
		if (bodyCrit > 0.25) {
			V& rearWrist = isOrthodox ? rightWristPos : leftWristPos;
			const V tuckTarget = pelvisPos.clone().addScaledVector(F, 0.16).addScaledVector(U, 0.06);
			rearWrist.lerp(tuckTarget, std::min(0.70, bodyCrit * 0.85));
		}
	}
	if (isFlashKd) {
		leftWristPos = leftShoulder.clone().addScaledVector(F, 0.26).addScaledVector(L, 0.14);
		leftWristPos.y = std::max(0.12, footGroundY + 0.10);
		rightWristPos = rightShoulder.clone().addScaledVector(F, 0.26).addScaledVector(R, 0.14);
		rightWristPos.y = std::max(0.12, footGroundY + 0.10);
		customLeftElbowHint = V().addScaledVector(U, 0.45).addScaledVector(L, 0.85).normalize();
		customRightElbowHint = V().addScaledVector(U, 0.45).addScaledVector(R, 0.85).normalize();
	}
	const double maxArmReach = 0.63;
	if (slipWeight > 0) {
		if (isSlipBack) {
			if (leftGloveTarget) leftGloveTarget->addScaledVector(F, 0.16 * slipWeight);
			if (rightGloveTarget) rightGloveTarget->addScaledVector(F, 0.20 * slipWeight);
		} else {
			const double slipComp = sDir * 0.09 * slipWeight;
			if (leftGloveTarget) leftGloveTarget->addScaledVector(L, slipComp);
			if (rightGloveTarget) rightGloveTarget->addScaledVector(L, slipComp);
		}
	}
	const bool isKickStrike = fighter.state == "STRIKING" && roundhouse;
	if (isKickStrike) {
		if (isOrthodox) {
			rightWristPos = chestPos.clone().addScaledVector(F, 0.16).addScaledVector(U, -0.02).addScaledVector(L, 0.05);
			customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(F, 0.35).addScaledVector(R, 0.15).normalize();
			leftWristPos = headPos.clone().addScaledVector(F, 0.14).addScaledVector(U, -0.05).addScaledVector(L, 0.08);
			customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(F, 0.35).addScaledVector(L, 0.15).normalize();
		} else {
			leftWristPos = chestPos.clone().addScaledVector(F, 0.16).addScaledVector(U, -0.02).addScaledVector(R, 0.05);
			customLeftElbowHint = V().addScaledVector(U, -0.88).addScaledVector(F, 0.35).addScaledVector(L, 0.15).normalize();
			rightWristPos = headPos.clone().addScaledVector(F, 0.14).addScaledVector(U, -0.05).addScaledVector(R, 0.08);
			customRightElbowHint = V().addScaledVector(U, -0.88).addScaledVector(F, 0.35).addScaledVector(R, 0.15).normalize();
		}
	} else {
		if (leftGloveTarget) { V armTarget = leftGloveTarget->clone(); const double tLen = armTarget.length(); if (tLen > maxArmReach) armTarget.multiplyScalar(maxArmReach / tLen); leftWristPos.copy(leftShoulder).add(armTarget); }
		if (rightGloveTarget) { V armTarget = rightGloveTarget->clone(); const double tLen = armTarget.length(); if (tLen > maxArmReach) armTarget.multiplyScalar(maxArmReach / tLen); rightWristPos.copy(rightShoulder).add(armTarget); }
	}
	const bool isHook = fighter.state == "STRIKING" && fighter.strikeType == "HOOK";
	const bool isUppercut = fighter.state == "STRIKING" && fighter.strikeType == "UPPERCUT";
	const V leftElbowHint = customLeftElbowHint ? *customLeftElbowHint
		: (isHook && isOrthodox) ? V().addScaledVector(L, 0.88).addScaledVector(U, 0.35).addScaledVector(F, 0.20).normalize()
		: (isUppercut && !isOrthodox) ? V().addScaledVector(F, 0.65).addScaledVector(U, -0.68).addScaledVector(L, 0.25).normalize()
		: isOrthodox ? V().addScaledVector(U, -0.94).addScaledVector(L, 0.18).addScaledVector(F, 0.25).normalize()
		: V().addScaledVector(U, -0.97).addScaledVector(L, 0.15).addScaledVector(F, 0.10).normalize();
	const V rightElbowHint = customRightElbowHint ? *customRightElbowHint
		: (isHook && !isOrthodox) ? V().addScaledVector(R, 0.88).addScaledVector(U, 0.35).addScaledVector(F, 0.20).normalize()
		: (isUppercut && isOrthodox) ? V().addScaledVector(F, 0.65).addScaledVector(U, -0.68).addScaledVector(R, 0.25).normalize()
		: !isOrthodox ? V().addScaledVector(U, -0.94).addScaledVector(R, 0.18).addScaledVector(F, 0.25).normalize()
		: V().addScaledVector(U, -0.97).addScaledVector(R, 0.15).addScaledVector(F, 0.10).normalize();
	const V leftElbowSolved = solve2BoneIK(leftShoulder, leftWristPos, 0.35, 0.31, leftElbowHint);
	const V rightElbowSolved = solve2BoneIK(rightShoulder, rightWristPos, 0.35, 0.31, rightElbowHint);
	const V leftUpperArmPos = addv(leftShoulder, leftElbowSolved).multiplyScalar(0.5);
	const V rightUpperArmPos = addv(rightShoulder, rightElbowSolved).multiplyScalar(0.5);
	const V leftForearmPos = addv(leftElbowSolved, leftWristPos).multiplyScalar(0.5);
	const V rightForearmPos = addv(rightElbowSolved, rightWristPos).multiplyScalar(0.5);
	const Quat leftUpperArmQuat = safeLimbQuat(leftShoulder, leftElbowSolved, &leftElbowHint, &F);
	const Quat rightUpperArmQuat = safeLimbQuat(rightShoulder, rightElbowSolved, &rightElbowHint, &F);
	const Quat leftForearmQuat = safeLimbQuat(leftElbowSolved, leftWristPos, &leftElbowHint, &F);
	const Quat rightForearmQuat = safeLimbQuat(rightElbowSolved, rightWristPos, &rightElbowHint, &F);
	const V leftGlovePos = leftWristPos.clone().addScaledVector(sub(leftWristPos, leftElbowSolved).normalize(), 0.08);
	const V rightGlovePos = rightWristPos.clone().addScaledVector(sub(rightWristPos, rightElbowSolved).normalize(), 0.08);
	const Quat leftGloveQuat = safeGloveQuat(leftElbowSolved, leftWristPos, F, leftGlovePronation);
	const Quat rightGloveQuat = safeGloveQuat(rightElbowSolved, rightWristPos, F, rightGlovePronation);

	BodyPose out;
	out["pelvis"] = {pelvisPos, pelvisQuat}; out["abdomen"] = {abdomenPos, abdomenQuat}; out["chest"] = {chestPos, chestQuat};
	out["neck"] = {neckPos, neckQuat}; out["head"] = {headPos, headQuat};
	out["leftUpperArm"] = {leftUpperArmPos, leftUpperArmQuat}; out["rightUpperArm"] = {rightUpperArmPos, rightUpperArmQuat};
	out["leftForearm"] = {leftForearmPos, leftForearmQuat}; out["rightForearm"] = {rightForearmPos, rightForearmQuat};
	out["leftGlove"] = {leftGlovePos, leftGloveQuat}; out["rightGlove"] = {rightGlovePos, rightGloveQuat};
	out["leftThigh"] = {leftThighPos, leftThighQuat}; out["rightThigh"] = {rightThighPos, rightThighQuat};
	out["leftShin"] = {leftShinPos, leftShinQuat}; out["rightShin"] = {rightShinPos, rightShinQuat};
	out["leftFoot"] = leftFootSolved; out["rightFoot"] = rightFootSolved;
	return out;
}

} // namespace tttc
