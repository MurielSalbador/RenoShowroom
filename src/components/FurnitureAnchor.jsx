import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { ErrorBoundary } from './ErrorBoundary.jsx'
import { useTour } from '../store/useTour.js'
import { PROCEDURALES, esProc } from './muebles/index.js'
import { texturaGlowPiso } from '../utils/glow.js'

// Placeholder para variantes sin GLB (o mientras carga la primera): caja gris
// semitransparente con el tipo de mueble flotando encima.
// Geometría y material COMPARTIDOS a nivel módulo + dispose={null}: si cada
// placeholder creara los suyos, R3F los disponía al desmontarse (cuando el
// GLB termina de cargar) y ese dispose en pleno compileAsync rompía el poll
// interno de three ("reading 'isReady'") dejando el overlay colgado.
const GEO_PLACEHOLDER = new THREE.BoxGeometry(1, 1, 0.5)
// basic porque la escena no tiene luces (todo unlit)
const MAT_PLACEHOLDER = new THREE.MeshBasicMaterial({
  color: '#8d8574',
  transparent: true,
  opacity: 0.3,
  depthWrite: false,
})
function Placeholder({ tipo }) {
  return (
    <group>
      <mesh
        position={[0, 0.5, 0]}
        geometry={GEO_PLACEHOLDER}
        material={MAT_PLACEHOLDER}
        dispose={null}
      />
      <Html center position={[0, 1.3, 0]} zIndexRange={[10, 0]} wrapperClass="pointer-events-none">
        <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-white/15 bg-panel/80 px-3 py-1 text-xs tracking-wide text-tinta/90 backdrop-blur-sm">
          {tipo}
        </div>
      </Html>
    </group>
  )
}

// Una variante concreta: clona el GLB, lo normaliza (apoyado en el piso y
// centrado en X/Z para que todos los tamaños compartan anclaje y no "salten"
// al cambiar) y arregla los vidrios de las variantes "vitrina", que vienen
// del export con un tinte marrón: acá se reemplazan por vidrio claro.
// Además enciende los perfiles LED que vienen modelados en vajillero y
// contenedor (tiras verticales de ~5×5 mm × 0.94 m contra los laterales
// internos): emisivo cálido, y reporta la posición de cada tira para que el
// anchor encienda su pool fijo de luces (ver PoolLedInterior). La mesa TV no
// trae ese perfil, así que la detección por forma la deja intacta.
// Y detecta las hojas de puerta (subárbol de ≤3 cm de espesor pegado al
// frente +X) para colgarlas de un pivote y poder abrirlas:
//  - hojas altas (vajillero/contenedor): batientes de a pares, bisagra en el
//    canto exterior de cada par, abren hacia afuera (+X) hasta ~88°
//  - hoja ancha (mesa TV): es el frente de un CAJÓN. Se desliza hacia afuera
//    en +X arrastrando la caja del cajón (el subárbol que está justo detrás)
// El "charco" de luz LED sobre el piso usa la textura compartida de
// utils/glow.js (plano aditivo de gradiente radial: el piso horneado es
// unlit y ninguna luz real lo pinta).

