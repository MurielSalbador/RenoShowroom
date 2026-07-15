import { useEffect, useRef, useState } from 'react'
import { useGLTF, useProgress } from '@react-three/drei'
import { useTour } from '../store/useTour.js'
import { NOMBRES_PROC, esProc } from './muebles/index.js'

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
// "/models/vajillero-900-scotch-vitrina.glb" → "Vajillero 900 Scotch Vitrina"
// "proc:sofa:0" → nombre del registro de procedurales
const nombreVariante = (url) =>
  esProc(url)
    ? (NOMBRES_PROC[url] ?? url)
    : url.split('/').pop().replace('.glb', '').split('-').map(cap).join(' ')

const botonBase =
  'rounded-xl border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-acento focus-visible:ring-offset-2 focus-visible:ring-offset-black/50'

// flechas de variante flotando en los bordes de la pantalla (círculos).
// En celu bajan a la altura del pulgar (justo sobre la barra inferior);
// en pantallas sm+ vuelven a media altura, lejos del producto.
const flechaLateral =
  'pointer-events-auto fixed bottom-40 z-20 h-12 w-12 rounded-full border border-white/10 bg-panel/70 text-lg text-tinta/90 shadow-lg shadow-black/30 backdrop-blur-md transition-colors hover:border-acento hover:text-acento focus:outline-none focus-visible:ring-2 focus-visible:ring-acento focus-visible:ring-offset-2 focus-visible:ring-offset-black/50 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2'

function BarraProgreso() {
  const config = useTour((s) => s.config)
  const paradaIdx = useTour((s) => s.paradaIdx)
  const completadas = useTour((s) => s.completadas)
  const fase = useTour((s) => s.fase)
  const irA = useTour((s) => s.irA)

  if (!config || fase === 'proximamente') return null
  const parada = config.recorrido[paradaIdx]

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(0.75rem,env(safe-area-inset-top))] z-20 flex flex-col items-center gap-1.5 px-3">
      <div className="pointer-events-auto flex items-center rounded-full border border-white/10 bg-panel/75 px-4 py-1.5 backdrop-blur-md">
        <span className="mr-3 hidden text-[11px] font-semibold uppercase tracking-[0.2em] text-tinta/50 sm:block">
          {config.nombre}
        </span>
        {config.recorrido.map((p, i) => {
          const estado =
            i === paradaIdx ? 'actual' : completadas[i] ? 'hecha' : 'pendiente'
          return (
            <button
              key={p.id}
              onClick={() => irA(i)}
              aria-label={`${i === paradaIdx ? 'Repetir' : 'Ir a'}: ${p.nombre || p.id}`}
              title={p.nombre || p.id}
              className="group flex h-11 w-8 items-center justify-center focus:outline-none"
            >
              <span
                className={`block rounded-full transition-all duration-300 motion-reduce:transition-none group-focus-visible:ring-2 group-focus-visible:ring-acento group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-panel ${
                  estado === 'actual'
                    ? 'h-3.5 w-3.5 bg-acento ring-4 ring-acento/25'
                    : estado === 'hecha'
                      ? 'h-2.5 w-2.5 bg-acento/70'
                      : 'h-2.5 w-2.5 bg-white/25 group-hover:bg-white/50'
                }`}
              />
            </button>
          )
        })}
      </div>
      {parada?.nombre && (
        <span className="rounded-full bg-black/40 px-3 py-0.5 text-xs tracking-wide text-tinta/80 backdrop-blur-sm">
          {parada.nombre}
        </span>
      )}
    </div>
  )
}

