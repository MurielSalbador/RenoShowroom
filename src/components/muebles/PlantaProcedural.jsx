import { useMemo } from 'react'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'

// Planta de interior procedural: maceta de cerámica, troncos finos inclinados
// y follaje de esferas achatadas en verdes oliva. El jitter es determinista
// (seed por variante) así cada anchor puede tener su ejemplar distinto.
//
// Variantes (macetas en tonos de cemento, facetadas):
//  0 → alta ~2.2 m y frondosa, maceta clara (tipo ficus lyrata)
//  1 → media ~1.35 m, maceta gris oscuro
//  2 → alta ~1.8 m, copa más abierta (tipo olivo), otra seed

const VARIANTES = [
  { altura: 2.2, maceta: '#8d8880', copas: 20, seed: 17 },
  { altura: 1.35, maceta: '#57534c', copas: 8, seed: 29 },
  { altura: 1.8, maceta: '#96918a', copas: 10, seed: 43 },
]

const VERDES = ['#4f5d3d', '#5c6b47', '#44523a', '#66714c']

export default function PlantaProcedural({ variante = 0 }) {
  const v = VARIANTES[variante] ?? VARIANTES[0]

  const { mats, troncos } = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    const mats = {
      // flatShading: las facetas del torneado se leen como cemento colado
      maceta: std({ color: v.maceta, roughness: 0.95, flatShading: true }),
      tierra: std({ color: '#2a211a', roughness: 1 }),
      tronco: std({ color: '#4a3a28', roughness: 1 }),
      hojas: VERDES.map((c) => std({ color: c, roughness: 1 })),
    }

    const rng = mulberry32(v.seed)
    const hTronco = v.altura * 0.55
    const escala = v.altura / 2

    // Las copas cuelgan de CADA tronco (hijas del grupo inclinado), no del
    // eje central: como los troncos se inclinan al azar, generarlas alrededor
    // del centro dejaba puntas de palo peladas asomando fuera del follaje.
    // La primera copa de cada tronco va SIEMPRE en la punta y es la mayor.
    const porTronco = Math.max(2, Math.round(v.copas / 3))
    const troncos = Array.from({ length: 3 }, () => {
      const largo = hTronco * entre(rng, 0.8, 1.05)
      const copas = Array.from({ length: porTronco }, (_, j) => {
        const enPunta = j === 0
        return {
          pos: [
            enPunta ? 0 : entre(rng, -0.16, 0.16) * escala,
            enPunta ? largo : largo * entre(rng, 0.78, 0.98),
            enPunta ? 0 : entre(rng, -0.16, 0.16) * escala,
          ],
          r: (enPunta ? entre(rng, 0.16, 0.22) : entre(rng, 0.11, 0.18)) * escala,
          // escala no uniforme + vuelco lateral: rompe la lectura "esfera"
          escX: entre(rng, 0.82, 1.15),
          escY: entre(rng, 0.5, 0.68),
          escZ: entre(rng, 0.82, 1.15),
          rotY: entre(rng, 0, Math.PI),
          rotZ: entre(rng, -0.25, 0.25),
          mat: Math.floor(entre(rng, 0, VERDES.length)) % VERDES.length,
        }
      })
      return {
        largo,
        copas,
        rot: [entre(rng, -0.14, 0.14), entre(rng, 0, Math.PI * 2), entre(rng, -0.14, 0.14)],
        x: entre(rng, -0.04, 0.04),
        z: entre(rng, -0.04, 0.04),
      }
    })

    return { mats, troncos }
  }, [v])

  const hMaceta = v.altura * 0.16

  return (
    <group>
      {/* maceta troncocónica + tierra */}
      <mesh position={[0, hMaceta / 2, 0]} material={mats.maceta}>
        <cylinderGeometry args={[hMaceta * 0.62, hMaceta * 0.5, hMaceta, 20]} />
      </mesh>
      <mesh position={[0, hMaceta - 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.tierra}>
        <circleGeometry args={[hMaceta * 0.56, 20]} />
      </mesh>

      {/* troncos inclinados, cada uno con su follaje en la punta */}
      {troncos.map((t, i) => (
        <group key={i} position={[t.x, hMaceta - 0.02, t.z]} rotation={t.rot}>
          <mesh position={[0, t.largo / 2, 0]} material={mats.tronco}>
            <cylinderGeometry args={[0.008, 0.016, t.largo, 6]} />
          </mesh>
          {t.copas.map((c, j) => (
            <mesh
              key={j}
              position={c.pos}
              rotation={[0, c.rotY, c.rotZ]}
              scale={[c.escX, c.escY, c.escZ]}
              material={mats.hojas[c.mat]}
            >
              <sphereGeometry args={[c.r, 8, 6]} />
            </mesh>
          ))}
        </group>
      ))}

      <ContactShadows position={[0, 0.008, 0]} scale={[1.2, 1.2]} opacity={0.35} blur={2.2} far={0.5} resolution={128} frames={1} />
    </group>
  )
}
