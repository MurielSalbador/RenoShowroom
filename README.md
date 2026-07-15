# Reno · Showroom 3D

Visor de recorrido guiado por ambientes (Vite + React 18 + Tailwind + react-three-fiber + zustand).

```bash
npm install
npm run dev
```

## Cómo funciona

- La configuración de cada ambiente vive en `public/recorrido_<ambiente>.json`
  (anchors con sus variantes de muebles + paradas del recorrido con `camPos`,
  `lookAt` y `accion`: `avanzar` | `seleccionar` | `puerta`).
- La cámara viaja sola por una CatmullRom entre paradas
  ([CamaraRecorrido.jsx](src/components/CamaraRecorrido.jsx)). Con
  `prefers-reduced-motion` activo se teletransporta.
- En las paradas `seleccionar` se abre el HUD para ciclar variantes del anchor
  (crossfade ~300 ms) y confirmar. Las elecciones quedan en el store
  ([useTour.js](src/store/useTour.js)).
- `puerta` hace fade a negro y carga el ambiente `destino`. El dormitorio es un
  stub: su GLB no existe y muestra la pantalla "Próximamente".
- Si el GLB de una variante no existe (404) se dibuja un placeholder gris con
  el nombre del tipo, así el flujo se puede probar completo.

## Mapeo actual de muebles (editable en `public/recorrido_living.json`)

| Anchor                    | Familia    | Variantes |
| ------------------------- | ---------- | --------- |
| anchor_consola900         | vajillero (pared de entrada) | 9 |
| anchor_columnas_vidriadas | mesatv (pared izquierda, bajo el panel) | 6 |
| anchor_wine_signature     | contenedor (pared derecha) | 3 |

El resto de los anchors son decoración procedural fija (no aparecen en el
selector): isla de estar (sofá + mesa de centro + dos butacas sobre alfombra
grande), panel de TV con listones y LED como punto focal, rincón de lectura
junto al ventanal (butaca + mesa auxiliar + lámpara de pie), cuadros y
plantas. Sus posiciones también se editan en el JSON, sin tocar código.

En `public/models/` están también los anchos 1800/2700 por si querés
cambiar el mapeo: basta editar las rutas en el JSON, sin tocar código.

El visor HTML viejo y el JSON original quedaron en `_legacy/`.