function Selector() {
  const config = useTour((s) => s.config)
  const paradaIdx = useTour((s) => s.paradaIdx)
  const fase = useTour((s) => s.fase)
  const variantes = useTour((s) => s.variantes)
  const setVariante = useTour((s) => s.setVariante)
  const confirmar = useTour((s) => s.confirmar)
  const siguiente = useTour((s) => s.siguiente)
  const puertas = useTour((s) => s.puertas)
  const togglePuertas = useTour((s) => s.togglePuertas)

  const parada = config?.recorrido[paradaIdx]
  const anchorId = parada?.anchor
  const cfgAnchor = anchorId ? config.anchors[anchorId] : null
  const lista = cfgAnchor?.variantes ?? []
  const idx = variantes[anchorId] ?? 0

  // precarga de todas las variantes de la parada; arranca ya durante el viaje
  // hacia ella para llegar con los GLB calientes. Los 404 fallan asíncrono y
  // los cubre el ErrorBoundary del anchor (el placeholder tapa el hueco).
  useEffect(() => {
    if (fase !== 'viajando' && fase !== 'seleccionando') return
    for (const v of lista) {
      if (esProc(v)) continue // las procedurales no tienen GLB que precargar
      useGLTF.preload(v)
    }
  }, [fase, anchorId, lista])

  // swipe horizontal para cambiar de variante en táctil: la escena no tiene
  // controles de cámara, así que el gesto sobre el canvas queda libre
  useEffect(() => {
    if (fase !== 'seleccionando' || lista.length < 2) return
    let x0 = null
    let y0 = null
    const start = (e) => {
      x0 = e.touches[0].clientX
      y0 = e.touches[0].clientY
    }
    const end = (e) => {
      if (x0 === null) return
      const dx = e.changedTouches[0].clientX - x0
      const dy = e.changedTouches[0].clientY - y0
      x0 = null
      // umbral + dominancia horizontal para no confundir con toques a botones
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        const paso = dx < 0 ? 1 : -1
        setVariante(anchorId, (idx + paso + lista.length) % lista.length)
      }
    }
    window.addEventListener('touchstart', start, { passive: true })
    window.addEventListener('touchend', end, { passive: true })
    return () => {
      window.removeEventListener('touchstart', start)
      window.removeEventListener('touchend', end)
    }
  }, [fase, anchorId, lista, idx, setVariante])

  if (fase !== 'seleccionando' || !cfgAnchor) return null

  const ciclar = (paso) =>
    setVariante(anchorId, (idx + paso + lista.length) % lista.length)

  // Layout pensado para NO tapar el mueble: las flechas de variante flotan en
  // los bordes de la pantalla (a media altura, lejos del producto) y abajo va
  // una única barra compacta con nombre + acciones en una sola fila.
  return (
    <>
      {/* flechas laterales flotantes */}
      {lista.length > 1 && (
        <>
          <button
            onClick={() => ciclar(-1)}
            aria-label="Variante anterior"
            className={`${flechaLateral} left-[max(0.75rem,env(safe-area-inset-left))]`}
          >
            ◀
          </button>
          <button
            onClick={() => ciclar(1)}
            aria-label="Variante siguiente"
            className={`${flechaLateral} right-[max(0.75rem,env(safe-area-inset-right))]`}
          >
            ▶
          </button>
        </>
      )}

      {/* barra inferior compacta */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))]">
        <div className="pointer-events-auto w-full max-w-xl rounded-2xl border border-white/10 bg-panel/75 px-3 py-2.5 shadow-2xl shadow-black/50 backdrop-blur-md sm:px-4 sm:py-3">
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-semibold tracking-wide">{cfgAnchor.tipo}</h2>
            {lista.length > 0 ? (
              <>
                <p className="min-w-0 flex-1 select-none truncate text-center text-sm leading-tight text-tinta/90">
                  {nombreVariante(lista[idx])}
                </p>
                <span className="text-xs tabular-nums text-tinta/60">
                  {idx + 1}/{lista.length}
                </span>
              </>
            ) : (
              <span className="rounded-full border border-acento/40 px-2 py-0.5 text-[11px] uppercase tracking-widest text-acento">
                Próximamente
              </span>
            )}
          </div>

          {lista.length === 0 && (
            <p className="mb-2 text-sm leading-snug text-tinta/60">
              Todavía no hay modelos para este mueble. Podés confirmar el
              placeholder y seguir el recorrido.
            </p>
          )}

          <div className="flex gap-2">
            <button
              onClick={siguiente}
              className={`${botonBase} h-11 border-white/15 px-3 text-sm text-tinta/70 hover:border-white/40 hover:text-tinta sm:px-4`}
            >
              Saltar
            </button>
            {/* abrir/cerrar las puertas del mueble en vivo (solo variantes GLB) */}
            {lista.length > 0 && !esProc(lista[idx]) && (
              <button
                onClick={() => togglePuertas(anchorId)}
                className={`${botonBase} h-11 flex-1 px-2 text-sm ${
                  puertas[anchorId]
                    ? 'border-acento/60 text-acento hover:border-acento'
                    : 'border-white/15 text-tinta/70 hover:border-white/40 hover:text-tinta'
                }`}
              >
                {puertas[anchorId] ? 'Cerrar puertas' : 'Abrir puertas'}
              </button>
            )}
            <button
              onClick={confirmar}
              className={`${botonBase} h-11 flex-1 border-transparent bg-acento px-2 text-sm font-semibold text-[#241a10] hover:bg-[#f0b46b] active:bg-[#d99a4e]`}
            >
              Confirmar
            </button>
          </div>
        </div>
      </div>
    </>
  )
}

