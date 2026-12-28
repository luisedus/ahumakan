import { CONFIG } from '../config.js'
import { TRAMOS, compraParaGratis } from '../lib/envio.js'
import { pesos } from '../lib/pedido.js'
import { calcularPorcion } from '../lib/calculadora.js'
import { Titulo } from './Piezas.jsx'
import { Recompensas } from './Cuenta.jsx'
const pct = (n) => `${Math.round(n * 100)} %`
const fecha = (t) => new Date(t).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })

// Avisos que se pueden calcular con lo que hay en este dispositivo.
function avisos({ nivel, ultimo, perro }) {
  const lista = []
  const meta = { bajar: parseFloat(perro.bajar) || perro.peso * 0.9, subir: parseFloat(perro.subir) || perro.peso * 1.1 }[perro.objetivo]
  const { gramos } = calcularPorcion({ peso: parseFloat(perro.peso), etapa: perro.etapa, objetivo: perro.objetivo, meta }, CONFIG.kcalPorKg)
  if (ultimo?.kg && gramos) {
    const dia = ultimo.fecha + (Math.floor((ultimo.kg * 1000) / gramos) - CONFIG.diasAvisoAntes) * 86400000
    lista.push(dia > Date.now() ? `Tu siguiente compra toca el ${fecha(dia)}, antes de que se le acabe.` : 'Ya toca pedir: a tu perro le queda poco alimento.')
  }
  if (nivel.frecuente) lista.push(`Ya eres cliente frecuente. Tu envío es gratis en ${CONFIG.municipio}, y tiene ${pct(CONFIG.descuentoForaneo)} menos en otros municipios.`)
  else if (ultimo) lista.push(nivel.esteMes >= CONFIG.comprasPorMes ? 'Este mes ya cumpliste tus compras. Sigue así 3 meses seguidos.' : `Llevas ${nivel.esteMes} de ${CONFIG.comprasPorMes} compras en los últimos 30 días.`)
  return lista
}

export default function Beneficios(p) {
  const lista = avisos(p)
  const { nivel } = p
  const pasos = [
    ['Desde tu primera compra', pct(CONFIG.descuentoEnvio), 'menos en el envío a domicilio'],
    ['Cliente frecuente', 'Gratis', `el envío en el municipio de ${CONFIG.municipio}, sin importar la distancia`],
    ['Frecuente en otro municipio', pct(CONFIG.descuentoForaneo), 'menos en el envío, como en Jesús María'],
  ]
  const parte = Math.min(1, CONFIG.descuentoEnvio + (nivel.registrado ? CONFIG.extraRegistro : 0))
  const actual = nivel.frecuente ? 1 : 0
  return (
    <section id="beneficios" className="seccion">
      <Titulo texto={`Eres frecuente si durante 3 meses compras al menos ${CONFIG.comprasPorMes} veces al mes, o ${CONFIG.compraGrandeKg} kg o más cada 1 o 2 meses.`}>Beneficios por comprar seguido</Titulo>
      <ol className="pasos">{pasos.map(([t, n, d], i) => <li key={t} className={'tarjeta' + (i === actual ? ' actual' : '')}><h3>{t}</h3><b className="grande">{n}</b><p>{d}</p>{i === actual && <span>Estás aquí</span>}</li>)}</ol>
      <div className="tarjeta registro"><div><h3>{nivel.registrado ? 'Ya tienes tus recompensas de registro' : 'Regístrate gratis y paga menos'}</h3><p>{nivel.registrado ? 'Se aplican solas en cada pedido.' : 'Es opcional y solo pedimos tu correo. Puedes comprar sin registrarte.'}</p><button type="button" className="boton" onClick={p.abrirCuenta}>{nivel.registrado ? 'Ver mi cuenta' : 'Registrarme'}</button></div><Recompensas /></div>
      <div className="tarjeta gratis"><div><h3>Cuánto cuesta el envío con Activa</h3><p>Pagas {nivel.registrado ? `${pct(1 - parte)}` : 'la mitad'} de su tarifa. Si tu compra llega al monto de la última columna, no pagas envío.</p></div>
        <table><thead><tr><th scope="col">Distancia</th><th scope="col">Tarifa</th><th scope="col">Tú pagas</th><th scope="col">Gratis si compras</th></tr></thead>
          <tbody>{TRAMOS.map((t) => <tr key={t.hasta}><th scope="row">{t.texto}</th><td><s>{pesos(t.costo)}</s></td><td><b>{pesos(Math.round(t.costo * (1 - parte) * 100) / 100)}</b></td><td>{pesos(compraParaGratis(t.costo, CONFIG))}</td></tr>)}</tbody></table></div>
      {lista.length > 0 && <div className="tarjeta avisos"><h3>Tus avisos</h3><ul>{lista.map((a) => <li key={a}>{a}</li>)}</ul></div>}
    </section>
  )
}
