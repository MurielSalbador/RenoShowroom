import { useMemo } from 'react'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'

// Alfombra rectangular de boucle frente al rack de TV: 1.8 × 2.6 m (lado
// largo paralelo al panel), color arena. La textura de rulos se pinta en un
// canvas determinista y va como mapa de color + bump: con las luces del rig
// el tejido gana relieve real en vez de leerse como una manta lisa.
//
// Variantes:
//  0 → arena
//  1 → gris perla
const VARIANTES = [
  { base: '#c7b797', claro: '#d6c7a8', oscuro: '#b3a284', seed: 11 },
  { base: '#c3c6ca', claro: '#d2d5d8', oscuro: '#aaadb2', seed: 23 },
]

const ANCHO = 1.8 // X
const LARGO = 2.6 // Z

// rulos del boucle: puntos apretados en dos tonos sobre el fondo
function texturaBoucle(v) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 128
  const g = cv.getContext('2d')
  g.fillStyle = v.base
  g.fillRect(0, 0, 128, 128)
  const rng = mulberry32(v.seed)
  for (let i = 0; i < 420; i++) {
    g.fillStyle = rng() > 0.5 ? v.claro : v.oscuro
    g.beginPath()
    g.arc(entre(rng, 0, 128), entre(rng, 0, 128), entre(rng, 1.4, 3.2), 0, Math.PI * 2)
    g.fill()
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(5, 7)
  return tex
}

export default function AlfombraProcedural({ variante = 0 }) {
  const v = VARIANTES[variante] ?? VARIANTES[0]

  const mat = useMemo(() => {
    const tex = texturaBoucle(v)
    return new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: tex,
      bumpScale: 0.3,
      roughness: 1,
      metalness: 0,
      fog: false,
    })
  }, [v])

  return (
    <RoundedBox
      args={[ANCHO, 0.024, LARGO]}
      radius={0.012}
      smoothness={2}
      position={[0, 0.012, 0]}
      material={mat}
    />
  )
}
