import { CONFIG } from '../config.js'
import { distanciaKm } from './envio.js'
// La vista previa no puede usar ubicación ni consultar mapas; el sitio publicado sí.
export const PREVIA = import.meta.env.VITE_PREVIA === '1'
const medir = (lat, lng) => Math.round(distanciaKm(CONFIG.punto, { lat, lng }) * 10) / 10

export const porGps = () => new Promise((ok, mal) => {
  if (!navigator.geolocation) return mal(new Error('Tu navegador no comparte ubicación.'))
  navigator.geolocation.getCurrentPosition(({ coords }) => ok(medir(coords.latitude, coords.longitude)), () => mal(new Error('No pudimos ver tu ubicación. Escribe tu dirección o elige la distancia.')), { timeout: 12000 })
})

// Busca la dirección en OpenStreetMap, solo dentro del estado de Aguascalientes.
export async function porDireccion(direccion, municipio) {
  const q = new URLSearchParams({ q: `${direccion}, ${municipio}, Aguascalientes, México`, format: 'json', limit: '1', countrycodes: 'mx', viewbox: '-102.88,22.46,-101.83,21.62', bounded: '1' })
  const r = await fetch(`https://nominatim.openstreetmap.org/search?${q}`)
  if (!r.ok) throw new Error('No pudimos buscar tu dirección. Elige la distancia en la lista.')
  const [lugar] = await r.json()
  if (!lugar) throw new Error('No encontramos esa dirección. Prueba con calle y colonia, o elige la distancia.')
  return medir(+lugar.lat, +lugar.lon)
}
