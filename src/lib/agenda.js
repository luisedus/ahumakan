// Fechas como 'AAAA-MM-DD' y horas como 'HH:MM', siempre en hora de Aguascalientes.
const aFecha = (dia) => new Date(dia + 'T12:00:00Z')
export const hoy = (t = Date.now()) => new Date(t - 6 * 3600000).toISOString().slice(0, 10)
export const sumarDias = (dia, n) => new Date(aFecha(dia).getTime() + n * 86400000).toISOString().slice(0, 10)
export const diaSemana = (dia) => aFecha(dia).getUTCDay() || 7
export const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
export const fechaTexto = (dia, corto) => aFecha(dia).toLocaleDateString('es-MX', { weekday: corto ? 'short' : 'long', day: 'numeric', month: corto ? 'short' : 'long', timeZone: 'UTC' })
export const horaTexto = (h) => { const [a, m] = h.split(':').map(Number); return `${a % 12 || 12}:${String(m).padStart(2, '0')} ${a < 12 ? 'am' : 'pm'}` }
export const REPETIR = [[0, 'Solo esta vez'], [1, 'Cada semana'], [2, 'Cada 2 semanas'], [4, 'Cada 4 semanas']]

// Todos los horarios de una zona. En el sitio, la base responde solo los libres.
export function horariosDe(dia, desde, config) {
  const { inicio, porHora, porDia, semanas } = config.agenda
  const [h, m] = inicio.split(':').map(Number)
  const horas = Array.from({ length: porDia }, (_, i) => { const t = h * 60 + m + (i * 60) / porHora; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` })
  const lista = []
  for (let i = 1; i <= semanas * 7; i++) { const d = sumarDias(desde, i); if (diaSemana(d) === dia) lista.push(...horas.map((hora) => ({ dia: d, hora }))) }
  return lista
}
