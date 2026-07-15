import { useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'

// Deco de apoyo para las tapas de los GLB (rack de TV, contenedor): piezas
// simples que rompen la rigidez de las superficies vacías. Igual que la
// encimera del vajillero, vive en su propio anchor a la altura de la tapa y
// NO toca el GLB. Espacio local: frente +X, se distribuye a lo largo de Z.
//
// Variantes:
//  0 → jarrón de cerámica texturizada con ramas de pampa grass (rack TV)
//  1 → pila de libros de diseño + cuenco de cerámica oscura (contenedor)

export default function DecoProcedural({ variante = 0 }) {
  const { mats, perfiles, ramas } = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    const mats = {
      // flatShading: las facetas del torneado se leen como cerámica artesanal
      jarron: std({ color: '#c9b294', roughness: 0.95, flatShading: true, side: THREE.DoubleSide }),
      tallo: std({ color: '#9a7f56', roughness: 1 }),
      pluma: std({ color: '#e8dcc2', roughness: 1 }),
      libroClaro: std({ color: '#e7ddc9', roughness: 0.85 }),
      libroTerra: std({ color: '#8a5a42', roughness: 0.85 }),
      libroOscuro: std({ color: '#3a3733', roughness: 0.85 }),
      cuenco: std({ color: '#46413a', roughness: 0.8, flatShading: true, side: THREE.DoubleSide }),
    }
    const perfiles = {
      // jarrón panzón de boca angosta, alto 0.34
      jarron: [
        [0, 0], [0.06, 0.005], [0.088, 0.06], [0.098, 0.16],
        [0.078, 0.26], [0.046, 0.31], [0.04, 0.34],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
      // cuenco bajo y abierto
      cuenco: [
        [0, 0], [0.05, 0.004], [0.088, 0.032], [0.1, 0.075],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    }
    // ramas de pampa: abanico determinista alrededor de la boca del jarrón
    const rng = mulberry32(7)
    const ramas = Array.from({ length: 5 }, () => ({
      largo: entre(rng, 0.34, 0.48),
      rotX: entre(rng, -0.3, 0.3),
      rotZ: entre(rng, -0.32, 0.12),
      rotY: entre(rng, 0, Math.PI * 2),
    }))
    return { mats, perfiles, ramas }
  }, [])

  if (variante === 1) {
    return (
      <group>
        {/* pila de tres libros de diseño, apenas girados entre sí */}
        <group position={[0, 0, -0.14]}>
          <mesh position={[0, 0.019, 0]} rotation={[0, 0.1, 0]} material={mats.libroClaro}>
            <boxGeometry args={[0.24, 0.038, 0.31]} />
          </mesh>
          <mesh position={[0, 0.052, 0]} rotation={[0, -0.14, 0]} material={mats.libroTerra}>
            <boxGeometry args={[0.22, 0.028, 0.28]} />
          </mesh>
          <mesh position={[0.01, 0.078, 0]} rotation={[0, 0.05, 0]} material={mats.libroOscuro}>
            <boxGeometry args={[0.19, 0.024, 0.25]} />
          </mesh>
        </group>
        {/* cuenco de cerámica oscura */}
        <mesh position={[0, 0, 0.18]} material={mats.cuenco}>
          <latheGeometry args={[perfiles.cuenco, 16]} />
        </mesh>
      </group>
    )
  }

  return (
    <group>
      <mesh material={mats.jarron}>
        <latheGeometry args={[perfiles.jarron, 14]} />
      </mesh>
      {/* cada rama: tallo fino con la pluma alargada en la punta */}
      {ramas.map((r, i) => (
        <group key={i} position={[0, 0.3, 0]} rotation={[r.rotX, r.rotY, r.rotZ]}>
          <mesh position={[0, r.largo / 2, 0]} material={mats.tallo}>
            <cylinderGeometry args={[0.0025, 0.004, r.largo, 5]} />
          </mesh>
          <mesh position={[0, r.largo + 0.09, 0]} scale={[1, 3.2, 1]} material={mats.pluma}>
            <sphereGeometry args={[0.032, 7, 6]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}
