import { useMemo } from 'react'
import { RoundedBox, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'

// Butaca "barrel" procedural a juego con el sofá: base redondeada, respaldo
// envolvente en tres segmentos y almohadón lumbar de acento. Espacio local:
// el frente mira a -Z (igual que el sofá; el rotY del anchor la orienta).
//
// Variantes:
//  0 → crema con lumbar terracota
//  1 → crema arena con lumbar oliva
//  2 → gris topo con lumbar crudo

const VARIANTES = [
  { tela: '#e0d6c4', lumbar: '#c8916f' },
  { tela: '#d8cdb8', lumbar: '#8a8a6a' },
  { tela: '#b5aca0', lumbar: '#d9c9b2' },
]

export default function SillonProcedural({ variante = 0 }) {
  const v = VARIANTES[variante] ?? VARIANTES[0]

  const { matTela, matLumbar } = useMemo(() => {
    const std = (color) =>
      new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0, fog: false })
    return { matTela: std(v.tela), matLumbar: std(v.lumbar) }
  }, [v.tela, v.lumbar])

  // jitter determinista para que las tres butacas no sean clones perfectos
  const jit = useMemo(() => {
    const rng = mulberry32(53 + variante * 71)
    return {
      rotLumbar: [-0.18 + entre(rng, -0.04, 0.04), entre(rng, -0.25, 0.25), entre(rng, -0.08, 0.08)],
      escCojin: entre(rng, 0.98, 1.02),
    }
  }, [variante])

  return (
    <group>
      {/* base */}
      <RoundedBox args={[0.82, 0.34, 0.78]} radius={0.09} smoothness={4} position={[0, 0.19, 0]} material={matTela} />
      {/* cojín de asiento */}
      <RoundedBox
        args={[0.64, 0.15, 0.6]}
        radius={0.06}
        smoothness={4}
        position={[0, 0.42, -0.04]}
        scale={jit.escCojin}
        material={matTela}
      />
      {/* respaldo envolvente: segmento central + dos laterales angulados */}
      <RoundedBox args={[0.62, 0.5, 0.2]} radius={0.09} smoothness={4} position={[0, 0.58, 0.29]} rotation={[-0.1, 0, 0]} material={matTela} />
      <RoundedBox args={[0.2, 0.46, 0.62]} radius={0.09} smoothness={4} position={[-0.33, 0.55, 0.1]} rotation={[0, 0.28, -0.04]} material={matTela} />
      <RoundedBox args={[0.2, 0.46, 0.62]} radius={0.09} smoothness={4} position={[0.33, 0.55, 0.1]} rotation={[0, -0.28, 0.04]} material={matTela} />
      {/* almohadón lumbar de acento */}
      <RoundedBox
        args={[0.42, 0.32, 0.13]}
        radius={0.07}
        smoothness={4}
        position={[0, 0.6, 0.2]}
        rotation={jit.rotLumbar}
        material={matLumbar}
      />

      <ContactShadows position={[0, 0.008, 0]} scale={[1.5, 1.5]} opacity={0.38} blur={2.4} far={0.6} resolution={128} frames={1} />
    </group>
  )
}
