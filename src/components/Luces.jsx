import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTour } from '../store/useTour.js'

// Rig que imita la luz horneada del GLB (que es unlit y no reacciona a esto)
// para que los muebles procedurales MeshStandardMaterial se integren.
// Iluminación en capas, como pide un render premium:
//  - ambiente cálido tenue + spots del techo sobre la isla de estar
//  - baño de luz sobre el panel de TV y acento sobre el cuadro
//  - lámparas de lectura (el LED interior de vajillero/contenedor vive en
//    FurnitureAnchor: son las tiras modeladas del propio GLB, encendidas)
//  - relleno frío desde el ventanal (-Z) + fuego naranja con flicker
// Sin shadowmaps: las sombras las ponen los <ContactShadows>.
export default function Luces() {
  const fuego = useRef()
  const reducedMotion = useTour((s) => s.reducedMotion)

  useFrame(({ clock }) => {
    if (!fuego.current) return
    const t = clock.elapsedTime
    fuego.current.intensity = reducedMotion
      ? 2.2
      : 2.2 + Math.sin(t * 11.3) * 0.3 + Math.sin(t * 23.7 + 1.7) * 0.22 + Math.sin(t * 5.1 + 0.6) * 0.18
  })

  return (
    <group>
      <ambientLight color="#ffdfc0" intensity={0.32} />

      {/* spots cálidos del techo sobre la isla sofá + butacas + mesa */}
      <pointLight color="#ffd19a" position={[0.9, 4.8, -0.5]} intensity={20} distance={9} decay={2} />
      <pointLight color="#ffd19a" position={[-0.9, 4.8, -1.8]} intensity={16} distance={9} decay={2} />
      <pointLight color="#ffd19a" position={[-0.3, 4.8, 1.0]} intensity={14} distance={9} decay={2} />

      {/* baño cálido sobre el panel de TV, rasante desde arriba: pegada a la
          pared y alta, marca sombra bajo cada listón y el relieve se lee */}
      <pointLight color="#ffcf9a" position={[-3.35, 4.35, -0.6]} intensity={11} distance={6} decay={2} />

      {/* acento sobre el cuadro de la pared derecha */}
      <pointLight color="#ffd7a8" position={[3.1, 2.5, -2.2]} intensity={5} distance={4} decay={2} />

      {/* rincón de lectura: UNA luz cubre lámpara de pie y de mesa (eran dos;
          cada point light encarece el shader de TODOS los materiales standard
          de la escena, y a esta distancia la segunda casi no se leía) */}
      <pointLight color="#ffc27d" position={[3.05, 1.35, -3.72]} intensity={7.5} distance={5} decay={2} />

      {/* acá NO va ninguna luz pegada a vajillero/contenedor: generaba un
          hotspot quemado en el frente. Su LED cálido interior se enciende
          por tira en FurnitureAnchor, con radio corto */}

      {/* relleno frío azulado del cielo entrando por el ventanal (-Z) */}
      <directionalLight color="#7f93c4" intensity={0.3} position={[0.4, 2.6, -8]} />

      {/* chimenea */}
      <pointLight ref={fuego} color="#ff6b24" position={[3.6, 1, 1.7]} intensity={2.2} distance={4.5} decay={2} />
    </group>
  )
}
