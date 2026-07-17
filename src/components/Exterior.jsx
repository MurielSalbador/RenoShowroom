import { useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32, entre } from '../utils/rng.js'
import { useTour } from '../store/useTour.js'

// Patio de atardecer visto por el ventanal (todo queda en z < -4.5, detrás
// del vidrio del GLB). Referencia: lawn oscuro, arbustos y árboles en
// silueta, bolardos cálidos y cielo azul profundo con horizonte durazno.

const PASTO_CANT = 800

// ---------- texturas por canvas ----------

function texturaPasto() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  const rng = mulberry32(21)
  const colores = ['#3d5a2f', '#4c6b38', '#33512a', '#57763c']
  for (let i = 0; i < 9; i++) {
    const x0 = 4 + i * 7 + entre(rng, -2, 2)
    const alto = entre(rng, 34, 60)
    const curva = entre(rng, -8, 8)
    ctx.strokeStyle = colores[i % colores.length]
    ctx.lineWidth = entre(rng, 2, 3.4)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x0, 64)
    ctx.quadraticCurveTo(x0 + curva * 0.4, 64 - alto * 0.6, x0 + curva, 64 - alto)
    ctx.stroke()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function texturaPool() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
  g.addColorStop(0, 'rgba(255, 198, 120, 0.55)')
  g.addColorStop(0.4, 'rgba(255, 170, 90, 0.22)')
  g.addColorStop(1, 'rgba(255, 150, 70, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function texturaNube() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')
  const rng = mulberry32(5)
  for (let i = 0; i < 5; i++) {
    const x = 50 + i * 40 + entre(rng, -18, 18)
    const y = 64 + entre(rng, -14, 14)
    const r = entre(rng, 26, 44)
    const g = ctx.createRadialGradient(x, y, 2, x, y, r)
    g.addColorStop(0, 'rgba(238, 190, 160, 0.5)')
    g.addColorStop(1, 'rgba(238, 190, 160, 0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 256, 128)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function texturaCielo() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 512
  const ctx = c.getContext('2d')
  // atardecer: azul profundo arriba → durazno en el horizonte (como el render)
  const g = ctx.createLinearGradient(0, 0, 0, 512)
  g.addColorStop(0, '#0a1834')
  g.addColorStop(0.4, '#1c2e54')
  g.addColorStop(0.6, '#3c4a74')
  g.addColorStop(0.72, '#8a6a78')
  g.addColorStop(0.79, '#e59a68')
  g.addColorStop(0.84, '#f2b183')
  g.addColorStop(0.9, '#3a3540')
  g.addColorStop(1, '#15161d')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 512)
  // resplandor del sol ya puesto, corrido a la izquierda como en la imagen
  const s = ctx.createRadialGradient(20, 408, 2, 20, 408, 110)
  s.addColorStop(0, 'rgba(255, 190, 130, 0.5)')
  s.addColorStop(1, 'rgba(255, 190, 130, 0)')
  ctx.fillStyle = s
  ctx.fillRect(0, 0, 64, 512)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// desplaza los vértices radialmente con ruido determinista → forma orgánica
function deformar(geo, semilla, amp = 0.22) {
  const pos = geo.attributes.position
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const n =
      Math.sin(v.x * 4.1 + semilla) *
      Math.sin(v.y * 3.3 + semilla * 2.7) *
      Math.sin(v.z * 5.2 + semilla * 1.3)
    v.multiplyScalar(1 + n * amp)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  return geo
}

// ---------- piezas ----------

function Pasto({ uTime }) {
  const ref = useRef()

  const geometria = useMemo(() => {
    // cruz de dos planos, base apoyada en y=0
    const p1 = new THREE.PlaneGeometry(0.09, 0.1)
    p1.translate(0, 0.05, 0)
    const p2 = p1.clone()
    p2.rotateY(Math.PI / 2)
    return mergeGeometries([p1, p2])
  }, [])

  const material = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({
      map: texturaPasto(),
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 1,
    })
    // sway sutil por instancia, pesado por altura (la base no se mueve)
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uTime
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float pesoSway = clamp(transformed.y * 10.0, 0.0, 1.0);
          float fase = float(gl_InstanceID) * 0.618;
          transformed.x += sin(uTime * 1.5 + fase) * 0.028 * pesoSway;
          transformed.z += cos(uTime * 1.1 + fase * 1.7) * 0.018 * pesoSway;`,
        )
    }
    return m
  }, [uTime])

  useLayoutEffect(() => {
    const o = new THREE.Object3D()
    const rng = mulberry32(7)
    let i = 0
    while (i < PASTO_CANT) {
      // radio 8 m frente a la ventana; nunca dentro de la casa
      const a = rng() * Math.PI * 2
      const r = Math.sqrt(rng()) * 8
      const x = 0.5 + Math.cos(a) * r
      const z = -8.5 + Math.sin(a) * r
      if (z > -4.8) continue
      o.position.set(x, 0, z)
      o.rotation.y = rng() * Math.PI
      o.scale.set(1, entre(rng, 0.6, 1.0), 1) // 6–10 cm
      o.updateMatrix()
      ref.current.setMatrixAt(i++, o.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
    // bounding real de las 800 instancias → el frustum culling queda activo:
    // mirando hacia adentro de la casa el pasto no se dibuja más
    ref.current.computeBoundingSphere()
  }, [])

  return <instancedMesh ref={ref} args={[geometria, material, PASTO_CANT]} />
}

function Arbusto({ pos, escala, semilla }) {
  const geo = useMemo(() => deformar(new THREE.IcosahedronGeometry(0.55, 2), semilla), [semilla])
  return (
    <mesh geometry={geo} position={[pos[0], 0.38 * escala, pos[1]]} scale={escala}>
      <meshStandardMaterial color="#142616" roughness={1} />
    </mesh>
  )
}

function Arbol({ pos, escala = 1, semilla }) {
  const copas = useMemo(() => {
    const rng = mulberry32(semilla)
    return Array.from({ length: 4 }, (_, i) => ({
      geo: deformar(new THREE.IcosahedronGeometry(1, 2), semilla + i * 13, 0.28),
      pos: [entre(rng, -0.7, 0.7), 2.4 + i * 0.65 + entre(rng, -0.2, 0.2), entre(rng, -0.5, 0.5)],
      r: entre(rng, 0.8, 1.3),
    }))
  }, [semilla])
  return (
    <group position={[pos[0], 0, pos[1]]} scale={escala}>
      <mesh position={[0, 1.3, 0]}>
        <cylinderGeometry args={[0.1, 0.17, 2.6, 8]} />
        <meshStandardMaterial color="#241b12" roughness={1} />
      </mesh>
      {copas.map((c, i) => (
        <mesh key={i} geometry={c.geo} position={c.pos} scale={c.r}>
          <meshStandardMaterial color="#0f1c12" roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

function Bolardo({ pos, texPool }) {
  return (
    <group position={[pos[0], 0, pos[1]]}>
      <mesh position={[0, 0.42, 0]}>
        <cylinderGeometry args={[0.048, 0.06, 0.84, 12]} />
        <meshStandardMaterial color="#15181c" roughness={0.8} />
      </mesh>
      {/* tapa emisiva: con el Bloom gana halo. Acá NO va pointLight: el halo
          + el pool aditivo de abajo ya venden el farol, y cada point light de
          la escena encarece el shader de TODOS los materiales standard (las
          3 de los bolardos solo pintaban pasto a 8 m de la ventana) */}
      <mesh position={[0, 0.865, 0]}>
        <cylinderGeometry args={[0.046, 0.048, 0.05, 12]} />
        <meshStandardMaterial color="#ffca80" emissive="#ffca80" emissiveIntensity={3} roughness={0.4} />
      </mesh>
      {/* pool de luz en el pasto */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 0]}>
        <circleGeometry args={[0.95, 24]} />
        <meshBasicMaterial
          map={texPool}
          transparent
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fog={false}
        />
      </mesh>
    </group>
  )
}

function Sendero() {
  const losas = useMemo(() => {
    const rng = mulberry32(51)
    return Array.from({ length: 7 }, (_, i) => ({
      pos: [-0.9 + entre(rng, -0.12, 0.12) + i * 0.16, 0.02, -5.3 - i * 0.82],
      rotY: entre(rng, -0.09, 0.09),
    }))
  }, [])
  return losas.map((l, i) => (
    <mesh key={i} position={l.pos} rotation={[0, l.rotY, 0]}>
      <boxGeometry args={[0.85, 0.04, 0.6]} />
      <meshStandardMaterial color="#84837d" roughness={0.95} />
    </mesh>
  ))
}

function Cielo() {
  const texCielo = useMemo(texturaCielo, [])
  const texNube = useMemo(texturaNube, [])
  const nubes = [
    { pos: [-14, 13, -40], escala: [16, 6] },
    { pos: [8, 16, -42], escala: [13, 5] },
    { pos: [-2, 10, -44], escala: [10, 4] },
  ]
  return (
    <group>
      {/* skydome propio: esfera invertida con gradiente de atardecer */}
      <mesh>
        <sphereGeometry args={[55, 32, 24]} />
        <meshBasicMaterial map={texCielo} side={THREE.BackSide} fog={false} toneMapped={false} />
      </mesh>
      {nubes.map((n, i) => (
        <sprite key={i} position={n.pos} scale={[n.escala[0], n.escala[1], 1]}>
          <spriteMaterial map={texNube} transparent opacity={0.4} depthWrite={false} fog={false} />
        </sprite>
      ))}
    </group>
  )
}

export default function Exterior() {
  const reducedMotion = useTour((s) => s.reducedMotion)
  const uTime = useMemo(() => ({ value: 0 }), [])
  const texPool = useMemo(texturaPool, [])

  useFrame(({ clock }) => {
    if (!reducedMotion) uTime.value = clock.elapsedTime
  })

  return (
    <group>
      <Cielo />

      {/* césped base, verde oscuro de atardecer */}
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.02, -18]}>
        <planeGeometry args={[70, 45]} />
        <meshStandardMaterial color="#1a2e18" roughness={1} />
      </mesh>

      <Pasto uTime={uTime} />
      <Sendero />

      {/* cerco vivo al fondo: silueta oscura contra el horizonte */}
      <mesh position={[0, 1.05, -21]}>
        <boxGeometry args={[46, 2.1, 1.6]} />
        <meshStandardMaterial color="#0d180e" roughness={1} />
      </mesh>

      <Arbusto pos={[-3.6, -6.4]} escala={1.15} semilla={3} />
      <Arbusto pos={[3.9, -7.6]} escala={1.5} semilla={8} />
      <Arbusto pos={[-1.6, -11.5]} escala={0.9} semilla={14} />
      <Arbusto pos={[6.2, -10.5]} escala={1.25} semilla={23} />

      <Arbol pos={[-5.8, -13.5]} escala={1.15} semilla={4} />
      <Arbol pos={[4.8, -15.5]} escala={1.4} semilla={9} />

      <Bolardo pos={[-2.3, -6.2]} texPool={texPool} />
      <Bolardo pos={[-0.7, -8.4]} texPool={texPool} />
      <Bolardo pos={[1.7, -6.9]} texPool={texPool} />
    </group>
  )
}
