import { useMemo } from 'react'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { texturaGlowPiso, texturaWashLineal } from '../../utils/glow.js'

// Lámpara de pie procedural (solo decorativa, no entra en la selección):
// base circular oscura, caño fino y pantalla de lino con brillo cálido
// adentro para que se lea "prendida" contra el atardecer del ventanal.
// La bombilla es HDR (pasa el umbral del Bloom, 0.85) y proyecta un charco
// aditivo sobre el piso: el GLB horneado es unlit, ninguna luz real lo pinta.
export default function LamparaProcedural() {
  const mats = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    const luz = new THREE.MeshBasicMaterial({ fog: false })
    luz.color.setRGB(2.3, 1.55, 0.8) // HDR: pasa el umbral del Bloom (0.85)
    return {
      metal: std({ color: '#1c1712', roughness: 0.5, metalness: 0.4 }),
      pantalla: std({
        color: '#e8dcc4',
        roughness: 0.9,
        side: THREE.DoubleSide,
        emissive: '#ffb35c',
        emissiveIntensity: 0.7,
      }),
      // disco emisivo interior: la "bombilla" encendida
      luz,
      charco: new THREE.MeshBasicMaterial({
        map: texturaGlowPiso(),
        color: '#b96a2a',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
      cono: new THREE.MeshBasicMaterial({
        map: texturaWashLineal(),
        color: '#c07535',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        opacity: 0.55,
      }),
    }
  }, [])

  return (
    <group>
      {/* base */}
      <mesh position={[0, 0.015, 0]} material={mats.metal}>
        <cylinderGeometry args={[0.16, 0.17, 0.03, 28]} />
      </mesh>
      {/* caño */}
      <mesh position={[0, 0.72, 0]} material={mats.metal}>
        <cylinderGeometry args={[0.014, 0.014, 1.38, 12]} />
      </mesh>
      {/* pantalla troncocónica abierta */}
      <mesh position={[0, 1.42, 0]} material={mats.pantalla}>
        <cylinderGeometry args={[0.17, 0.22, 0.34, 28, 1, true]} />
      </mesh>
      {/* resplandor interior */}
      <mesh position={[0, 1.32, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.luz}>
        <circleGeometry args={[0.16, 24]} />
      </mesh>
      {/* baño cálido sobre el piso alrededor de la base */}
      <mesh position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mats.charco}>
        <planeGeometry args={[1.5, 1.5]} />
      </mesh>

      {/* cono de luz sobre la pared de atrás (+X local, a ~0.5 m en el
          living): wash hacia arriba y hacia abajo desde la pantalla. Si la
          lámpara se muda lejos de una pared, quitar estos dos planos */}
      <group position={[0.47, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 2.25, 0]} rotation={[0, 0, Math.PI]} material={mats.cono}>
          <planeGeometry args={[0.9, 1.5]} />
        </mesh>
        <mesh position={[0, 0.72, 0]} material={mats.cono}>
          <planeGeometry args={[0.9, 1.3]} />
        </mesh>
      </group>

      <ContactShadows position={[0, 0.008, 0]} scale={[0.9, 0.9]} opacity={0.35} blur={2.2} far={0.5} resolution={128} frames={1} />
    </group>
  )
}
