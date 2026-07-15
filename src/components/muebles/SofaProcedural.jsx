import { useMemo } from 'react'
import { RoundedBox, ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'

// Sofá en L procedural estilo el render de referencia: módulos bajos de tela
// beige, mullidos. Todo RoundedBox con jitter determinista (seed fija) para
// que no se vea CAD. Espacio local: el frente mira a -Z (el rotY del anchor
// lo orienta en el mundo).
//
// Variantes:
//  0 → beige #d9cfbf, chaise a la izquierda
//  1 → gris topo #b5aca0, chaise a la derecha
//  2 → beige claro, sin chaise: 2 módulos + banqueta suelta

const VARIANTES = [
  { color: '#d9cfbf', chaise: -1, modulos: 3 },
  { color: '#b5aca0', chaise: 1, modulos: 3 },
  { color: '#e2d9c8', chaise: 0, modulos: 2, banqueta: true },
]

// lino claro, verde oliva, terracota, arena y carbón: rompen el monocromo
// marrón del ambiente sin pelearse con la madera
const PALETA_ALMOHADONES = ['#e3dbc8', '#8a8a6a', '#c8916f', '#cfc3ae', '#3a3733']

const ANCHO = 2.9
const PROF = 1.05
const ALTO_BASE = 0.3 // plataforma; con almohadón el asiento queda en ~0.44

export default function SofaProcedural({ variante = 0 }) {
  const v = VARIANTES[variante] ?? VARIANTES[0]

  const { matTela, matsAlmohadon, matManta } = useMemo(() => {
    // fog:false → la niebla exponencial es solo para el exterior
    const matTela = new THREE.MeshStandardMaterial({
      color: v.color,
      roughness: 1,
      metalness: 0,
      fog: false,
    })
    const matsAlmohadon = PALETA_ALMOHADONES.map(
      (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, fog: false }),
    )
    const matManta = new THREE.MeshStandardMaterial({
      color: '#efe7d4',
      roughness: 1,
      metalness: 0,
      fog: false,
    })
    return { matTela, matsAlmohadon, matManta }
  }, [v.color])

  // Layout determinista: jitter de rotación/escala con seed fija por variante
  const layout = useMemo(() => {
    const rng = mulberry32(11 + variante * 101)
    const s = v.chaise // -1 izq, 1 der, 0 sin chaise

    const bases = []
    const cojines = [] // almohadones de asiento
    const respaldos = [] // almohadones de respaldo
    const brazos = []

    if (v.modulos === 3) {
      bases.push({ args: [ANCHO, ALTO_BASE, PROF], pos: [0, ALTO_BASE / 2, 0] })
      const xs = [-0.967, 0, 0.967]
      for (const x of xs) {
        const esChaise = s !== 0 && Math.sign(x) === s && x !== 0
        if (esChaise) {
          // extensión del módulo hacia la ventana (-Z): total ~1.7 de fondo
          bases.push({ args: [0.92, ALTO_BASE, 0.68], pos: [x, ALTO_BASE / 2, -0.86] })
          cojines.push({
            args: [0.9, 0.16, 1.55],
            pos: [x, ALTO_BASE + 0.08, -0.37],
            rotY: entre(rng, -0.02, 0.02),
            escala: entre(rng, 0.99, 1.01),
          })
        } else {
          cojines.push({
            args: [0.92, 0.16, 0.82],
            pos: [x, ALTO_BASE + 0.08, -0.03],
            rotY: entre(rng, -0.035, 0.035),
            escala: entre(rng, 0.98, 1.02),
          })
        }
        respaldos.push({
          args: [0.9, 0.42, 0.2],
          pos: [x, 0.57, 0.33],
          rotX: -0.12 + entre(rng, -0.03, 0.03),
          rotY: entre(rng, -0.03, 0.03),
          escala: entre(rng, 0.97, 1.02),
        })
      }
      // brazo bajo solo en la punta opuesta al chaise
      brazos.push({ args: [0.24, 0.56, PROF], pos: [-s * (ANCHO / 2 + 0.11), 0.28, 0] })
    } else {
      // variante 2: dos módulos sueltos con una junta visible
      for (const lado of [-1, 1]) {
        bases.push({ args: [1.42, ALTO_BASE, PROF], pos: [lado * 0.725, ALTO_BASE / 2, 0] })
      }
      const xs = [-1.08, -0.37, 0.37, 1.08]
      for (const x of xs) {
        cojines.push({
          args: [0.68, 0.16, 0.82],
          pos: [x, ALTO_BASE + 0.08, -0.03],
          rotY: entre(rng, -0.04, 0.04),
          escala: entre(rng, 0.98, 1.02),
        })
        respaldos.push({
          args: [0.66, 0.42, 0.2],
          pos: [x, 0.57, 0.33],
          rotX: -0.12 + entre(rng, -0.03, 0.03),
          rotY: entre(rng, -0.04, 0.04),
          escala: entre(rng, 0.97, 1.02),
        })
      }
      brazos.push({ args: [0.24, 0.56, PROF], pos: [-(ANCHO / 2 + 0.11), 0.28, 0] })
      brazos.push({ args: [0.24, 0.56, PROF], pos: [ANCHO / 2 + 0.11, 0.28, 0] })
    }

    // almohadones decorativos apoyados contra el respaldo, rotados al azar
    const decorativos = []
    const xsDeco = v.modulos === 3 ? [-1.12, -0.5, 0.2, 0.9] : [-1.1, -0.45, 0.5, 1.05]
    xsDeco.forEach((x, i) => {
      decorativos.push({
        args: [entre(rng, 0.42, 0.5), entre(rng, 0.4, 0.46), 0.17],
        pos: [x + entre(rng, -0.04, 0.04), 0.63, 0.3],
        rot: [-0.16 + entre(rng, -0.05, 0.05), entre(rng, -0.16, 0.16), entre(rng, -0.12, 0.12)],
        mat: i % matsAlmohadon.length,
      })
    })
    if (s !== 0) {
      // uno más en el rincón del chaise, cruzado
      decorativos.push({
        args: [0.46, 0.42, 0.17],
        pos: [s * 0.967, 0.62, 0.28],
        rot: [-0.2, s * 0.5 + entre(rng, -0.1, 0.1), entre(rng, -0.1, 0.1)],
        mat: 2,
      })
    }

    const banqueta = v.banqueta
      ? { pos: [-0.55, 0, -1.35], rotY: entre(rng, -0.25, -0.1) }
      : null

    // manta de lino claro plegada sobre el chaise: textura y calidez
    const manta =
      s !== 0
        ? { pos: [s * 0.967, 0.475, -0.72], rotY: s * 0.14 + entre(rng, -0.05, 0.05) }
        : null

    return { bases, cojines, respaldos, brazos, decorativos, banqueta, manta }
  }, [variante, v, matsAlmohadon])

  return (
    <group>
      {/* bases y respaldo estructural */}
      {layout.bases.map((b, i) => (
        <RoundedBox key={`b${i}`} args={b.args} radius={0.07} smoothness={4} position={b.pos} material={matTela} />
      ))}
      <RoundedBox
        args={[ANCHO, 0.5, 0.28]}
        radius={0.09}
        smoothness={4}
        position={[0, 0.5, 0.385]}
        material={matTela}
      />
      {layout.brazos.map((b, i) => (
        <RoundedBox key={`br${i}`} args={b.args} radius={0.09} smoothness={4} position={b.pos} material={matTela} />
      ))}

      {/* almohadones de asiento */}
      {layout.cojines.map((c, i) => (
        <RoundedBox
          key={`c${i}`}
          args={c.args}
          radius={0.06}
          smoothness={4}
          position={c.pos}
          rotation={[0, c.rotY, 0]}
          scale={c.escala}
          material={matTela}
        />
      ))}

      {/* almohadones de respaldo */}
      {layout.respaldos.map((r, i) => (
        <RoundedBox
          key={`r${i}`}
          args={r.args}
          radius={0.08}
          smoothness={4}
          position={r.pos}
          rotation={[r.rotX, r.rotY, 0]}
          scale={r.escala}
          material={matTela}
        />
      ))}

      {/* almohadones decorativos */}
      {layout.decorativos.map((d, i) => (
        <RoundedBox
          key={`d${i}`}
          args={d.args}
          radius={0.08}
          smoothness={4}
          position={d.pos}
          rotation={d.rot}
          material={matsAlmohadon[d.mat]}
        />
      ))}

      {/* manta plegada sobre el chaise */}
      {layout.manta && (
        <group position={layout.manta.pos} rotation={[0, layout.manta.rotY, 0]}>
          <RoundedBox args={[0.94, 0.028, 0.55] } radius={0.012} smoothness={2} material={matManta} />
          <RoundedBox args={[0.6, 0.022, 0.42]} radius={0.01} smoothness={2} position={[0.08, 0.024, 0.03]} rotation={[0, -0.1, 0]} material={matManta} />
        </group>
      )}

      {/* banqueta suelta (variante 2) */}
      {layout.banqueta && (
        <group position={layout.banqueta.pos} rotation={[0, layout.banqueta.rotY, 0]}>
          <RoundedBox args={[0.95, ALTO_BASE, 0.7]} radius={0.07} smoothness={4} position={[0, ALTO_BASE / 2, 0]} material={matTela} />
          <RoundedBox args={[0.9, 0.15, 0.65]} radius={0.06} smoothness={4} position={[0, ALTO_BASE + 0.075, 0]} material={matTela} />
        </group>
      )}

      {/* sombra de contacto en vez de shadowmaps; frames={1}: el mueble es
          estático, sin esto re-renderiza la escena entera en cada frame */}
      <ContactShadows
        position={[0, 0.01, v.chaise !== 0 ? -0.35 : v.banqueta ? -0.5 : 0]}
        scale={[4.6, 3.8]}
        opacity={0.4}
        blur={2.8}
        far={1}
        resolution={256}
        frames={1}
      />
    </group>
  )
}
