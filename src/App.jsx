import { useEffect } from 'react'
import Escena from './components/Escena.jsx'
import HUD from './components/HUD.jsx'
import { useTour } from './store/useTour.js'

export default function App() {
  const cargarAmbiente = useTour((s) => s.cargarAmbiente)
  const setReducedMotion = useTour((s) => s.setReducedMotion)

  useEffect(() => {
    cargarAmbiente('living')
  }, [cargarAmbiente])

  // reaccionar en vivo si el usuario cambia prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const fn = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', fn)
    return () => mq.removeEventListener('change', fn)
  }, [setReducedMotion])

  return (
    <div className="fixed inset-0 bg-[#171310] font-sans text-tinta">
      <Escena />
      <HUD />
    </div>
  )
}
