import { describe, it, expect } from 'vitest'
import { opcionesEnvio, nivelCliente, descuentoCompra } from '../src/lib/envio.js'
import { aniosValidos, calcularPorcion, edadTexto, etapaCachorro, mejorCompra, mesesValidos, sugerirEtapa } from '../src/lib/calculadora.js'
import { resumen, mensajePedido, pesos, telefonoValido } from '../src/lib/pedido.js'
import { responder } from '../src/lib/asistente.js'
import { CONFIG } from '../src/config.js'
import { diaSemana, horariosDe, horaTexto, hoy, sumarDias } from '../src/lib/agenda.js'
import { PRODUCTOS, VARIANTES } from '../src/datos.js'
const op = (...ids) => ids.map((i) => VARIANTES[i])

describe('envío', () => {
  const casa = (x) => opcionesEnvio(x, CONFIG)[1].cliente
  it('cobra $30 parejo y es gratis desde 10 kg', () => {
    expect([1, 9.5, 10, 10.5].map((kg) => casa({ kg }))).toEqual([30, 30, 0, 0])
    expect([casa({ kg: 6.5, municipio: 'Jesús María' }), casa({ kg: 10.5, municipio: 'Jesús María' }), casa({ kg: 10.5, municipio: 'Calvillo' })]).toEqual([50, 0, null])
    expect(opcionesEnvio({ kg: 1, municipio: 'Calvillo' }, CONFIG)[0].cliente).toBe(0)
  })
  it('premia el registro en compras grandes', () => {
    const d = (kg, cliente, registrado) => descuentoCompra({ envio: { cliente }, kg, subtotal: 590, nivel: { registrado } }, CONFIG)
    expect([d(10.5, 0, true), d(9.5, 0, true), d(10.5, null, true), d(10.5, 0, false)]).toEqual([29.5, 0, 0, 0])
  })
  it('reconoce al cliente frecuente', () => {
    const hoy = 1e13
    const n = (l) => nivelCliente(l.map(([d, kg]) => ({ fecha: hoy - d * 86400000, kg })), CONFIG, hoy)
    const dos = [2, 15, 35, 50, 65, 80, 95].map((d) => [d, 1])
    expect(n(dos).frecuente).toBe(true)
    expect(n(dos.slice(0, 6)).frecuente).toBe(false)
    expect(n(dos.filter(([d]) => d !== 50)).frecuente).toBe(false)
    expect(n([[45, 10.5], [100, 10.5]]).frecuente).toBe(true)
    expect(n([[70, 10.5], [100, 10.5]]).frecuente).toBe(false)
    expect(n([[45, 6.5], [100, 6.5]]).frecuente).toBe(false); expect(n([[45, 7], [100, 7]]).frecuente).toBe(true)
    expect(n([]).frecuente).toBe(false)
  })
})
describe('calculadora', () => {
  const c = (x) => calcularPorcion({ peso: 25, etapa: 'adulto', ...x }, 1850)
  it('da los gramos del diseño aprobado', () => {
    expect(Math.round(c({}).gramos)).toBe(677)
    expect(Math.round(c({ objetivo: 'bajar', meta: 22 }).gramos)).toBe(384)
    expect(Math.round(c({ objetivo: 'subir', meta: 28 }).gramos)).toBe(884)
    expect(Math.round(c({ objetivo: 'musculo' }).gramos)).toBe(745)
  })
  it('no calcula lo que debe ver un veterinario ni datos inválidos', () => {
    expect(c({ etapa: 'cuidado' })).toEqual({ veterinario: true })
    expect(c({ peso: 0 }).error).toBeTruthy(); expect(c({ objetivo: 'bajar', meta: 30 }).error).toBeTruthy(); expect(c({ objetivo: 'subir', meta: 20 }).error).toBeTruthy()
  })
  it('ubica al cachorro por su mes exacto', () => {
    expect([2, 3, 4, 11, 12, 18].map(etapaCachorro)).toEqual(['cachorro1', 'cachorro1', 'cachorro2', 'cachorro2', 'cachorro3', 'cachorro3'])
    expect([1, 2, 18, 19, 3.5, '', undefined].map(mesesValidos)).toEqual([false, true, true, false, false, false, false])
  })
  it('usa los años de los adultos', () => {
    expect([0, 1, 25, 26, 2.5, ''].map(aniosValidos)).toEqual([false, true, true, false, false, false])
    expect([edadTexto({ etapa: 'adulto', anios: '1' }), edadTexto({ etapa: 'entero', anios: 3, meses: 5 }), edadTexto({ etapa: 'cachorro2', meses: 5, anios: 3 }), edadTexto({ etapa: 'adulto' })]).toEqual(['de 1 año', 'de 3 años', 'de 5 meses', ''])
    expect([['adulto', 6], ['adulto', 7], ['tranquilo', 6], ['tranquilo', 9], ['trabajo', 9]].map(([etapa, anios]) => sugerirEtapa({ etapa, anios })?.etapa || null)).toEqual([null, 'tranquilo', 'adulto', null, null])
  })
  it('sigue los factores de la guía del dueño', () => {
    const k = (etapa) => Math.round((c({ etapa }).kcal / (70 * 25 ** 0.75)) * 100) / 100
    expect(['cachorro1', 'cachorro2', 'cachorro3', 'adulto', 'entero', 'tranquilo', 'trabajo', 'pesado', 'gestante', 'lactancia'].map(k)).toEqual([3, 2, 2, 1.6, 1.8, 1.3, 2, 3, 2.5, 4])
    expect([c({ etapa: 'cachorro1' }).tomas, c({}).tomas]).toEqual([3, 2])
    expect(c({ etapa: 'lactancia', objetivo: 'bajar', meta: 20 }).kcal).toBe(c({ etapa: 'lactancia' }).kcal)
  })
  it('no pone a dieta a un cachorro', () => expect(c({ etapa: 'cachorro2', objetivo: 'bajar', meta: 10 }).gramos).toBe(c({ etapa: 'cachorro2' }).gramos))
  it('arma una compra barata y con pocas piezas', () => {
    const o = op('res-1', 'res-05', 'pk10', 'pk6')
    expect(mejorCompra(20.5, o)).toMatchObject({ precio: 1180, kg: 21, items: { pk10: 2 } })
    expect(mejorCompra(1.5, op('ternera-1', 'ternera-05'))).toMatchObject({ precio: 155, kg: 1.5 })
  })
})
describe('pedido y asistente', () => {
  it('entiende teléfonos', () => expect(['449 203 8841', '+52 449-203-8841', '5214492038841', '5512345678', '123', undefined].map(telefonoValido)).toEqual(['4492038841', '4492038841', '4492038841', '5512345678', null, null]))
  it('suma y redacta el mensaje', () => {
    const r = resumen({ 'res-1': 3, 'ternera-1': 1, x: 2 }, VARIANTES)
    expect(r).toMatchObject({ subtotal: 280, kg: 4, piezas: 4 })
    const m = mensajePedido({ ...r, envio: opcionesEnvio({ kg: 4 }, CONFIG)[1], datos: { nombre: 'Ana', direccion: 'Calle 1', municipio: 'Aguascalientes' } })
    expect(m).toContain('Total: $310'); expect(m).toContain('Envío: $30')
    expect(pesos(17.5)).toBe('$17.50'); expect(pesos(1180)).toBe('$1,180')
  })
  it('contesta lo que sabe y escala lo demás', () => {
    const r = (q) => responder(q, PRODUCTOS)
    expect(r('¿Cuánto cuesta la ternera?').texto).toContain('$100'); expect(r('¿qué precio tienen?').texto).toContain('Ternera $100')
    expect(r('mi perro es alérgico al pollo').producto).toBe('equino')
    expect(r('¿Me lo traen hoy?').dueno).toBe(true); expect(r('¿cuánto tarda?').texto).toContain('puede variar'); expect(r('¿puedo pagar con tarjeta?').dueno).toBe(true)
    expect(r('mi perro tiene diarrea').texto).toContain('veterinario')
    expect(r('¿cuánto cuesta el envío?').texto).toContain('$30')
    expect(r('¿cuánto come al día?').ir).toBe('calculadora')
    expect(r('¿qué beneficios hay?').ir).toBe('beneficios'); expect(r('precio alto rendimiento').texto).toContain('$90')
    expect(r('precio del sazonador').texto).toContain('$80')
    expect(r('asdf qwer').dueno).toBe(true)
  })
  it.each([
    ['¿Tienen productos veganos?', 'llevan carne'], ['¿Trae hueso?', 'hueso molido'], ['¿Trae conservadores?', 'No lleva conservadores'], ['¿Qué llevan las fórmulas?', 'vísceras'],
    ['¿Llegan a Jesús María?', '$50'], ['¿Llegan a Calvillo?', 'Calvillo'], ['¿Cuál es la compra mínima?', '$300'], ['¿Dónde están ubicados?', 'Bodega Aurrera'], ['¿Puedo recogerlo?', 'Bodega Aurrera'],
    ['¿Entregan los domingos?', 'no entregamos'], ['¿Entregan el martes?', 'no entregamos'], ['¿Entregan los miércoles?', 'zona Centro'], ['¿Qué día entregan en la zona norte?', 'los lunes'], ['¿Qué día entregan en mi zona?', 'Oriente los sábados'],
    ['¿Puedo pedir cada quincena?', 'cada 2'], ['¿Puedo cancelar mi pedido?', 'folio'], ['¿Puedo cambiar la hora?', 'folio'],
    ['¿Cuánto dura en el refrigerador?', '4 días'], ['¿Cuánto dura congelado?', '6 meses'], ['¿Cómo hago el cambio de croquetas?', '25 %'],
    ['¿Sirve para cachorros?', '2 meses'], ['¿Tienen snacks?', '$80'], ['¿Esto cura el cáncer?', 'no cura'], ['Hola', 'Hola. Pregúntame'], ['Muchas gracias', 'Con gusto'],
    ['Aceptan efectivo?', 'en efectivo'], ['¿Es seguro pagar en línea?', 'Mercado Pago, así que'], ['¿Qué formas de pago usan?', 'cualquier tarjeta'],
    ['¿Cuánto come mi perro al día?', 'calculadora'], ['¿Cuánto cuesta el envío?', '$30'], ['Mi perro está enfermo', 'veterinario'],
    ['¿Sirve para gatos?', 'solo para perros'], ['¿Qué pasa si llega en mal estado?', 'foto'], ['¿Y si me llega roto?', 'foto'], ['¿Llega congelado?', 'Sí, llega congelado'], ['Mi perro no se lo quiere comer', 'sartén'], ['¿Y si no le gusta?', 'sazonador'],
    ['¿Hasta cuándo puedo cancelar mi pedido?', '24 horas'], ['¿Cómo guardo lo descongelado?', '4 días'], ['Mi perro está enfermo y no quiere comer', 'veterinario antes'],
    ['¿Cómo hago el cambio en 7 días?', '25 %'], ['¿Entregan en el centro?', 'los miércoles'], ['¿Puedo cambiar el día?', 'folio'],
  ])('contesta %s', (q, x) => expect(responder(q, PRODUCTOS, { mercadopago: true }).texto).toContain(x))
})
describe('agenda', () => {
  it('ofrece 20 horarios por día en el día de su zona', () => {
    const l = horariosDe(1, '2026-12-28', CONFIG)
    expect([...new Set(l.map((x) => x.dia))]).toEqual(['2027-01-04', '2027-01-11', '2027-01-18'])
    expect([l.length, l[0].hora, l[1].hora, l[19].hora]).toEqual([60, '14:00', '14:20', '20:20'])
  })
  it('maneja fechas de Aguascalientes', () => {
    expect(hoy(Date.parse('2026-12-29T05:59:00Z'))).toBe('2026-12-28'); expect(diaSemana('2027-01-03')).toBe(7)
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01'); expect(horaTexto('14:20:00')).toBe('2:20 pm')
  })
})