function ModeloVariante({ url, abierto, ledBajo, onListo }) {
  const { scene } = useGLTF(url)
  const reducedMotion = useTour((s) => s.reducedMotion)

  const { clon, pivotes, luces } = useMemo(() => {
    const c = scene.clone(true)
    c.updateMatrixWorld(true)
    const tirasLed = []
    c.traverse((o) => {
      if (!o.isMesh) return
      // Material propio por instancia, degradado a MeshStandardMaterial: el
      // export trae KHR_materials_ior/specular en TODOS los materiales y
      // GLTFLoader los carga como MeshPhysicalMaterial (el shader más caro de
      // three.js) sin necesidad. Las texturas se comparten con el caché (no
      // se clonan). De paso queda anulado el vidrio roto del export
      // (ior 1000 + specular marrón que lo hacía ver opaco).
      const orig = o.material
      const m = new THREE.MeshStandardMaterial({
        name: orig.name,
        color: orig.color.clone(),
        map: orig.map ?? null,
        roughness: orig.roughness ?? 0.8,
        metalness: orig.metalness ?? 0,
        transparent: orig.transparent,
        opacity: orig.opacity,
        side: orig.side,
      })
      o.material = m
      if (m.transparent || /seashell|vidrio|glass/i.test(m.name)) {
        // vidrio claro neutro y bien transparente
        m.color.set('#f2f8fa')
        m.opacity = 0.07
        m.transparent = true
        m.roughness = 0.04
        m.metalness = 0
        m.depthWrite = false
      }
      // tira LED: sección cuadrada finita y larga (perfil de aluminio del GLB)
      const cajaMesh = new THREE.Box3().setFromObject(o)
      const dims = cajaMesh.getSize(new THREE.Vector3()).toArray().sort((a, b) => a - b)
      if (dims[0] <= 0.02 && dims[1] <= 0.02 && dims[2] >= 0.5) {
        m.color.set('#fff1dd')
        m.emissive.set('#ffb35c')
        m.emissiveIntensity = 2.6 // pasa el umbral del Bloom (0.85): la tira brilla
        tirasLed.push(cajaMesh)
      }
    })
    const caja = new THREE.Box3().setFromObject(c)
    const centro = caja.getCenter(new THREE.Vector3())
    // El baño de luz sale DE cada tira, pero acá NO se crean PointLights:
    // agregar/sacar luces al ciclar variantes cambia la cantidad de luces de
    // la escena y three.js recompila TODOS los shaders (el selector se
    // congelaba segundos por click). Solo se calcula dónde va cada luz
    // (centro del perfil, corrida unos cm hacia adentro del módulo) y el
    // anchor las enciende en su pool fijo, ya en coordenadas normalizadas.
    const offset = new THREE.Vector3(-centro.x, -caja.min.y, -centro.z)
    // UNA luz por MÓDULO (par de tiras enfrentadas), a media altura: three.js
    // evalúa todas las luces de la escena en cada píxel de cada material
    // standard, así que cada punto menos abarata TODO el frame Y acorta la
    // compilación de shaders del arranque. Las tiras van de a dos contra los
    // laterales de cada módulo: ordenadas por Z, cada par consecutivo es un
    // módulo y su punto medio ilumina ambas tiras a la vez.
    const puntosTira = tirasLed.map((b) => {
      const cx = (b.min.x + b.max.x) / 2
      const cz = (b.min.z + b.max.z) / 2
      const alto = b.max.y - b.min.y
      const haciaAdentro = new THREE.Vector3(centro.x - cx, 0, centro.z - cz)
        .normalize()
        .multiplyScalar(0.045)
      return new THREE.Vector3(
        cx + haciaAdentro.x,
        b.min.y + alto * 0.55,
        cz + haciaAdentro.z,
      ).add(offset)
    })
    puntosTira.sort((a, b) => a.z - b.z)
    const luces = []
    for (let i = 0; i < puntosTira.length; i += 2) {
      const par = puntosTira[i + 1]
      luces.push(par ? puntosTira[i].clone().lerp(par, 0.5) : puntosTira[i])
    }
    // --- puertas: buscar hojas (nodo más alto que cumple; sin descender) ---
    const hojas = []
    const buscaHojas = (nodo) => {
      for (const hijo of nodo.children) {
        const b = new THREE.Box3().setFromObject(hijo)
        if (b.isEmpty()) continue
        const s = b.getSize(new THREE.Vector3())
        const esHoja =
          s.x <= 0.03 && b.max.x >= caja.max.x - 0.045 && s.y >= 0.15 && s.z >= 0.2
        if (esHoja) hojas.push({ obj: hijo, b, s })
        else buscaHojas(hijo)
      }
    }
    buscaHojas(c)

    const pivotes = []
    const cuelga = (hoja, posicion, eje, destino) => {
      const p = new THREE.Group()
      p.position.copy(posicion)
      c.add(p)
      p.attach(hoja.obj) // conserva la pose: solo cambia el punto de giro
      p.userData.puerta = { eje, destino }
      pivotes.push(p)
    }
    // batientes de a pares por módulo (orden por ancho Z): bisagra en el
    // canto exterior del par. 88° para que hojas vecinas no se crucen.
    hojas
      .filter((h) => h.s.z <= 1.5 * h.s.y)
      .sort((h1, h2) => h1.b.min.z - h2.b.min.z)
      .forEach((h, i) => {
        const bisagraEnMin = i % 2 === 0
        cuelga(
          h,
          new THREE.Vector3(
            (h.b.min.x + h.b.max.x) / 2,
            (h.b.min.y + h.b.max.y) / 2,
            bisagraEnMin ? h.b.min.z : h.b.max.z
          ),
          'y',
          bisagraEnMin ? 1.54 : -1.54
        )
      })
    // cajones (mesa TV): la hoja ancha es el frente; se desliza en +X junto
    // con la caja del cajón (subárbol pegado detrás del frente, con su misma
    // franja de ancho Z y altura comparable — descarta tapa, patas y carcasa).
    // Abren ESCALONADOS (uno y uno, con retraso por módulo): si salieran en
    // sincronía perfecta, el frente del 1800/2700 se lee como un solo cajón.
    hojas
      .filter((h) => h.s.z > 1.5 * h.s.y)
      .sort((h1, h2) => h1.b.min.z - h2.b.min.z)
      .forEach((h, i) => {
        const cajas = []
        const buscaCaja = (nodo) => {
          for (const hijo of nodo.children) {
            if (hijo === h.obj || hijo.userData.puerta) continue
            const b = new THREE.Box3().setFromObject(hijo)
            if (b.isEmpty()) continue
            const s = b.getSize(new THREE.Vector3())
            const esCaja =
              b.max.x <= h.b.min.x + 0.02 &&
              s.x >= 0.1 &&
              s.y >= 0.6 * h.s.y &&
              b.min.z >= h.b.min.z - 0.025 &&
              b.max.z <= h.b.max.z + 0.025
            if (esCaja) cajas.push(hijo)
            else buscaCaja(hijo)
          }
        }
        buscaCaja(c)
        const p = new THREE.Group()
        c.add(p)
        p.attach(h.obj)
        cajas.forEach((x) => p.attach(x))
        // corre ~2/3 del fondo; 0.45 s de retraso entre cajón y cajón
        p.userData.puerta = { eje: 'x', destino: 0.3, retraso: i * 0.45 }
        pivotes.push(p)
      })
    // --- LED inferior decorativo ("ledBajo" en el JSON): tira emisiva bajo
    // el frente + charco aditivo sobre el piso. Se agrega al CLON (el GLB del
    // caché queda intacto) y se dimensiona al ancho de la variante activa.
    // Cero luces reales: no cambia la cuenta de luces ni recompila shaders.
    if (ledBajo) {
      const prof = caja.max.z - caja.min.z
      const matTira = new THREE.MeshBasicMaterial({ fog: false })
      matTira.color.setRGB(2.3, 1.55, 0.8) // HDR: pasa el umbral del Bloom (0.85)
      const tira = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.016, Math.max(prof - 0.12, 0.3)),
        matTira,
      )
      tira.position.set(caja.max.x - 0.05, caja.min.y + 0.04, centro.z)
      tira.userData.extra = true
      c.add(tira)
      const charco = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, prof + 0.25),
        new THREE.MeshBasicMaterial({
          map: texturaGlowPiso(),
          color: '#b96a2a',
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      )
      charco.rotation.x = -Math.PI / 2
      charco.position.set(caja.max.x + 0.14, caja.min.y + 0.004, centro.z)
      charco.userData.extra = true
      c.add(charco)
    }
    // normalizar: min Y al piso, centro X/Z en el origen del anchor
    c.position.copy(offset)
    return { clon: c, pivotes, luces }
  }, [scene, ledBajo])

  // animación hacia el estado pedido: giro de bisagras ('y') o
  // deslizamiento de cajón ('x', traslación). Los retrasos por pivote
  // escalonan los cajones a partir del último toque del botón.
  const prevAbierto = useRef(abierto)
  const tCambio = useRef(-Infinity) // -∞: al montar, cada capa entra ya en pose
  useFrame(({ clock }, dt) => {
    if (prevAbierto.current !== abierto) {
      prevAbierto.current = abierto
      tCambio.current = clock.elapsedTime
    }
    for (const p of pivotes) {
      const { eje, destino, retraso = 0 } = p.userData.puerta
      if (!reducedMotion && clock.elapsedTime - tCambio.current < retraso) continue
      const objetivo = abierto ? destino : 0
      const k = reducedMotion ? 1 : Math.min(1, dt * 4.5)
      if (eje === 'x') p.position.x += (objetivo - p.position.x) * k
      else if (eje === 'y') p.rotation.y += (objetivo - p.rotation.y) * k
      else p.rotation.z += (objetivo - p.rotation.z) * k
    }
  })

  useEffect(() => {
    // ya cargó y está montada: el anchor suelta la capa anterior y
    // reposiciona su pool de luces sobre las tiras de esta variante
    onListo?.(luces)
  }, [clon, luces, onListo])

  // al desmontar se liberan SOLO los materiales creados acá arriba; las
  // geometrías y texturas son las del caché de useGLTF y deben sobrevivir
  // (dispose={null} evita que R3F las disponga y fuerce re-uploads a GPU)
  useEffect(() => {
    return () => {
      clon.traverse((o) => {
        if (!o.isMesh) return
        o.material.dispose()
        // las geometrías del LED bajo son propias (no del caché de useGLTF)
        if (o.userData.extra) o.geometry.dispose()
      })
    }
  }, [clon])

  return <primitive object={clon} dispose={null} />
}

