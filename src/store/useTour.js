import { create } from 'zustand'

// Fases del tour:
// cargando      → fetch del JSON / GLB del ambiente
// viajando      → la cámara se mueve por la spline hacia paradaIdx
// pausa         → parada "avanzar": pausa breve y sigue sola
// seleccionando → parada "seleccionar": HUD de variantes abierto
// puerta        → fade a negro antes de cambiar de ambiente
// proximamente  → el GLB del ambiente destino no existe todavía
// fin           → última parada alcanzada (si no es una puerta)

export const useTour = create((set, get) => ({
  ambienteId: null,
  config: null,
  fase: 'cargando',
  paradaIdx: 0,
  paradaPrevia: 0,
  variantes: {},    // { anchorId: idx de la variante visible (preview) }
  selecciones: {},  // { anchorId: idx confirmado con el botón Confirmar }
  completadas: {},  // { paradaIdx: true }
  puertas: {},      // { anchorId: true → puertas del mueble abiertas }
  ambienteListo: false,
  ambienteError: false,
  reducedMotion:
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,

  cargarAmbiente: async (id) => {
    const s = get()
    // reiniciar el ambiente ya cargado ("recorrer de nuevo"): no hay nada que
    // descargar ni montar, solo resetear el estado del tour. Antes esto
    // anulaba config → desmontaba el Canvas → recompilaba todos los shaders.
    if (s.ambienteId === id && s.config && !s.ambienteError) {
      const variantes = {}
      for (const k of Object.keys(s.config.anchors)) variantes[k] = 0
      set({ variantes, paradaIdx: 0, paradaPrevia: 0, completadas: {}, puertas: {}, fase: 'viajando' })
      return
    }
    // cambio de ambiente: el config viejo queda montado debajo del overlay de
    // carga (nunca se vuelve a config null, así el Canvas no se destruye)
    set({ fase: 'cargando', ambienteListo: false, ambienteError: false, ambienteId: id })
    try {
      const res = await fetch(`/recorrido_${id}.json`)
      if (!res.ok) throw new Error(`falta recorrido_${id}.json`)
      const config = await res.json()
      // cada anchor arranca mostrando su variante [0]
      const variantes = {}
      for (const k of Object.keys(config.anchors)) variantes[k] = 0
      // la fase queda en 'cargando': el tour arranca recién cuando el
      // ambiente terminó de compilar (setAmbienteListo pasa a 'viajando').
      // Si arrancara acá, la pausa de Bienvenida corría DETRÁS del overlay
      // y al destaparse ya estabas en la parada siguiente.
      set({ config, variantes, paradaIdx: 0, paradaPrevia: 0, completadas: {}, puertas: {}, fase: 'cargando' })
    } catch {
      set({ ambienteError: true, fase: 'proximamente' })
    }
  },

  // la cámara llegó a la parada actual: decidir qué pasa según su acción
  llegar: () => {
    const { config, paradaIdx } = get()
    const p = config?.recorrido[paradaIdx]
    if (!p) return
    if (p.accion === 'seleccionar') set({ fase: 'seleccionando' })
    else if (p.accion === 'puerta') set({ fase: 'puerta' })
    else set({ fase: 'pausa' })
  },

  siguiente: () => {
    const { config, paradaIdx, completadas } = get()
    const comp = { ...completadas, [paradaIdx]: true }
    if (paradaIdx < config.recorrido.length - 1) {
      set({ completadas: comp, paradaPrevia: paradaIdx, paradaIdx: paradaIdx + 1, fase: 'viajando' })
    } else {
      set({ completadas: comp, fase: 'fin' })
    }
  },

  setVariante: (anchorId, idx) =>
    set((s) => ({ variantes: { ...s.variantes, [anchorId]: idx } })),

  togglePuertas: (anchorId) =>
    set((s) => ({ puertas: { ...s.puertas, [anchorId]: !s.puertas[anchorId] } })),

  confirmar: () => {
    const { config, paradaIdx, variantes, selecciones } = get()
    const anchor = config.recorrido[paradaIdx].anchor
    if (anchor) set({ selecciones: { ...selecciones, [anchor]: variantes[anchor] ?? 0 } })
    get().siguiente()
  },

  // saltar / repetir cualquier parada desde la barra de progreso
  irA: (idx) =>
    set((s) => ({ paradaPrevia: s.paradaIdx, paradaIdx: idx, fase: 'viajando' })),

  // llamado por el HUD cuando el fade a negro terminó
  cruzarPuerta: () => {
    const { config, paradaIdx } = get()
    const destino = config?.recorrido[paradaIdx]?.destino
    if (destino) get().cargarAmbiente(destino)
  },

  // el ambiente terminó de cargar y compilar: recién acá arranca el tour
  // (si estaba esperando), junto con la salida del overlay
  setAmbienteListo: (v) =>
    set((s) =>
      v && s.fase === 'cargando' ? { ambienteListo: v, fase: 'viajando' } : { ambienteListo: v },
    ),
  setAmbienteError: () => set({ ambienteError: true, fase: 'proximamente' }),
  setReducedMotion: (v) => set({ reducedMotion: v }),
}))
