import { useMemo } from 'react'
import { RoundedBox, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'

// Mesa de centro procedural: bloque bajo macizo con base retraída para que
// "flote" 2 cm, más decoración fija (libros, jarrón con ramas secas, taza).
//
// Variantes:
//  0 → bloque roble claro
//  1 → nogal oscuro con bandeja
//  2 → doble módulo desfasado en dos alturas

const VARIANTES = [
  { color: '#c9a878' },
  { color: '#6b4a33', bandeja: true },
  { color: '#c9a878', doble: true },
]

const COLORES_LIBROS = ['#e7ddc9', '#8e9296', '#5b6b7d']

// Decoración apoyada sobre la tapa (yTapa = altura de la superficie).
function Decoracion({ yTapa, conBandeja }) {
  const rng = useMemo(() => mulberry32(37), [])

  const { perfilJarron, ramas, libros, mats } = useMemo(() => {
    // jarrón panzón por revolución
    const perfilJarron = [
      [0, 0], [0.055, 0.004], [0.088, 0.045], [0.102, 0.12],
      [0.088, 0.2], [0.056, 0.26], [0.044, 0.3], [0.05, 0.33],
    ].map(([x, y]) => new THREE.Vector2(x, y))

    const ramas = Array.from({ length: 6 }, (_, i) => {
      const ang = (i / 6) * Math.PI * 2 + entre(rng, -0.4, 0.4)
      return {
        largo: entre(rng, 0.42, 0.68),
        rot: [entre(rng, 0.12, 0.42) * Math.cos(ang), ang, entre(rng, 0.12, 0.42) * Math.sin(ang)],
      }
    })

    const libros = [
      { args: [0.34, 0.032, 0.25], rotY: entre(rng, -0.18, 0.18) },
      { args: [0.3, 0.028, 0.22], rotY: entre(rng, -0.25, 0.25) },
      { args: [0.26, 0.04, 0.19], rotY: entre(rng, -0.2, 0.2) },
    ]

    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    const mats = {
      jarron: std({ color: '#d6c3a5', roughness: 0.9, side: THREE.DoubleSide }),
      rama: std({ color: '#3f2f20', roughness: 1 }),
      taza: std({ color: '#ece7dd', roughness: 0.6 }),
      bandeja: std({ color: '#2e2a26', roughness: 0.7 }),
      libros: COLORES_LIBROS.map((c) => std({ color: c, roughness: 0.85 })),
    }
    return { perfilJarron, ramas, libros, mats }
  }, [rng])

  return (
    <group position={[0, yTapa, 0]}>
      {conBandeja && (
        <RoundedBox args={[0.62, 0.025, 0.42] } radius={0.01} smoothness={2} position={[0.12, 0.0125, 0.02]} material={mats.bandeja} />
      )}
      <group position={[0, conBandeja ? 0.025 : 0, 0]}>
        {/* pila de libros */}
        <group position={[-0.5, 0, 0.08]}>
          {libros.map((l, i) => (
            <mesh
              key={i}
              position={[0, l.args[1] / 2 + libros.slice(0, i).reduce((a, b) => a + b.args[1], 0), 0]}
              rotation={[0, l.rotY, 0]}
              material={mats.libros[i % mats.libros.length]}
            >
              <boxGeometry args={l.args} />
            </mesh>
          ))}
        </group>

        {/* jarrón de cerámica con ramas secas */}
        <group position={[0.28, 0, -0.12]}>
          <mesh material={mats.jarron}>
            <latheGeometry args={[perfilJarron, 24]} />
          </mesh>
          {ramas.map((r, i) => (
            <group key={i} position={[0, 0.3, 0]} rotation={r.rot}>
              <mesh position={[0, r.largo / 2, 0]} material={mats.rama}>
                <cylinderGeometry args={[0.0028, 0.0045, r.largo, 5]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* taza chica */}
        <mesh position={[-0.05, 0.034, 0.28]} material={mats.taza}>
          <cylinderGeometry args={[0.036, 0.03, 0.068, 20]} />
        </mesh>
      </group>
    </group>
  )
}

export default function MesaProcedural({ variante = 0 }) {
  const v = VARIANTES[variante] ?? VARIANTES[0]

  const matMadera = useMemo(
    () => new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.55, metalness: 0, fog: false }),
    [v.color],
  )
  const matMaderaOscura = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#b0905f', roughness: 0.55, metalness: 0, fog: false }),
    [],
  )
  const matBase = useMemo(
    () => new THREE.MeshStandardMaterial({ color: '#1c1712', roughness: 0.9, metalness: 0, fog: false }),
    [],
  )

  // el bloque flota 2 cm sobre una base retraída oscura
  const FLOTE = 0.02

  return (
    <group>
      {v.doble ? (
        <>
          {/* dos módulos desfasados en altura */}
          <mesh position={[-0.35, FLOTE / 2 + 0.005, 0.12]} material={matBase}>
            <boxGeometry args={[1.0, 0.012, 0.6]} />
          </mesh>
          <RoundedBox args={[1.3, 0.3, 0.88]} radius={0.02} smoothness={4} position={[-0.35, FLOTE + 0.15, 0.12]} material={matMadera} />
          <mesh position={[0.55, FLOTE / 2 + 0.005, -0.14]} material={matBase}>
            <boxGeometry args={[0.7, 0.012, 0.45]} />
          </mesh>
          <RoundedBox args={[1.0, 0.42, 0.68]} radius={0.02} smoothness={4} position={[0.55, FLOTE + 0.21, -0.14]} material={matMaderaOscura} />
          {/* la deco va sobre el módulo bajo (tapa a 0.32) */}
          <group position={[-0.35, 0, 0.12]}>
            <Decoracion yTapa={FLOTE + 0.3} conBandeja={false} />
          </group>
        </>
      ) : (
        <>
          <mesh position={[0, FLOTE / 2 + 0.005, 0]} material={matBase}>
            <boxGeometry args={[1.8, 0.012, 0.7]} />
          </mesh>
          {/* 2.1 m de largo: proporción acorde al tamaño del living */}
          <RoundedBox args={[2.1, 0.34, 1.0]} radius={0.02} smoothness={4} position={[0, FLOTE + 0.17, 0]} material={matMadera} />
          <Decoracion yTapa={FLOTE + 0.34} conBandeja={!!v.bandeja} />
        </>
      )}

      <ContactShadows position={[0, 0.008, 0]} scale={[2.8, 1.9]} opacity={0.4} blur={2.6} far={0.7} resolution={256} frames={1} />
    </group>
  )
}
