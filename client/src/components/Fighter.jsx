import { useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useAnimations } from '@react-three/drei';
import { useSphere } from '@react-three/cannon';
import * as THREE from 'three';

export function Fighter({ position = [0, 1, 0], targetPosition = [0, 0, 5] }) {
  const group = useRef();
  const [movement, setMovement] = useState({ forward: 0, strafe: 0 });
  const [velocity, setVelocity] = useState([0, 0, 0]);
  
  // Physics body - sphere collider with 85kg mass
  const [ref, api] = useSphere(() => ({
    mass: 85,
    position,
    args: [0.5], // radius of sphere collider
    fixedRotation: true,
  }));

  // Load the GLB model with animations
  // Note: Place Soldier.glb in /public/models/ directory
  const { scene, animations } = useGLTF('/models/Soldier.glb');
  const { actions, names } = useAnimations(animations, group);

  // Current animation state
  const [currentAnimation, setCurrentAnimation] = useState('Idle');

  // Subscribe to physics velocity
  useEffect(() => {
    const unsubscribe = api.velocity.subscribe((v) => setVelocity(v));
    return unsubscribe;
  }, [api.velocity]);

  // Handle keyboard input for movement
  useEffect(() => {
    const keys = {
      KeyW: false,
      KeyS: false,
      KeyA: false,
      KeyD: false,
    };

    const handleKeyDown = (e) => {
      if (keys.hasOwnProperty(e.code)) {
        keys[e.code] = true;
        updateMovement();
      }
    };

    const handleKeyUp = (e) => {
      if (keys.hasOwnProperty(e.code)) {
        keys[e.code] = false;
        updateMovement();
      }
    };

    const updateMovement = () => {
      // X-axis: forward/back (W/S)
      const forward = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
      // Y-axis: strafe left/right (A/D)
      const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      setMovement({ forward, strafe });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Play animations based on movement
  useEffect(() => {
    const speed = Math.sqrt(velocity[0] ** 2 + velocity[2] ** 2);
    let newAnimation = 'Idle';

    if (speed > 0.1) {
      newAnimation = speed > 3 ? 'Run' : 'Walk';
    }

    if (newAnimation !== currentAnimation) {
      const current = actions[currentAnimation];
      const next = actions[newAnimation];

      if (current) current.fadeOut(0.3);
      if (next) {
        next.reset().fadeIn(0.3).play();
      }
      setCurrentAnimation(newAnimation);
    }
  }, [velocity, actions, currentAnimation]);

  // Start idle animation on mount
  useEffect(() => {
    if (actions.Idle) {
      actions.Idle.play();
    }
  }, [actions]);

  useFrame(() => {
    if (!ref.current || !group.current) return;

    // Calculate direction to target
    const fighterPos = new THREE.Vector3();
    ref.current.getWorldPosition(fighterPos);
    const target = new THREE.Vector3(...targetPosition);
    const direction = new THREE.Vector3().subVectors(target, fighterPos).normalize();

    // Always face the target
    const angle = Math.atan2(direction.x, direction.z);
    group.current.rotation.y = angle;

    // Apply movement relative to facing direction
    const moveSpeed = 5;
    const forward = new THREE.Vector3(
      Math.sin(angle) * movement.forward,
      0,
      Math.cos(angle) * movement.forward
    );
    const strafe = new THREE.Vector3(
      Math.cos(angle) * movement.strafe,
      0,
      -Math.sin(angle) * movement.strafe
    );

    const moveVector = forward.add(strafe).multiplyScalar(moveSpeed);
    api.velocity.set(moveVector.x, velocity[1], moveVector.z);

    // Sync visual model with physics body
    group.current.position.copy(ref.current.position);
  });

  return (
    <group ref={ref}>
      <primitive ref={group} object={scene} />
    </group>
  );
}

// Preload the model
useGLTF.preload('/models/Soldier.glb');
