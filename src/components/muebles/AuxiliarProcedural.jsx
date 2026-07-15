import { useMemo } from 'react'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'

// Mesa auxiliar redonda para el rincón de lectura: tapa de nogal sobre pie
// central de metal negro, con una lámpara de mesa chica encendida y un libro.
// Solo decorativa (una única variante).
export default function AuxiliarProcedural() {
  const mats = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    return {
      madera: std({ color: '#5a4330', roughness: 0.5 }),
      metal: std({ color: '#1c1712', roughness: 0.5, metalness: 0.4 }),
      pantalla: std({
        color: '#e8dcc4',
        roughness: 0.9,
        side: THREE.DoubleSide,
        emissive: '#ffb35c',
        emissiveIntensity: 0.4,
      }),
      luz: new THREE.MeshBasicMaterial({ color: '#ffd9a0', fog: false }),
      libro: std({ color: '#8e6f52', roughness: 0.85 }),
      taza: std({ color: '#ece7dd', roughness: 0.6 }),
    }
  }, [])

  return (
    <group>
      {/* pie central + base + tapa */}
      <mesh position={[0, 0.015, 0]} material={mats.metal}>
        <cylinderGeometry args={[0.16, 0.18, 0.03, 24]} />
      </mesh>
      <mesh position={[0, 0.24, 0]} material={mats.metal}>
        <cylinderGeometry args={[0.022, 0.022, 0.44, 12]} />
      </mesh>
      <mesh position={[0, 0.475, 0]} material={mats.madera}>
        <cylinderGeometry args={[0.29, 0.29, 0.035, 28]} />
      </mesh>

      {/* lámpara de mesa chica, encendida */}
      <group position={[-0.08, 0.492, -0.05]}>
        <mesh position={[0, 0.012, 0]} material={mats.metal}>
          <cylinderGeometry args={[0.055, 0.06, 0.025, 20]} />
        </mesh>
        <mesh position={[0, 0.14, 0]} material={mats.metal}>
          <cylinderGeometry args={[0.008, 0.008, 0.24, 8]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={mats.pantalla}>
          <cylinderGeometry args={[0.075, 0.105, 0.16, 24, 1, true]} />
        </mesh>
        <mesh position={[0, 0.255, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.luz}>
          <circleGeometry args={[0.07, 20]} />
        </mesh>
      </group>

      {/* libro apoyado + taza */}
      <mesh position={[0.12, 0.508, 0.1]} rotation={[0, 0.5, 0]} material={mats.libro}>
        <boxGeometry args={[0.2, 0.028, 0.15]} />
      </mesh>
      <mesh position={[0.15, 0.522, -0.13]} material={mats.taza}>
        <cylinderGeometry args={[0.032, 0.027, 0.06, 16]} />
      </mesh>

      <ContactShadows position={[0, 0.008, 0]} scale={[0.9, 0.9]} opacity={0.32} blur={2.2} far={0.5} resolution={128} frames={1} />
    </group>
  )
}
