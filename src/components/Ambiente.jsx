import { useEffect } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import FurnitureAnchor from './FurnitureAnchor.jsx'
import DetallesLiving from './DetallesLiving.jsx'
import { useTour } from '../store/useTour.js'
import { entornoReflejo } from '../utils/glow.js'

// Baño cálido general: el GLB horneado es unlit (no reacciona a las luces),
// así que el ambiente dorado se logra multiplicando el color de sus
// materiales. Tinte suave: apenas dorado, sin virar todo a amarillo
// (las lámparas y LED ponen el resto del calor).
const TINTE_CALIDO = new THREE.Color('#ffeed8')

// Carga el GLB del ambiente y monta un FurnitureAnchor por cada
// anchor del JSON. Los nodos anchor_* del GLB quedan como referencia;
// la posición que manda es la del JSON de recorrido.
export default function Ambiente() {
  const config = useTour((s) => s.config)
  const ambienteId = useTour((s) => s.ambienteId)
  const setAmbienteListo = useTour((s) => s.setAmbienteListo)

  const { scene } = useGLTF(config.glb)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const escenaR3F = useThree((s) => s.scene)
  const advance = useThree((s) => s.advance)

  useEffect(() => {
    scene.traverse((o) => {
      if (!o.isMesh) return
      // la niebla es solo para el patio: el interior horneado no la recibe
      if (o.material && o.material.fog !== false) {
        o.material.fog = false
        o.material.needsUpdate = true
      }
      // tinte cálido una sola vez por material (los materiales del GLB se
      // comparten entre meshes y quedan cacheados por useGLTF)
      if (o.material && !o.material.userData.tinteCalido) {
        o.material.color.multiply(TINTE_CALIDO)
        o.material.userData.tinteCalido = true
      }
      // el telón horneado del cielo se reemplaza por el skydome de <Exterior>
      if (ambienteId === 'living' && /telon|backdrop|cielo|sky|fondo/i.test(o.name)) {
        o.visible = false
      }
      // la alfombra gris horneada en el GLB queda oculta (no borrada del
      // asset): para recuperarla alcanza con sacar este bloque
      if (ambienteId === 'living' && o.material?.name === 'alfombra') {
        o.visible = false
      }
      // Retoques de materiales del living (una sola vez por material):
      const m = o.material
      if (ambienteId === 'living' && m && !m.userData.retocado) {
        // cortinas apenas translúcidas: se insinúa el vidrio detrás
        if (m.name === 'cortina') {
          m.transparent = true
          m.opacity = 0.85
          m.userData.retocado = true
          m.needsUpdate = true
        }
        // vidrio con reflejo del entorno: sin envMap se veía plano
        if (m.name === 'vidrio') {
          m.envMap = entornoReflejo(gl)
          if ('envMapIntensity' in m) m.envMapIntensity = 1.3
          if ('metalness' in m) m.metalness = 0.7
          if ('roughness' in m) m.roughness = 0.05
          m.opacity = Math.max(m.opacity ?? 1, 0.18)
          m.userData.retocado = true
          m.needsUpdate = true
        }
        // garganta perimetral (cove del GLB): en HDR para que el Bloom la
        // encienda; horneada quedaba por debajo del umbral y no se leía
        if (m.name === 'cove') {
          if (m.emissive) {
            m.emissive.setRGB(1.0, 0.86, 0.66)
            m.emissiveIntensity = 2.6
          } else {
            m.color.setRGB(2.4, 2.0, 1.5)
          }
          m.userData.retocado = true
          m.needsUpdate = true
        }
        // piso: reflexión muy leve (mezcla mínima del entorno)
        if (m.name === 'piso_roble') {
          m.envMap = entornoReflejo(gl)
          if (m.isMeshBasicMaterial) {
            m.combine = THREE.MixOperation
            m.reflectivity = 0.07
          } else if ('envMapIntensity' in m) {
            m.envMapIntensity = 0.2
          }
          m.userData.retocado = true
          m.needsUpdate = true
        }
      }
    })
  }, [scene, ambienteId, gl])

  useEffect(() => {
    // Al cambiar de ambiente este componente remonta primero con el config
    // VIEJO (mientras el JSON nuevo baja): marcar listo ahí arrancaba el tour
    // sobre el ambiente equivocado. Solo vale si esta escena es la destino.
    if (config.ambiente !== ambienteId) return
    // Precompilar TODOS los shaders montados ANTES de levantar el overlay de
    // carga: sin esto, el primer frame compilaba ~50 programas de golpe y la
    // entrada se veía congelada varios segundos (parecía que "seguía
    // cargando"). compileAsync usa KHR_parallel_shader_compile: no bloquea.
    let vivo = true
    const listo = () => {
      if (!vivo) return
      vivo = false
      // frame de calentamiento con el frameloop todavía pausado: sube las
      // geometrías a GPU y compila los shaders del composer (Bloom), que
      // compileAsync no cubre. Así el primer frame visible no paga nada.
      try {
        advance(performance.now())
      } catch {
        // si el warm-up falla igual se destapa: peor un tirón que colgarse
      }
      setAmbienteListo(true)
    }
    // Subir también las TEXTURAS a GPU detrás del overlay: compileAsync
    // compila programas, pero three sube cada textura recién en el primer
    // frame que la dibuja — sin esto, el frame del "destape" pagaba todos
    // los uploads juntos y la entrada arrancaba con un tirón.
    escenaR3F.traverse((o) => {
      const m = o.material
      if (!m) return
      for (const t of [m.map, m.emissiveMap, m.bumpMap, m.envMap]) {
        if (t) gl.initTexture(t)
      }
    })
    // Red de seguridad: si el poll interno de compileAsync muere (p.ej. un
    // material disposeado a mitad de la compilación), su promesa no se
    // resuelve NUNCA y el overlay quedaba colgado. Pasados 15 s se destapa
    // igual: peor algún tirón que una pantalla de carga eterna.
    const tope = setTimeout(listo, 15000)
    // Calentamiento en tandas tras compileAsync: en Windows, ANGLE reporta
    // los programas "listos" pero el driver D3D hace el trabajo caro recién
    // en el PRIMER USO de cada programa (getUniforms). Si eso pasaba junto
    // (un solo render), el hilo quedaba clavado ~8 s y el anillo de carga se
    // congelaba ("se traba al cargar"). Acá se fuerza programa por programa,
    // devolviendo el hilo entre cada uno: tarda lo mismo pero el progreso
    // sigue vivo. En la visita siguiente la caché de shaders del navegador
    // lo hace casi gratis.
    const calentar = async () => {
      if (!gl.properties) return
      const vistos = new Set()
      const mats = []
      escenaR3F.traverse((o) => {
        if (o.material) mats.push(...[].concat(o.material))
      })
      for (const m of mats) {
        if (!vivo) return
        const prog = gl.properties.get(m)?.currentProgram
        if (!prog || vistos.has(prog)) continue
        vistos.add(prog)
        try {
          prog.getUniforms() // fuerza el tramo perezoso del driver, solo este programa
        } catch {
          /* material dispuesto a mitad de camino: seguir con el resto */
        }
        await new Promise((r) => setTimeout(r)) // el anillo respira entre programas
      }
    }
    // Compilar la variante de shader que se usa DE VERDAD: la escena nunca se
    // dibuja al canvas sino al target HDR del EffectComposer, y para three
    // "al canvas" (ACES + sRGB) y "a un target" (lineal, sin tone mapping)
    // son DOS programas distintos por material. compileAsync a secas
    // compilaba ~30 programas para el canvas que jamás se usan, y la variante
    // real se compilaba igual en el primer frame (doble costo, medido ~10 s
    // congelado). Bindear un target de 4×4 durante compile hace que la clave
    // de programa coincida con la del composer.
    const targetCompilacion = new THREE.WebGLRenderTarget(4, 4)
    gl.setRenderTarget(targetCompilacion)
    const p = gl.compileAsync?.(escenaR3F, camera)
    gl.setRenderTarget(null)
    const alFinal = () => {
      targetCompilacion.dispose()
      listo()
    }
    if (p?.then) p.then(() => calentar().then(alFinal, alFinal), alFinal)
    else alFinal()
    return () => {
      vivo = false
      clearTimeout(tope)
    }
  }, [scene, config, ambienteId, gl, camera, escenaR3F, advance, setAmbienteListo])

  return (
    <>
      {/* dispose={null}: la escena es el caché compartido de useGLTF; si R3F
          la dispusiera al desmontar, volver al ambiente re-subiría todo a GPU */}
      <primitive object={scene} dispose={null} />
      {/* luz de cortinero + detalles que el GLB horneado no trae */}
      {ambienteId === 'living' && <DetallesLiving />}
      {/* "oculto": true en el JSON esconde el anchor sin borrarlo: para
          volver a mostrarlo alcanza con quitar el flag */}
      {Object.entries(config.anchors)
        .filter(([, cfg]) => !cfg.oculto)
        .map(([id, cfg]) => (
          <FurnitureAnchor key={`${ambienteId}:${id}`} id={id} cfg={cfg} />
        ))}
    </>
  )
}
