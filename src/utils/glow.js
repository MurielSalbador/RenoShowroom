import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

// Textura compartida del "charco" de luz cálida sobre piso/pared (el GLB
// horneado es unlit: ninguna luz real lo pinta, así que el baño se dibuja
// con planos aditivos de gradiente radial). Un solo canvas de 64px para
// todos los usos: tiras LED bajas, lámpara de pie, etc.
let texGlowPiso = null
export function texturaGlowPiso() {
  if (texGlowPiso) return texGlowPiso
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const g = cv.getContext('2d')
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 31)
  grad.addColorStop(0, 'rgba(255,255,255,0.9)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  texGlowPiso = new THREE.CanvasTexture(cv)
  return texGlowPiso
}

// Gradiente lineal (brillante arriba → transparente abajo) para "washes" de
// luz sobre superficies verticales: baño del panel de madera, cono de la
// lámpara sobre la pared, caída del cortinero sobre las cortinas.
let texWash = null
export function texturaWashLineal() {
  if (texWash) return texWash
  const cv = document.createElement('canvas')
  cv.width = 4
  cv.height = 128
  const g = cv.getContext('2d')
  const grad = g.createLinearGradient(0, 0, 0, 128)
  grad.addColorStop(0, 'rgba(255,255,255,0.85)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.28)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 4, 128)
  texWash = new THREE.CanvasTexture(cv)
  return texWash
}

// Entorno PMREM neutro (RoomEnvironment) para dar reflejo al vidrio del
// ventanal y un sheen muy leve al piso: el GLB horneado no tiene envMap y
// esos materiales se leían planos. Se genera una sola vez por contexto GL.
let texEntorno = null
export function entornoReflejo(gl) {
  if (texEntorno) return texEntorno
  const pmrem = new THREE.PMREMGenerator(gl)
  texEntorno = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  return texEntorno
}
