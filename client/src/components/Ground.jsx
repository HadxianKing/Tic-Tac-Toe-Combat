import { usePlane } from '@react-three/cannon';

export function Ground() {
  const [ref] = usePlane(() => ({
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0],
  }));

  return (
    <mesh ref={ref} receiveShadow>
      <planeGeometry args={[50, 50]} />
      <meshStandardMaterial color="#3a3a3a" />
      <gridHelper args={[50, 50, '#555555', '#333333']} rotation={[Math.PI / 2, 0, 0]} />
    </mesh>
  );
}
