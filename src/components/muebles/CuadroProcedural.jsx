import { useMemo } from 'react'
import * as THREE from 'three'

// Cuadro grande de arte abstracto: marco de madera oscura, fondo crema y
// formas orgánicas en tostados/terracota/carbón (estilo el render de
// referencia). Sube la mirada en paredes que quedaban vacías.
// Espacio local: el frente mira a +X (grupo interior rotado 90°).
//
// Variantes (~12% más grandes y con el borde inferior más cerca del mueble,
// para que cuadro y mueble se lean como un solo conjunto):
//  0 → vertical 1.4 × 1.72, centrado a 2.38 m: el borde inferior queda a
//      ~2.5 cm de la tapa del contenedor (1.45), no puede bajar más
//  1 → horizontal 1.7 × 1.12, centrado a 1.71 m (a ~5 cm de la tapa del
//      vajillero de 1.05)

const VARIANTES = [
  { w: 1.4, h: 1.72, cy: 2.38 },
  { w: 1.7, h: 1.12, cy: 1.71 },
]

export default function CuadroProcedural({ variante = 0 }) {
  const v = VARIANTES[variante] ?? VARIANTES[0]

  const mats = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    return {
      marco: std({ color: '#241c14', roughness: 0.5 }),
      fondo: std({ color: '#e6ddcb', roughness: 0.9 }),
      terracota: std({ color: '#b0623c', roughness: 0.9 }),
      tostado: std({ color: '#c8a276', roughness: 0.9 }),
      carbon: std({ color: '#33302c', roughness: 0.9 }),
    }
  }, [])

  const { w, h, cy } = v

  return (
    <group rotation={[0, Math.PI / 2, 0]} position={[0, 0, 0]}>
      <group position={[0, cy, 0]}>
        {/* marco + fondo */}
        <mesh material={mats.marco}>
          <boxGeometry args={[w + 0.09, h + 0.09, 0.045]} />
        </mesh>
        <mesh position={[0, 0, 0.024]} material={mats.fondo}>
          <planeGeometry args={[w, h]} />
        </mesh>

        {/* composición abstracta */}
        <mesh position={[-w * 0.14, h * 0.1, 0.028]} material={mats.tostado}>
          <circleGeometry args={[Math.min(w, h) * 0.3, 32]} />
        </mesh>
        <mesh position={[w * 0.18, -h * 0.12, 0.032]} material={mats.terracota}>
          <circleGeometry args={[Math.min(w, h) * 0.21, 32]} />
        </mesh>
        <mesh position={[w * 0.12, h * 0.22, 0.036]} rotation={[0, 0, 0.5]} material={mats.carbon}>
          <planeGeometry args={[Math.min(w, h) * 0.34, Math.min(w, h) * 0.14]} />
        </mesh>
        <mesh position={[-w * 0.22, -h * 0.26, 0.03]} rotation={[0, 0, -0.3]} material={mats.carbon}>
          <planeGeometry args={[Math.min(w, h) * 0.2, Math.min(w, h) * 0.06]} />
        </mesh>
      </group>
    </group>
  )
}
