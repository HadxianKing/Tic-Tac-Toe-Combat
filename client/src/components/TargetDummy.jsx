import { useBox } from '@react-three/cannon';

export function TargetDummy({ position = [0, 0, 5] }) {
  const [ref] = useBox(() => ({
    mass: 100,
    position: [position[0], position[1] + 1, position[2]],
    args: [0.8, 1.8, 0.5], // width, height, depth
  }));

  return (
    <mesh ref={ref} castShadow>
      <boxGeometry args={[0.8, 1.8, 0.5]} />
      <meshStandardMaterial color="#cc4444" />
    </mesh>
  );
}
