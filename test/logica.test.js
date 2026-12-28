import { describe, it, expect } from 'vitest'
import { tarifaRepartidor as t, opcionesEnvio, compraParaGratis, nivelCliente, tarifaDidi, distanciaKm, descuentoCompra } from '../src/lib/envio.js'
import { calcularPorcion, mejorCompra } from '../src/lib/calculadora.js'
import { resumen, mensajePedido, pesos, telefonoValido } from '../src/lib/pedido.js'
import { responder } from '../src/lib/asistente.js'
import { CONFIG } from '../src/config.js'
import { PRODUCTOS, VARIANTES } from '../src/datos.js'
const op = (...ids) => ids.map((i) => VARIANTES[i])

describe('envío', () => {
  it('sigue la tabla de Activa', () => {
    expect([0.5, 1.5, 1.6, 3, 3.1, 5.5, 5.6, 8, 8.1, 10].map((k) => t(k))).toEqual([35, 35, 40, 40, 50, 50, 60, 60, 70, 70])
    expect(t(10.1)).toBe(75); expect(t(12)).toBe(80); expect(t(0)).toBe(null)
    expect(t(2, { lluvia: true, festivo: true })).toBe(80)
  })
  const activa = (x, c = CONFIG) => opcionesEnvio(x, c)[2].cliente
  const frec = { frecuente: true }
  it('ofrece las tres entregas con su descuento', () => {
    expect(opcionesEnvio({ km: 2, subtotal: 60 }, CONFIG).map((o) => [o.id, o.cliente])).toEqual([['punto', 0], ['didi', null], ['activa', 20]])
    expect([activa({ km: 1, subtotal: 60 }), activa({ km: 9, subtotal: 349 }), activa({ km: 9, subtotal: 350 }), activa({ subtotal: 60 })]).toEqual([17.5, 35, 0, null])
    expect([35, 40, 50, 60, 70].map((x) => compraParaGratis(x, CONFIG))).toEqual([175, 200, 250, 300, 350])
    expect(activa({ km: 10, subtotal: 370 })).toBe(0)
  })
  it('da gratis al frecuente en Aguascalientes y 70 % en otro municipio', () => {
    expect([1, 12, 30].map((km) => activa({ km, subtotal: 60, nivel: frec }))).toEqual([0, 0, 0])
    expect(activa({ km: 12, municipio: 'Jesús María', subtotal: 60, nivel: frec })).toBe(24)
    expect(activa({ km: 12, municipio: 'Jesús María', subtotal: 60 })).toBe(40)
  })
  it('premia el registro sin quitarle nada a quien no se registra', () => {
    const reg = { registrado: true }
    expect([activa({ km: 2, subtotal: 60 }), activa({ km: 2, subtotal: 60, nivel: reg })]).toEqual([20, 14])
    expect(activa({ km: 12, municipio: 'Jesús María', subtotal: 60, nivel: { ...reg, ...frec } })).toBe(24)
    const d = (kg, cliente, nivel) => descuentoCompra({ envio: { cliente }, kg, subtotal: 590, nivel }, CONFIG)
    expect([d(10.5, 0, reg), d(6.5, 0, reg), d(10.5, 14, reg), d(10.5, null, reg), d(10.5, 0, {})]).toEqual([29.5, 0, 0, 0, 0])
  })
  it('usa la tarifa de DiDi cuando existe', () => {
    const c = { ...CONFIG, didi: { minimo: 30, base: 20, porKm: 5 } }
    expect(tarifaDidi(1, c.didi)).toBe(30); expect(opcionesEnvio({ km: 6, subtotal: 60 }, c)[1].cliente).toBe(25)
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
  it('mide distancia', () => expect(distanciaKm({ lat: 21, lng: -102 }, { lat: 21.01, lng: -102 })).toBeCloseTo(1.445, 2))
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
    expect(mejorCompra(1.5, op('ternera-1', 'ternera-05'))).toMatchObject({ precio: 170, kg: 1.5 })
  })
})
describe('pedido y asistente', () => {
  it('entiende teléfonos', () => expect(['449 203 8841', '+52 449-203-8841', '5214492038841', '5512345678', '123', undefined].map(telefonoValido)).toEqual(['4492038841', '4492038841', '4492038841', '5512345678', null, null]))
  it('suma y redacta el mensaje', () => {
    const r = resumen({ 'res-1': 3, 'ternera-1': 1, x: 2 }, VARIANTES)
    expect(r).toMatchObject({ subtotal: 290, kg: 4, piezas: 4 })
    const m = mensajePedido({ ...r, envio: opcionesEnvio({ km: 2, subtotal: 290 }, CONFIG)[2], datos: { nombre: 'Ana', direccion: 'Calle 1', municipio: 'Aguascalientes' } })
    expect(m).toContain('Total: $290'); expect(m).toContain('Envío: gratis')
    expect(pesos(17.5)).toBe('$17.50'); expect(pesos(1180)).toBe('$1,180')
  })
  it('contesta lo que sabe y escala lo demás', () => {
    const r = (q) => responder(q, PRODUCTOS)
    expect(r('¿Cuánto cuesta la ternera?').texto).toContain('$110')
    expect(r('mi perro es alérgico al pollo').producto).toBe('equino')
    expect(r('¿Me lo traen hoy?').dueno).toBe(true); expect(r('¿cuánto tarda?').texto).toContain('puede variar'); expect(r('¿puedo pagar con tarjeta?').dueno).toBe(true)
    expect(r('mi perro tiene diarrea').texto).toContain('veterinario')
    expect(r('¿cuánto cuesta el envío?').texto).toContain('$17.50')
    expect(r('¿cuánto come al día?').ir).toBe('calculadora')
    expect(r('¿qué beneficios hay?').ir).toBe('beneficios'); expect(r('precio alto rendimiento').texto).toContain('$90')
    expect(r('precio del sazonador').dueno).toBe(true)
    expect(r('asdf qwer').dueno).toBe(true)
  })
})
