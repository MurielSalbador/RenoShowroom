// Encuadre responsive: el recorrido está diseñado para aspect 16:10 con
// fov vertical 62 (fov horizontal ~88°). En un celular vertical el fov
// horizontal se desploma y los muebles anchos (2700) se cortan. Se compensa
// en dos pasos que comparten estas fórmulas:
//  1. subir el fov vertical (FovAdaptativo en Escena) hasta un tope de 92°
//     para no deformar la perspectiva;
//  2. lo que el fov no alcanza a cubrir lo recupera CamaraRecorrido
//     retrocediendo la cámara sobre el eje cámara→mirada (retrocesoResponsivo).

export const BASE_FOV = 62
export const BASE_ASPECT = 1.6
const FOV_MAX = 92
// tope del retroceso: más allá la cámara empieza a atravesar paredes/muebles
const RETROCESO_MAX = 1.5

const tanMedio = (fovDeg) => Math.tan((fovDeg * Math.PI) / 360)

export function fovResponsivo(aspect) {
  if (aspect >= BASE_ASPECT) return BASE_FOV
  const hMedia = Math.atan(tanMedio(BASE_FOV) * BASE_ASPECT)
  return Math.min(FOV_MAX, (Math.atan(Math.tan(hMedia) / aspect) * 360) / Math.PI)
}

// factor por el que multiplicar la distancia cámara→lookAt para que el ancho
// visible a la altura del mueble sea el mismo que en el diseño de escritorio
export function retrocesoResponsivo(aspect) {
  const tanDiseno = tanMedio(BASE_FOV) * BASE_ASPECT
  const tanReal = tanMedio(fovResponsivo(aspect)) * aspect
  return Math.min(RETROCESO_MAX, Math.max(1, tanDiseno / tanReal))
}
