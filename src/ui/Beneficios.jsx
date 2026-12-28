import { CONFIG } from '../config.js'
import { pesos } from '../lib/pedido.js'
import { calcularPorcion } from '../lib/calculadora.js'
import { Titulo } from './Piezas.jsx'
import { Recompensas } from './Cuenta.jsx'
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
  if (nivel.frecuente) lista.push('Ya eres cliente frecuente. Gracias por confiar en Ahumakan.')
  return lista
}

export default function Beneficios(p) {
  const lista = avisos(p)
  const { nivel } = p
  const pasos = [
    ['Envío a domicilio', pesos(CONFIG.envioFijo), `en todo el municipio de ${CONFIG.municipio}, desde ${pesos(CONFIG.compraMinima)} de compra`],
    [`${CONFIG.envioGratisKg} kg o más`, 'Gratis', 'el envío a domicilio'],
    ['Recomienda a un amigo', '1 kg gratis', 'de Res + Pollo o Pollo + Omega cuando haga su primera compra. Avísanos por WhatsApp'],
  ]
  return (
    <section id="beneficios" className="seccion">
      <Titulo texto="Y de vez en cuando, regalos sorpresa para nuestros clientes: aceite de salmón, snacks, sazonadores o un kilo gratis.">Envíos y beneficios</Titulo>
      <ol className="pasos">{pasos.map(([t, n, d], i) => <li key={t} className={'tarjeta' + (i === 1 ? ' actual' : '')}><h3>{t}</h3><b className="grande">{n}</b><p>{d}</p></li>)}</ol>
      <div className="tarjeta registro"><div><h3>{nivel.registrado ? 'Ya tienes tus recompensas de registro' : 'Regístrate gratis y gana más'}</h3><p>{nivel.registrado ? 'Se aplican solas en cada pedido.' : 'Es opcional y solo pedimos tu correo. Puedes comprar sin registrarte.'}</p><button type="button" className="boton" onClick={p.abrirCuenta}>{nivel.registrado ? 'Ver mi cuenta' : 'Registrarme'}</button></div><Recompensas /></div>
      {lista.length > 0 && <div className="tarjeta avisos"><h3>Tus avisos</h3><ul>{lista.map((a) => <li key={a}>{a}</li>)}</ul></div>}
    </section>
  )
}
