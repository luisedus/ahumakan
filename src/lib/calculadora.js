// RER = 70 × peso^0.75. MER = RER × factor. Gramos = MER ÷ kcal/kg × 1000.
// Donde la guía del dueño da un rango, se usa el valor más bajo.
export const ETAPAS = [
  { id: 'cachorro1', texto: 'Cachorro, 2 a 4 meses', factor: 3, tomas: 3, cachorro: true, porque: 'está en su etapa de crecimiento más rápido' },
  { id: 'cachorro2', texto: 'Cachorro, 4 a 12 meses', factor: 2, cachorro: true, porque: 'sigue creciendo' },
  { id: 'cachorro3', texto: 'Raza grande, 12 a 18 meses', factor: 2, cachorro: true, porque: 'las razas grandes tardan más en terminar de crecer' },
  { id: 'adulto', texto: 'Adulto esterilizado', factor: 1.6, porque: 'al estar esterilizado gasta menos energía' },
  { id: 'entero', texto: 'Adulto sin esterilizar', factor: 1.8, porque: 'al no estar esterilizado gasta un poco más de energía' },
  { id: 'tranquilo', texto: 'Senior, 7 años o más', factor: 1.3, porque: 'a su edad gasta menos energía' },
  { id: 'trabajo', texto: 'Trabajo ligero o deporte', factor: 2, porque: 'su actividad le pide más energía' },
  { id: 'pesado', texto: 'Trabajo pesado', factor: 3, porque: 'su trabajo es de alta exigencia' },
  { id: 'gestante', texto: 'Gestante, último tercio', factor: 2.5, cuidado: true, porque: 'sus cachorros crecen más al final de la gestación' },
  { id: 'lactancia', texto: 'Lactando', factor: 4, cuidado: true, porque: 'producir leche le pide mucha energía' },
  { id: 'cuidado', texto: 'Enfermo o en tratamiento', factor: null },
]
// Etapa de un cachorro según su edad exacta en meses. A los 4 y 12 meses empieza la etapa siguiente.
export const mesesValidos = (m) => Number.isInteger(+m) && +m >= 2 && +m <= 18
export const etapaCachorro = (m) => (m < 4 ? 'cachorro1' : m < 12 ? 'cachorro2' : 'cachorro3')
export const aniosValidos = (a) => Number.isInteger(+a) && +a >= 1 && +a <= 25
const esCachorro = (etapa) => /^cachorro/.test(etapa)
// 'de 5 meses', 'de 3 años' o vacío si no la escribió.
export function edadTexto({ etapa, meses, anios }) {
  if (esCachorro(etapa)) return mesesValidos(meses) ? `de ${+meses} meses` : ''
  return aniosValidos(anios) ? `de ${+anios} ${+anios === 1 ? 'año' : 'años'}` : ''
}
// Avisa si los años no van con la etapa elegida. La etapa la decide el cliente.
export function sugerirEtapa({ etapa, anios }) {
  if (!aniosValidos(anios)) return null
  if ((etapa === 'adulto' || etapa === 'entero') && +anios >= 7) return { etapa: 'tranquilo', texto: 'Desde los 7 años suele gastar menos energía.', boton: 'Cambiar a Senior' }
  if (etapa === 'tranquilo' && +anios < 7) return { etapa: 'adulto', texto: 'Senior es desde los 7 años.', boton: 'Cambiar a Adulto esterilizado' }
  return null
}
export const OBJETIVOS = [
  { id: 'mantener', texto: 'Mantener' },
  { id: 'bajar', texto: 'Bajar' },
  { id: 'subir', texto: 'Subir' },
  { id: 'musculo', texto: 'Músculo' },
]
export const rer = (kg) => 70 * kg ** 0.75

export function calcularPorcion({ peso, etapa, objetivo = 'mantener', meta }, kcalPorKg) {
  const e = ETAPAS.find((x) => x.id === etapa)
  if (!(peso >= 0.5 && peso <= 110)) return { error: 'Escribe un peso entre 0.5 y 110 kg.' }
  if (e.factor === null) return { veterinario: true }
  const obj = e.cachorro || e.cuidado ? 'mantener' : objetivo
  if (obj === 'bajar' && !(meta > 0 && meta < peso)) return { error: 'El peso ideal debe ser menor que el actual.' }
  if (obj === 'subir' && !(meta > peso && meta <= 110)) return { error: 'El peso objetivo debe ser mayor que el actual.' }
  let kcal = rer(peso) * e.factor
  if (obj === 'bajar') kcal = rer(meta)
  if (obj === 'subir') kcal = rer(meta) * e.factor * 1.2
  if (obj === 'musculo') kcal *= 1.1
  const porque = obj === 'bajar' ? 'Usamos el factor 1.0 sobre su peso ideal para que baje poco a poco.'
    : obj === 'subir' ? 'Usamos su peso objetivo y 20 % más de energía. Súbele la ración poco a poco.'
    : `Usamos el factor ${e.factor.toFixed(1)} porque ${e.porque}${obj === 'musculo' ? ', más 10 % para ganar músculo' : ''}.`
  return { kcal, gramos: (kcal / kcalPorKg) * 1000, tomas: e.tomas || 2, porque }
}

// Combinación barata y con pocas piezas que cubre los kilos pedidos. Trabaja en medios kilos.
// Cada pieza suma $10 al comparar: 2 paquetes grandes ganan a 3 chicos más una bolsa por $10.
const PESO_PIEZA = 10

export function mejorCompra(kg, opciones) {
  const n = Math.ceil(kg * 2 - 1e-9)
  const mejor = [{ precio: 0, kg: 0, puntos: 0, items: {} }]
  for (let i = 1; i <= n; i++) {
    for (const o of opciones) {
      const previo = mejor[Math.max(0, i - o.kg * 2)]
      const precio = previo.precio + o.precio
      const kilos = previo.kg + o.kg
      const puntos = previo.puntos + o.precio + PESO_PIEZA
      if (!mejor[i] || puntos < mejor[i].puntos || (puntos === mejor[i].puntos && kilos > mejor[i].kg))
        mejor[i] = { precio, puntos, kg: kilos, items: { ...previo.items, [o.id]: (previo.items[o.id] || 0) + 1 } }
    }
  }
  return mejor[n]
}
