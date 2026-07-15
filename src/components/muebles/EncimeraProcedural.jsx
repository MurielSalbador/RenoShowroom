import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

// Decoración de encimera para el vajillero: dos libros grandes, una bandeja
// oscura y un jarrón de cerámica. "Menos es más": tres piezas centradas que
// entran en la variante de 900 mm (y quedan centradas en 1800/2700, porque
// los GLB se normalizan al centro). NO toca el GLB: vive en su propio anchor
// apoyado a la altura de la tapa (y=1.05 en el JSON, igual en toda variante).
// Espacio local: igual que los GLB, frente +X; se distribuye a lo largo de Z.
export default function EncimeraProcedural() {
  const { mats, perfilJarron } = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    const mats = {
      libro: std({ color: '#e7ddc9', roughness: 0.85 }),
      libroOscuro: std({ color: '#3a3733', roughness: 0.85 }),
      jarron: std({ color: '#d6c3a5', roughness: 0.9, side: THREE.DoubleSide }),
      bandeja: std({ color: '#2e2a26', roughness: 0.7 }),
    }
    // botella panzona de cerámica, por revolución
    const perfilJarron = [
      [0, 0], [0.05, 0.004], [0.08, 0.05], [0.09, 0.13],
      [0.07, 0.22], [0.035, 0.3], [0.028, 0.36], [0.034, 0.39],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    return { mats, perfilJarron }
  }, [])

  return (
    <group>
      {/* pila de dos libros grandes */}
      <group position={[0.02, 0, -0.24]}>
        <mesh position={[0, 0.02, 0]} rotation={[0, 0.12, 0]} material={mats.libro}>
          <boxGeometry args={[0.26, 0.04, 0.34]} />
        </mesh>
        <mesh position={[0, 0.055, 0]} rotation={[0, -0.08, 0]} material={mats.libroOscuro}>
          <boxGeometry args={[0.23, 0.03, 0.3]} />
        </mesh>
      </group>

      {/* bandeja con el jarrón encima */}
      <RoundedBox args={[0.3, 0.022, 0.44]} radius={0.01} smoothness={2} position={[0, 0.011, 0.12]} material={mats.bandeja} />
      <group position={[0, 0.022, 0.2]}>
        <mesh material={mats.jarron}>
          <latheGeometry args={[perfilJarron, 20]} />
        </mesh>
      </group>
    </group>
  )
}
