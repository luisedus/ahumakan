import { useState } from 'react'
import { VARIANTES } from '../datos.js'
import { CONFIG } from '../config.js'
import { PREVIA } from '../lib/ubicacion.js'
import { pesos, resumen, telefonoValido } from '../lib/pedido.js'
import { aniosValidos, mesesValidos } from '../lib/calculadora.js'
import { Panel } from './Piezas.jsx'
const pct = (n) => `${Math.round(n * 100)} %`
const ESTADO = { pendiente: 'Por confirmar', confirmado: 'Confirmado', entregado: 'Entregado', cancelado: 'Cancelado' }

export const Recompensas = () => (
  <ul className="recompensas">
    <li><b>{pct(CONFIG.descuentoGrande)} de descuento</b> en compras de {CONFIG.envioGratisKg} kg o más, además del envío gratis</li>
    <li><b>Tu historial y los datos de tu perro</b> en cualquier celular</li>
    <li><b>Repite tu pedido</b> con un toque</li>
  </ul>
)

function Entrar({ cuenta }) {
  const [correo, setCorreo] = useState('')
  const [estado, setEstado] = useState(cuenta.vencido ? 'El enlace ya venció o ya se usó. Pide otro.' : '')
  const [enviado, setEnviado] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    if (PREVIA) return setEstado('El registro funciona en el sitio publicado, no en esta vista previa.')
    setEstado('Enviando…')
    try { await cuenta.entrar(correo); setEnviado(true); setEstado('') } catch { setEstado('No pudimos mandar el correo. Intenta más tarde; mientras, puedes pedir sin registrarte.') }
  }
  if (enviado) return <div className="cuerpo"><h3>Revisa tu correo</h3><p>Te mandamos un enlace a <b>{correo}</b>. Ábrelo en este celular y listo, sin contraseña.</p><p>Si no lo ves, busca en correo no deseado.</p><button type="button" className="boton borde" onClick={() => setEnviado(false)}>Usar otro correo</button></div>
  return (
    <form className="cuerpo" onSubmit={enviar}>
      <h3>Regístrate y gana más</h3>
      <Recompensas />
      <label className="campo" htmlFor="correo">Tu correo<input id="correo" type="email" required autoComplete="email" value={correo} onChange={(e) => setCorreo(e.target.value)} /></label>
      <button className="boton">Enviarme el enlace</button>
      {estado && <p className="falta" role="status">{estado}</p>}
      <p>Es opcional: puedes pedir sin registrarte. Usamos tu correo solo para tu cuenta.</p>
    </form>
  )
}

function Perfil({ cuenta, datos, setDatos, perro, repetir }) {
  const [estado, setEstado] = useState('')
  const escribir = (k) => (e) => { setEstado(''); setDatos({ ...datos, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }) }
  const tel = telefonoValido(datos.telefono)
  const guardar = async (e) => {
    e.preventDefault()
    if (datos.telefono && !tel) return setEstado('Escribe tu WhatsApp a 10 dígitos.')
    setEstado('Guardando…')
    const peso = parseFloat(perro.peso)
    try {
      await cuenta.guardar({ nombre: datos.nombre?.trim() || null, telefono: tel, direccion: datos.direccion?.trim() || null, municipio: datos.municipio || CONFIG.municipio, avisar: !!datos.avisar },
        { nombre: perro.nombre?.trim() || null, raza: perro.raza, peso: peso > 0 ? peso : null, etapa: perro.etapa, meses: /^cachorro/.test(perro.etapa) && mesesValidos(perro.meses) ? +perro.meses : null, anios: !/^cachorro/.test(perro.etapa) && aniosValidos(perro.anios) ? +perro.anios : null, objetivo: perro.objetivo })
      setEstado('Guardado.')
    } catch { setEstado('No se pudo guardar. Intenta otra vez.') }
  }
  return (
    <div className="cuerpo">
      <form className="datos" onSubmit={guardar}>
        <label className="campo" htmlFor="pNombre">Tu nombre<input id="pNombre" autoComplete="name" maxLength="80" value={datos.nombre || ''} onChange={escribir('nombre')} /></label>
        <label className="campo" htmlFor="pTel">Tu WhatsApp<input id="pTel" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="10 dígitos" value={datos.telefono || ''} onChange={escribir('telefono')} /></label>
        <label className="campo" htmlFor="pDir">Dirección<input id="pDir" autoComplete="street-address" maxLength="200" value={datos.direccion || ''} onChange={escribir('direccion')} /></label>
        <label className="casilla" htmlFor="pAvisar"><input id="pAvisar" type="checkbox" checked={!!datos.avisar} onChange={escribir('avisar')} />Quiero recordatorios y avisos de mis beneficios por WhatsApp</label>
        <p>También guardamos el perro de tu calculadora: {perro.nombre?.trim() || perro.raza}, {perro.peso} kg.</p>
        <button className="boton">Guardar mis datos</button>
        {estado && <p role="status">{estado}</p>}
      </form>
      <h3>Mis pedidos</h3>
      {cuenta.pedidos.length ? [...cuenta.pedidos].reverse().slice(0, 20).map((p) => <div className="tarjeta historial" key={p.id}>
        <div><b>{new Date(p.fecha).toLocaleDateString('es-MX', { day: 'numeric', month: 'long' })}</b><span>{ESTADO[p.estado]}</span></div>
        <p>{resumen(p.carrito, VARIANTES).lineas.map((l) => `${l.cantidad} × ${l.nombre} ${l.presentacion}`).join(', ')}</p>
        <div><b>{pesos(p.total)}</b><button type="button" className="boton borde" onClick={() => repetir(p.carrito)}>Repetir</button></div></div>)
        : <p>Aquí verás los pedidos que hagas con tu cuenta.</p>}
      {cuenta.dueno && <a className="boton" href="#dueno">Abrir mi panel</a>}
      <button type="button" className="boton borde" onClick={cuenta.salir}>Cerrar sesión</button>
    </div>
  )
}

export default function Cuenta({ cerrar, ...p }) {
  const { registrado, cliente } = p.cuenta
  return <Panel titulo="Mi cuenta" nota={registrado ? cliente.correo : 'Gratis y opcional'} cerrar={cerrar}>{registrado ? <Perfil {...p} /> : <Entrar cuenta={p.cuenta} />}</Panel>
}