// Pool fijo de luces LED del anchor: siempre están montadas (aunque apagadas)
// para que la cantidad de luces de la escena NO cambie al ciclar variantes —
// cambiarla obliga a three.js a recompilar todos los shaders y el selector se
// congela. La variante activa reporta sus tiras vía onListo y acá solo se
// reposicionan y encienden, que es gratis. El tamaño del pool viene del JSON
// ("ledPool": máx. de MÓDULOS —pares de tiras— entre las variantes del anchor).
function PoolLedInterior({ cantidad, tiras }) {
  const refs = useRef([])

  useEffect(() => {
    refs.current.forEach((luz, i) => {
      if (!luz) return
      const pos = tiras[i]
      if (pos) {
        luz.position.copy(pos)
        // compensa que ahora hay UNA luz por módulo (par de tiras): suma la
        // intensidad de las dos luces por tira que reemplaza
        luz.intensity = 1.4
      } else {
        luz.intensity = 0
      }
    })
  }, [tiras])

  return Array.from({ length: cantidad }, (_, i) => (
    <pointLight
      key={i}
      ref={(el) => (refs.current[i] = el)}
      color="#ffb35c"
      intensity={0}
      distance={1.3}
      decay={2}
    />
  ))
}

// Variante procedural ("proc:<tipo>:<n>"): renderiza el componente del registro.
function VarianteProcedural({ spec, tipo, onListo }) {
  const [, clave, idx] = spec.split(':')
  const Comp = PROCEDURALES[clave]

  useEffect(() => {
    onListo?.()
  }, [onListo])

  if (!Comp) return <Placeholder tipo={tipo} />
  return <Comp variante={Number(idx) || 0} />
}