// Anillo de carga: el círculo se llena de 0 a 100 (en vez de girar) y recién
// al completarse se destapa el ambiente.
function AnilloCarga({ pct }) {
  const R = 26
  const C = 2 * Math.PI * R
  return (
    <div className="relative h-24 w-24">
      <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
        <circle cx="32" cy="32" r={R} fill="none" strokeWidth="4" className="stroke-white/15" />
        <circle
          cx="32"
          cy="32"
          r={R}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          className="stroke-acento"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - pct / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-base tabular-nums text-tinta/90">
        {Math.round(pct)}%
      </span>
    </div>
  )
}

function Overlays() {
  const fase = useTour((s) => s.fase)
  const config = useTour((s) => s.config)
  const ambienteId = useTour((s) => s.ambienteId)
  const ambienteListo = useTour((s) => s.ambienteListo)
  const ambienteError = useTour((s) => s.ambienteError)
  const selecciones = useTour((s) => s.selecciones)
  const reducedMotion = useTour((s) => s.reducedMotion)
  const cruzarPuerta = useTour((s) => s.cruzarPuerta)
  const cargarAmbiente = useTour((s) => s.cargarAmbiente)
  // progreso real de descarga de los GLB (LoadingManager global de three):
  // el porcentaje hace que la espera se sienta más corta que un spinner mudo
  const { progress, active } = useProgress()

  // fade a negro completo → recién ahí cambiamos de ambiente
  useEffect(() => {
    if (fase !== 'puerta') return
    const t = setTimeout(cruzarPuerta, reducedMotion ? 80 : 750)
    return () => clearTimeout(t)
  }, [fase, reducedMotion, cruzarPuerta])

  const oscuro = fase === 'puerta' || fase === 'cargando'
  const cargando = !ambienteError && (fase === 'cargando' || !ambienteListo)

  // Porcentaje mostrado en el anillo: sube suave y NUNCA retrocede, con un
  // objetivo por etapa (arranque → descarga real 0-90 → compilación 90-97 →
  // listo 100). El ambiente se destapa recién cuando el anillo llega a 100.
  const [pct, setPct] = useState(0)
  const [velo, setVelo] = useState(true) // overlay de carga montado
  const etapa = useRef({ cargando: true, active: false, progress: 0, max: 0, hubo: false, rm: false })
  etapa.current.cargando = cargando
  etapa.current.active = active
  etapa.current.progress = progress
  etapa.current.rm = reducedMotion

  // re-armar el anillo cuando arranca una carga nueva (cambio de ambiente)
  useEffect(() => {
    if (cargando) {
      etapa.current.max = 0
      etapa.current.hubo = false
      setPct(0)
      setVelo(true)
    }
  }, [cargando])

  // animación del porcentaje: acercamiento exponencial al objetivo de la etapa
  useEffect(() => {
    if (!velo) return
    let raf
    let last = performance.now()
    const tick = (now) => {
      const dt = Math.min((now - last) / 1000, 0.1)
      last = now
      const e = etapa.current
      if (e.active) {
        e.hubo = true
        e.max = Math.max(e.max, e.progress) // useProgress puede retroceder al encolar items
      }
      let objetivo, k
      if (!e.cargando) { objetivo = 100; k = 6 }            // listo: cerrar el anillo
      else if (e.active) { objetivo = e.max * 0.9; k = 4 }  // descarga real → 0-90
      else if (e.hubo) { objetivo = 97; k = 0.4 }           // compilando shaders
      else { objetivo = 12; k = 0.6 }                       // arranque (fetch del JSON)
      setPct((p) => {
        if (e.rm) return objetivo // reduced motion: sin animación, salta al objetivo
        const n = Math.max(p, Math.min(100, p + (objetivo - p) * Math.min(1, k * dt)))
        return objetivo === 100 && n > 99.4 ? 100 : n
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [velo])

  // anillo completo → fade del overlay y desmontar: ahí "aparece" el ambiente
  useEffect(() => {
    if (!velo || cargando || pct < 100) return
    const t = setTimeout(() => setVelo(false), reducedMotion ? 60 : 550)
    return () => clearTimeout(t)
  }, [velo, cargando, pct, reducedMotion])

  return (
    <>
      {/* telón para el fade de la puerta */}
      <div
        aria-hidden
        className={`fixed inset-0 z-30 bg-black transition-opacity duration-700 motion-reduce:transition-none ${
          oscuro ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      {/* cargando ambiente: el anillo se llena 0→100 y recién ahí se destapa */}
      {velo && fase !== 'proximamente' && (
        <div
          className={`fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 bg-[#171310] transition-opacity duration-500 motion-reduce:transition-none ${
            pct >= 100 ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <AnilloCarga pct={pct} />
          <p className="text-sm tracking-widest text-tinta/60">
            {active ? 'Cargando ambiente…' : 'Preparando la escena…'}
          </p>
        </div>
      )}

      {/* ambiente sin GLB todavía */}
      {fase === 'proximamente' && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-gradient-to-b from-[#171310] via-[#241a12] to-[#171310] px-6 text-center">
          <div>
            <p className="mb-2 text-xs uppercase tracking-[0.35em] text-acento">
              Próximamente
            </p>
            <h1 className="text-3xl font-light tracking-wide text-tinta sm:text-4xl">
              {/* el config puede ser el del ambiente anterior (queda montado
                  debajo del overlay): solo vale si es el del destino */}
              {config?.ambiente === ambienteId ? config.nombre : cap(ambienteId ?? 'Ambiente')}
            </h1>
            <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-tinta/50">
              Estamos preparando este ambiente. Muy pronto vas a poder recorrerlo.
            </p>
          </div>
          <button
            onClick={() => cargarAmbiente('living')}
            className={`${botonBase} h-12 border-transparent bg-acento px-8 text-sm font-semibold text-[#241a10] hover:bg-[#f0b46b]`}
          >
            Volver al living
          </button>
        </div>
      )}

      {/* fin del recorrido (solo si la última parada no es una puerta) */}
      {fase === 'fin' && (
        <div className="fixed inset-x-0 bottom-0 z-20 flex justify-center p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="w-full max-w-md rounded-2xl border border-white/10 bg-panel/85 p-4 backdrop-blur-md sm:p-5">
            <h2 className="mb-3 text-base font-semibold">Recorrido completo</h2>
            <ul className="mb-4 space-y-1 text-sm text-tinta/70">
              {Object.entries(selecciones).map(([anchor, i]) => {
                const a = config?.anchors[anchor]
                if (!a) return null
                return (
                  <li key={anchor} className="flex justify-between gap-3">
                    <span>{a.tipo}</span>
                    <span className="text-tinta/90">
                      {a.variantes[i] ? nombreVariante(a.variantes[i]) : 'Placeholder'}
                    </span>
                  </li>
                )
              })}
            </ul>
            <button
              onClick={() => cargarAmbiente(ambienteId)}
              className={`${botonBase} h-12 w-full border-transparent bg-acento text-sm font-semibold text-[#241a10] hover:bg-[#f0b46b]`}
            >
              Recorrer de nuevo
            </button>
          </div>
        </div>
      )}
    </>
  )
}

export default function HUD() {
  return (
    <>
      <BarraProgreso />
      <Selector />
      <Overlays />
    </>
  )
}
