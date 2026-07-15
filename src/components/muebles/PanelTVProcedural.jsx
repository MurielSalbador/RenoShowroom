import { useMemo } from 'react'
import * as THREE from 'three'
import { mulberry32, entre } from '../../utils/rng.js'
import { texturaGlowPiso, texturaWashLineal } from '../../utils/glow.js'

// Panel de TV: pared de listones verticales de roble sobre fondo oscuro, con
// la TV colgada al centro y tiras LED cálidas arriba y abajo. Es el punto
// focal del living; la mesa de TV (GLB seleccionable) va apoyada delante.
// Espacio local: el frente mira a +X (igual que los GLB de muebles), por eso
// los hijos se construyen mirando a +Z dentro de un grupo rotado 90°.

// Panel de piso a techo: llega hasta justo debajo del cove de luz del
// cielorraso (4.60 m) para no atravesarlo; el ancho suma ~45 cm por lado
// respecto de la versión anterior para que la pared gane protagonismo.
const ANCHO = 3.9
const ALTO = 4.55

// Imagen de reposo de la TV: paisaje abstracto al atardecer pintado en un
// canvas (determinista, sin assets externos). Apagada, la pantalla era un
// rectángulo negro que absorbía la luz y se leía como un agujero en la
// madera; encendida en modo "ambient" suma calidez al punto focal.
function texturaReposo() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 288
  const ctx = canvas.getContext('2d')

  // cielo degradado: azul profundo → bruma rosada → naranja del horizonte
  const cielo = ctx.createLinearGradient(0, 0, 0, 288)
  cielo.addColorStop(0, '#22304a')
  cielo.addColorStop(0.5, '#8a6472')
  cielo.addColorStop(0.72, '#d99a68')
  cielo.addColorStop(1, '#2b2330')
  ctx.fillStyle = cielo
  ctx.fillRect(0, 0, 512, 288)

  // sol difuso, corrido del centro
  const sol = ctx.createRadialGradient(330, 175, 8, 330, 175, 110)
  sol.addColorStop(0, 'rgba(255, 216, 160, 0.95)')
  sol.addColorStop(0.35, 'rgba(255, 186, 120, 0.45)')
  sol.addColorStop(1, 'rgba(255, 186, 120, 0)')
  ctx.fillStyle = sol
  ctx.fillRect(0, 0, 512, 288)

  // colinas abstractas en dos planos
  ctx.fillStyle = 'rgba(52, 42, 58, 0.9)'
  ctx.beginPath()
  ctx.moveTo(0, 232)
  ctx.bezierCurveTo(120, 196, 260, 248, 512, 210)
  ctx.lineTo(512, 288)
  ctx.lineTo(0, 288)
  ctx.fill()
  ctx.fillStyle = 'rgba(30, 24, 36, 0.95)'
  ctx.beginPath()
  ctx.moveTo(0, 262)
  ctx.bezierCurveTo(180, 238, 330, 278, 512, 252)
  ctx.lineTo(512, 288)
  ctx.lineTo(0, 288)
  ctx.fill()

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export default function PanelTVProcedural() {
  const { mats, listones } = useMemo(() => {
    const std = (opts) => new THREE.MeshStandardMaterial({ metalness: 0, fog: false, ...opts })
    const reposo = texturaReposo()
    const ledHDR = new THREE.MeshBasicMaterial({ fog: false })
    ledHDR.color.setRGB(2.3, 1.55, 0.8) // HDR: pasa el umbral del Bloom (0.85)
    const mats = {
      fondo: std({ color: '#241c14', roughness: 0.85 }),
      liston: std({ color: '#8f6a44', roughness: 0.55 }),
      marcoTv: std({ color: '#0b0b0d', roughness: 0.4, metalness: 0.3 }),
      pantalla: std({
        map: reposo,
        color: '#8a8a8a',
        roughness: 0.35,
        metalness: 0.1,
        emissiveMap: reposo,
        emissive: '#ffffff',
        emissiveIntensity: 0.55,
      }),
      led: ledHDR,
      // washes aditivos: el baño del LED superior sobre los listones y el
      // charco del LED inferior sobre el piso (dan la lectura de "luz que
      // realmente ilumina", sin sumar luces reales)
      washMadera: new THREE.MeshBasicMaterial({
        map: texturaWashLineal(),
        color: '#c8813e',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        opacity: 0.55,
      }),
      charco: new THREE.MeshBasicMaterial({
        map: texturaGlowPiso(),
        color: '#b96a2a',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    }

    // Listones más gruesos y con más aire entre sí; el relieve varía por
    // listón (tres profundidades, jitter determinista) para que la luz
    // rasante marque sombras distintas y el plano gane profundidad.
    const n = 21
    const paso = (ANCHO - 0.18) / (n - 1)
    const rng = mulberry32(5)
    const listones = Array.from({ length: n }, (_, i) => ({
      x: -(ANCHO - 0.18) / 2 + i * paso,
      prof: 0.05 + Math.floor(entre(rng, 0, 3)) * 0.012,
    }))

    return { mats, listones }
  }, [])

  return (
    // el grupo interior convierte "mirando a +Z" en "frente +X local"
    <group rotation={[0, Math.PI / 2, 0]}>
      {/* fondo oscuro */}
      <mesh position={[0, ALTO / 2, 0.025]} material={mats.fondo}>
        <boxGeometry args={[ANCHO, ALTO, 0.05]} />
      </mesh>

      {/* listones verticales, relieve variable */}
      {listones.map((l, i) => (
        <mesh key={i} position={[l.x, ALTO / 2, 0.05 + l.prof / 2]} material={mats.liston}>
          <boxGeometry args={[0.11, ALTO - 0.06, l.prof]} />
        </mesh>
      ))}

      {/* baño del LED superior cayendo sobre la madera (wash aditivo) */}
      <mesh position={[0, ALTO - 1.05, 0.128]} material={mats.washMadera}>
        <planeGeometry args={[ANCHO - 0.35, 1.9]} />
      </mesh>

      {/* TV colgada: centro a ~1.45 m, altura de ojos de una persona sentada */}
      <mesh position={[0, 1.45, 0.135]} material={mats.marcoTv}>
        <boxGeometry args={[1.78, 1.02, 0.05]} />
      </mesh>
      <mesh position={[0, 1.45, 0.162]} material={mats.pantalla}>
        <boxGeometry args={[1.68, 0.94, 0.006]} />
      </mesh>

      {/* tiras LED cálidas: entre la mesa TV (0.44 de alto) y la TV, y
          coronando el panel; la de abajo queda visible sobre el mueble */}
      <mesh position={[0, 0.52, 0.105]} material={mats.led}>
        <boxGeometry args={[ANCHO - 0.4, 0.018, 0.018]} />
      </mesh>
      <mesh position={[0, ALTO - 0.05, 0.105]} material={mats.led}>
        <boxGeometry args={[ANCHO - 0.4, 0.018, 0.018]} />
      </mesh>

      {/* charco de la tira inferior sobre el piso, delante del rack */}
      <mesh position={[0, 0.012, 0.55]} rotation={[-Math.PI / 2, 0, 0]} material={mats.charco}>
        <planeGeometry args={[ANCHO - 0.6, 1.3]} />
      </mesh>
    </group>
  )
}