export default function FurnitureAnchor({ id, cfg }) {
  const varianteIdx = useTour((s) => s.variantes[id] ?? 0)
  const abierto = useTour((s) => !!s.puertas[id])

  const url = cfg.variantes[varianteIdx]

  // Pila de hasta 2 capas: la nueva variante se monta "atrás" (Suspense la
  // deja invisible hasta que el GLB está listo) y recién ahí se desmonta la
  // anterior. Swap seco, sin transparencias: evita el pixelado del crossfade.
  const [capas, setCapas] = useState(() => (url ? [{ url, key: 0 }] : []))
  const [tirasLed, setTirasLed] = useState([])
  const proxKey = useRef(1)

  useEffect(() => {
    if (!url) return
    setCapas((prev) => {
      const base = prev[0] // la capa ya visible (o cargando, si es la primera)
      const tope = prev[prev.length - 1]
      if (tope && tope.url === url) return prev
      // volvió a la variante visible mientras otra cargaba: descartar la pendiente
      if (base && base.url === url) return [base]
      // clicks rápidos: se reemplaza la pendiente pero la visible NUNCA se
      // suelta antes de tiempo (si no, quedaba un hueco mientras cargaba)
      return [...(base ? [base] : []), { url, key: proxKey.current++ }]
    })
  }, [url])

  // la capa nueva terminó de cargar → soltar la vieja y actualizar el pool LED
  const alListo = useCallback((luces = []) => {
    setCapas((prev) => (prev.length > 1 ? prev.slice(-1) : prev))
    setTirasLed(luces)
  }, [])

  return (
    <group
      position={cfg.pos}
      rotation={[0, (cfg.rotY * Math.PI) / 180, 0]}
      scale={cfg.escala ?? 1}
    >
      {cfg.ledPool > 0 && <PoolLedInterior cantidad={cfg.ledPool} tiras={tirasLed} />}
      {capas.length === 0 && <Placeholder tipo={cfg.tipo} />}
      {capas.map((capa, i) => {
        const esActual = i === capas.length - 1
        // placeholder solo si no hay una capa anterior tapando el hueco
        const relleno = esActual && capas.length === 1 ? <Placeholder tipo={cfg.tipo} /> : null
        return (
          // key nueva por capa → el boundary se resetea en cada swap
          <ErrorBoundary key={capa.key} fallback={relleno}>
            <Suspense fallback={relleno}>
              {esProc(capa.url) ? (
                <VarianteProcedural
                  spec={capa.url}
                  tipo={cfg.tipo}
                  onListo={esActual ? alListo : undefined}
                />
              ) : (
                <ModeloVariante
                  url={capa.url}
                  abierto={abierto}
                  ledBajo={!!cfg.ledBajo}
                  onListo={esActual ? alListo : undefined}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        )
      })}
    </group>
  )
}
