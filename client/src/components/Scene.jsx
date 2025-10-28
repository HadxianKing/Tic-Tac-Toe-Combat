import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/cannon';
import { OrbitControls, Sky } from '@react-three/drei';
import { Fighter } from './Fighter';
import { Ground } from './Ground';
import { TargetDummy } from './TargetDummy';

export function Scene() {
  return (
    <div style={{ width: '100vw', height: '100vh' }}>
      <Canvas
        shadows
        camera={{ position: [0, 5, 10], fov: 50 }}
        gl={{ antialias: true, alpha: false }}
      >
        <Sky sunPosition={[100, 20, 100]} />
        <ambientLight intensity={0.5} />
        <directionalLight
          position={[10, 10, 5]}
          intensity={1}
          castShadow
          shadow-mapSize={[2048, 2048]}
        />
        <pointLight position={[-10, 10, -10]} intensity={0.3} />
        
        <Physics gravity={[0, -9.81, 0]}>
          <Fighter position={[0, 1, 0]} targetPosition={[0, 0, 5]} />
          <TargetDummy position={[0, 0, 5]} />
          <Ground />
        </Physics>

        <OrbitControls 
          enablePan={false}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 2.5}
        />
      </Canvas>
      
      <div style={{
        position: 'absolute',
        bottom: '20px',
        left: '20px',
        color: 'white',
        background: 'rgba(0,0,0,0.5)',
        padding: '15px',
        borderRadius: '8px',
        fontFamily: 'monospace'
      }}>
        <div style={{ fontSize: '18px', marginBottom: '10px', fontWeight: 'bold' }}>Controls:</div>
        <div>W - Move Forward</div>
        <div>S - Move Backward</div>
        <div>A - Strafe Left</div>
        <div>D - Strafe Right</div>
        <div style={{ marginTop: '10px', fontSize: '12px', opacity: 0.8 }}>
          Character automatically faces target
        </div>
      </div>
    </div>
  );
}
