import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useTour } from '../store/useTour.js'
import { retrocesoResponsivo } from '../utils/camaraResponsiva.js'

const easeInOutCubic = (t) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2

// Mueve la cámara por una CatmullRom que pasa por los camPos de todas
// las paradas, interpolando también el punto de mirada con amortiguación.
export default function CamaraRecorrido() {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  // pantallas angostas (celu vertical): cuánto alejar la cámara del lookAt
  // para que los muebles anchos (2700) entren en cuadro. 1 en desktop.
  const retroceso = retrocesoResponsivo(size.width / size.height)
  const config = useTour((s) => s.config)
  const fase = useTour((s) => s.fase)
  const paradaIdx = useTour((s) => s.paradaIdx)
  const paradaPrevia = useTour((s) => s.paradaPrevia)
  const reducedMotion = useTour((s) => s.reducedMotion)
  const llegar = useTour((s) => s.llegar)
  const siguiente = useTour((s) => s.siguiente)

  const curva = useMemo(() => {
    if (!config || config.recorrido.length < 2) return null
    return new THREE.CatmullRomCurve3(
      config.recorrido.map((p) => new THREE.Vector3(...p.camPos)),
      false,
      'centripetal',
    )
  }, [config])

  const viaje = useRef(null) // datos del tramo en curso
  const mira = useRef(new THREE.Vector3()) // lookAt amortiguado
  const tmpPos = useMemo(() => new THREE.Vector3(), [])
  const tmpMira = useMemo(() => new THREE.Vector3(), [])

  // arranque de un tramo cada vez que cambia la parada destino
  useEffect(() => {
    if (!config || fase !== 'viajando') return
    const n = config.recorrido.length
    const destino = config.recorrido[paradaIdx]

    // teletransporte: reduced motion, repetir la misma parada o recorrido de 1 parada
    if (reducedMotion || paradaPrevia === paradaIdx || n < 2) {
      viaje.current = null
      camera.position.set(...destino.camPos)
      mira.current.set(...destino.lookAt)
      camera.lookAt(mira.current)
      llegar()
      return
    }

    const uA = paradaPrevia / (n - 1)
    const uB = paradaIdx / (n - 1)
    const dist = curva.getLength() * Math.abs(uB - uA)
    const dur = THREE.MathUtils.clamp(dist / (config.velocidad || 1.2), 1.4, 7)
    viaje.current = {
      t: 0,
      dur,
      uA,
      uB,
      // partimos de donde esté la cámara ahora (por si saltaron de parada
      // a mitad de un viaje) y mezclamos hacia la curva en el primer tercio
      desdePos: camera.position.clone(),
      lookA: mira.current.clone(),
      lookB: new THREE.Vector3(...destino.lookAt),
    }
  }, [config, curva, fase, paradaIdx, paradaPrevia, reducedMotion, camera, llegar])

  // parada "avanzar": pausa breve y sigue sola
  useEffect(() => {
    if (fase !== 'pausa') return
    const t = setTimeout(siguiente, 800)
    return () => clearTimeout(t)
  }, [fase, siguiente])

  useFrame((_, dt) => {
    if (!config) return
    const v = viaje.current
    if (fase === 'viajando' && v && curva) {
      v.t = Math.min(v.t + dt / v.dur, 1)
      const k = easeInOutCubic(v.t)

      curva.getPoint(THREE.MathUtils.lerp(v.uA, v.uB, k), tmpPos)
      // mezcla suave desde la posición real inicial hacia la curva
      const m = 1 - Math.pow(1 - Math.min(1, v.t * 3), 3)
      tmpPos.lerpVectors(v.desdePos, tmpPos, m)
      camera.position.copy(tmpPos)

      tmpMira.lerpVectors(v.lookA, v.lookB, k)
      mira.current.lerp(tmpMira, 1 - Math.exp(-8 * dt)) // sin giros bruscos
      camera.lookAt(mira.current)

      if (v.t >= 1) {
        viaje.current = null
        llegar()
      }
    } else if (fase !== 'cargando') {
      // detenida: asentar la mirada sobre el lookAt de la parada actual
      const p = config.recorrido[paradaIdx]
      if (!p) return
      tmpMira.set(...p.lookAt)
      mira.current.lerp(tmpMira, 1 - Math.exp(-8 * dt))
      camera.lookAt(mira.current)
      // y en las paradas de selección, asentar la posición con el retroceso
      // responsive: se aleja del lookAt solo en horizontal (la altura se
      // mantiene) para que los muebles anchos entren en cuadro. Acotado a
      // 'seleccionando' porque en las paradas de paso (inicio/puerta) el
      // retroceso podía atravesar la pared de atrás; en desktop es 1.
      if (fase === 'seleccionando' || fase === 'fin') {
        tmpPos.set(
          p.lookAt[0] + (p.camPos[0] - p.lookAt[0]) * retroceso,
          p.camPos[1],
          p.lookAt[2] + (p.camPos[2] - p.lookAt[2]) * retroceso,
        )
        camera.position.lerp(tmpPos, reducedMotion ? 1 : 1 - Math.exp(-3 * dt))
      }
    }
  })

  return null
}
