import { useMemo } from 'react'
import * as THREE from 'three'
import { texturaWashLineal } from '../utils/glow.js'

// Detalles de luz del living que el GLB horneado no trae: luz indirecta de
// cortinero sobre los dos paños de cortina del ventanal. Coordenadas del
// bake (blender_bake_living.py, y_blender → z_three): cortinas en z ≈ -4.30
// con paños en x −4…−2.75 y 2.75…4, de piso a techo (h 4.94).
// Cero luces reales: tira HDR (el Bloom le pone el halo) + wash aditivo.
const PANOS = [
  { x: -3.38, ancho: 1.15 },
  { x: 3.38, ancho: 1.15 },
]

export default function DetallesLiving() {
  const mats = useMemo(() => {
    const tira = new THREE.MeshBasicMaterial({ fog: false })
    tira.color.setRGB(2.3, 1.55, 0.8) // HDR: pasa el umbral del Bloom (0.85)
    const wash = new THREE.MeshBasicMaterial({
      map: texturaWashLineal(),
      color: '#c8813e',
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      opacity: 0.5,
    })
    return { tira, wash }
  }, [])

  return (
    <group>
      {PANOS.map((p, i) => (
        <group key={i} position={[p.x, 0, 0]}>
          {/* tira escondida en el cortinero, pegada al borde superior */}
          <mesh position={[0, 4.8, -4.24]} material={mats.tira}>
            <boxGeometry args={[p.ancho, 0.018, 0.018]} />
          </mesh>
          {/* caída de la luz sobre la tela */}
          <mesh position={[0, 3.85, -4.22]} material={mats.wash}>
            <planeGeometry args={[p.ancho, 1.85]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
