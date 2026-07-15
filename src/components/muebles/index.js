import SofaProcedural from './SofaProcedural.jsx'
import MesaProcedural from './MesaProcedural.jsx'
import LamparaProcedural from './LamparaProcedural.jsx'
import SillonProcedural from './SillonProcedural.jsx'
import PlantaProcedural from './PlantaProcedural.jsx'
import AlfombraProcedural from './AlfombraProcedural.jsx'
import AuxiliarProcedural from './AuxiliarProcedural.jsx'
import PanelTVProcedural from './PanelTVProcedural.jsx'
import CuadroProcedural from './CuadroProcedural.jsx'
import EncimeraProcedural from './EncimeraProcedural.jsx'
import DecoProcedural from './DecoProcedural.jsx'

// Registro de muebles procedurales. En el JSON de recorrido una variante
// puede ser una URL de GLB ("/models/x.glb") o un spec "proc:<tipo>:<n>"
// que se resuelve acá. FurnitureAnchor decide por el prefijo.
// Sofá, mesa de centro, butacas, alfombra, plantas, panel de TV, cuadros,
// lámparas y mesa auxiliar son solo decorativos: sus anchors no figuran en
// el recorrido, así que nunca aparecen en el selector.
export const PROCEDURALES = {
  sofa: SofaProcedural,
  mesa: MesaProcedural,
  lampara: LamparaProcedural,
  sillon: SillonProcedural,
  planta: PlantaProcedural,
  alfombra: AlfombraProcedural,
  auxiliar: AuxiliarProcedural,
  paneltv: PanelTVProcedural,
  cuadro: CuadroProcedural,
  encimera: EncimeraProcedural,
  deco: DecoProcedural,
}

// Nombres amigables para el HUD (selector ◀ ▶ y resumen final)
export const NOMBRES_PROC = {
  'proc:sofa:0': 'Sofá L Beige · Chaise Izquierda',
  'proc:sofa:1': 'Sofá L Gris Topo · Chaise Derecha',
  'proc:sofa:2': 'Sofá Recto Claro + Banqueta',
  'proc:mesa:0': 'Mesa Bloque Roble',
  'proc:mesa:1': 'Mesa Nogal + Bandeja',
  'proc:mesa:2': 'Mesa Doble Módulo',
  'proc:lampara:0': 'Lámpara de Pie',
}

export const esProc = (url) => typeof url === 'string' && url.startsWith('proc:')
