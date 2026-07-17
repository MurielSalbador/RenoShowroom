import { Suspense, useEffect, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { EffectComposer, Bloom, BrightnessContrast } from '@react-three/postprocessing'
import * as THREE from 'three'
import Ambiente from './Ambiente.jsx'
import CamaraRecorrido from './CamaraRecorrido.jsx'
import Exterior from './Exterior.jsx'
import Luces from './Luces.jsx'
import { ErrorBoundary } from './ErrorBoundary.jsx'
import { useTour } from '../store/useTour.js'
import { BASE_FOV, fovResponsivo } from '../utils/camaraResponsiva.js'

// El fov 62 es vertical: en un celular en vertical (aspect ~0.5) el fov
// horizontal resultante baja a ~33° y los muebles no entran en cuadro.
// Primera mitad de la compensación (la otra es el retroceso de cámara en
// CamaraRecorrido): subir el fov vertical según camaraResponsiva.js.
function FovAdaptativo() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  useEffect(() => {
    const fov = fovResponsivo(size.width / size.height)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
  }, [camera, size])
  return null
}

export default function Escena() {
  const config = useTour((s) => s.config)
  const ambienteId = useTour((s) => s.ambienteId)
  const ambienteListo = useTour((s) => s.ambienteListo)
  const setAmbienteError = useTour((s) => s.setAmbienteError)

  // Resolución adaptativa: arranca en dpr 1 (entrada fluida garantizada) y
  // PerformanceMonitor la sube a 1.5 solo si la GPU viene sobrada — o la
  // baja de vuelta si los fps caen. Tope 1.5: a dpr 2 el costo de fragment
  // (luces + Bloom) se cuadruplica.
  const [dpr, setDpr] = useState(1)

  // El Canvas vive SIEMPRE montado: destruirlo (config null) tiraba el
  // contexto WebGL entero y cada cambio de ambiente / "recorrer de nuevo"
  // pagaba recompilación de todos los shaders + re-upload de texturas.
  // Mientras no hay config, el overlay del HUD tapa la escena vacía.
  return (
    <Canvas
      dpr={dpr}
      // frameloop PAUSADO mientras carga/compila: si el loop sigue dibujando,
      // cada draw con un shader a medio compilar bloquea el hilo principal
      // esperando al compilador del driver (medido: tareas de 1.6/4.9/3.2 s
      // que congelaban el anillo de carga). Pausado, compileAsync compila en
      // paralelo de verdad y Ambiente dispara un frame de calentamiento
      // (advance) antes de destapar.
      frameloop={ambienteListo ? 'always' : 'never'}
      // antialias del canvas apagado: con EffectComposer el AA real es el
      // multisampling del composer; el MSAA del canvas se pagaba al vacío
      gl={{ antialias: false, powerPreference: 'high-performance' }}
      camera={{ fov: BASE_FOV, near: 0.05, far: 200, position: [0.7, 1.6, 3.3] }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = THREE.SRGBColorSpace
        // ACES para que los muebles standard y el exterior integren bien;
        // el GLB unlit apenas se comprime en las altas luces (exposure lo compensa)
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
        // En producción no consultar el estado de compilación de cada shader:
        // cada consulta espera de forma SINCRÓNICA al compilador del driver
        // (en Windows, Chrome/Edge compilan vía ANGLE→Direct3D, que es lento)
        // y la fase "Preparando la escena" se congelaba segundos. En dev queda
        // activo para ver errores de shader.
        if (import.meta.env.PROD) gl.debug.checkShaderErrors = false
      }}
    >
      <PerformanceMonitor
        // si la GPU queda justo en el borde, subir/bajar dpr entra en un
        // vaivén infinito (cada cambio realoca los targets del composer y se
        // siente como un tirón periódico): tras 3 idas y vueltas, onFallback
        // clava dpr 1 y no se toca más
        flipflops={3}
        onFallback={() => setDpr(1)}
        onIncline={() => setDpr(Math.min(1.5, window.devicePixelRatio))}
        onDecline={() => setDpr(1)}
      />
      <FovAdaptativo />
      <color attach="background" args={['#171310']} />
      {/* niebla exponencial sutil: solo la "ve" el exterior porque los
          materiales del GLB y de los muebles llevan fog:false */}
      <fogExp2 attach="fog" args={['#0e1526', 0.02]} />

      {/* rig que imita la luz horneada del living: el GLB unlit lo ignora,
          los muebles no. Acotado al living porque las posiciones son suyas;
          otros ambientes deberán traer su rig propio (idealmente del JSON) */}
      {ambienteId === 'living' && <Luces />}
      {ambienteId === 'living' && <Exterior />}

      {config && (
        <ErrorBoundary key={ambienteId} onError={setAmbienteError}>
          <Suspense fallback={null}>
            <Ambiente />
          </Suspense>
        </ErrorBoundary>
      )}
      <CamaraRecorrido />

      {/* MSAA ×2: contra ×4 la diferencia visual es mínima y cuesta la mitad
          de ancho de banda; el Bloom mipmapBlur ya suaviza bordes brillantes */}
      <EffectComposer multisampling={2}>
        <Bloom luminanceThreshold={0.85} intensity={0.45} mipmapBlur />
        {/* contraste leve: levanta la escena sin tocar el bake */}
        <BrightnessContrast brightness={0} contrast={0.06} />
      </EffectComposer>
    </Canvas>
  )
}
