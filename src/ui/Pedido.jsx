import { useRef, useState } from 'react'
import { VARIANTES, foto } from '../datos.js'
import { CONFIG } from '../config.js'
import { MUNICIPIOS, descuentoCompra, opcionesEnvio } from '../lib/envio.js'
import { guardarPedido, nuevoId, pagarAlRecibir, pagarEnLinea, pagarPorTransferencia } from '../lib/bd.js'
import { calcularPorcion, edadTexto } from '../lib/calculadora.js'
import { enlaceWhatsApp, mensajePedido, pesos, resumen, telefonoValido } from '../lib/pedido.js'
import { REPETIR, fechaTexto, horaTexto } from '../lib/agenda.js'
import Pago from './Pago.jsx'
import Agenda from './Agenda.jsx'
import { Contador, Panel } from './Piezas.jsx'

const precio = (o) => o.cliente === null ? 'Por confirmar' : o.cliente === 0 ? 'Gratis' : pesos(o.cliente)

export default function Pedido({ carrito, poner, datos, setDatos, nivel, prueba, setPrueba, perro, registrar, abrirCuenta, cerrar }) {
  const [estado, setEstado] = useState('')
  const [cita, setCita] = useState({ dia: '', hora: '' })
  const [vuelta, setVuelta] = useState(0)
  const r = resumen(carrito, VARIANTES)
  const municipio = datos.municipio || CONFIG.municipio
  const opciones = opcionesEnvio({ municipio, kg: r.kg }, CONFIG)
  const envio = opciones.find((o) => o.id === datos.entrega)
  const descuento = descuentoCompra({ envio, kg: r.kg, subtotal: r.subtotal, nivel }, CONFIG)
  const total = r.subtotal - descuento + (envio?.cliente || 0)
  // Cuánto ahorraría en este mismo pedido si se registra.
  const ahorro = nivel.registrado ? 0 : descuentoCompra({ envio, kg: r.kg, subtotal: r.subtotal, nivel: { registrado: true } }, CONFIG)
  const intento = useRef({})
  const domicilio = datos.entrega !== 'punto'
  // La agenda es para domicilio en el municipio; en los demás la acuerda el dueño.
  const conAgenda = datos.entrega === 'domicilio' && municipio === CONFIG.municipio
  const zona = conAgenda && CONFIG.zonas.find((z) => z.id === datos.zona)
  const agendado = zona && cita.dia && cita.hora
  const repetir = agendado ? datos.repetir || 0 : 0
  // Sin envío definido no hay total que transferir.
  const formas = [['entrega', 'Al recibir', 'Lo acuerdas con el dueño', 'al recibir'], ['mercadopago', 'Pagar ahora', 'Tarjeta, transferencia u OXXO con Mercado Pago', 'en línea con Mercado Pago'], ['transferencia', 'Transferencia', 'Desde la app de tu banco', 'transferencia']].filter(([k]) => k === 'entrega' || (CONFIG.pagos[k] && envio && envio.cliente !== null))
  const pago = formas.some(([k]) => k === datos.pago) ? datos.pago : 'entrega'
  const escribir = (k) => (e) => setDatos({ ...datos, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const faltaMinimo = domicilio ? CONFIG.compraMinima - r.subtotal : 0
  const falta = !datos.nombre?.trim() ? 'Escribe tu nombre.'
    : !telefonoValido(datos.telefono) ? 'Escribe tu WhatsApp a 10 dígitos.'
    : !envio ? 'Elige cómo quieres recibirlo.'
    : domicilio && !datos.direccion?.trim() ? 'Escribe tu dirección.'
    : faltaMinimo > 0 ? `La compra mínima a domicilio es de ${pesos(CONFIG.compraMinima)}. Te faltan ${pesos(faltaMinimo)}, o recógelo gratis en ${CONFIG.punto.nombre}.`
    : conAgenda && !datos.zona ? 'Elige tu zona.'
    : zona && cita.dia && !cita.hora ? 'Elige la hora de tu entrega.' : ''
  if (!r.piezas) return <Panel titulo="Mi pedido" nota="Aún no agregas nada" cerrar={cerrar}><div className="cuerpo"><p>Elige una fórmula y aparecerá aquí.</p><button type="button" className="boton" onClick={cerrar}>Ver fórmulas</button></div></Panel>
  // El mismo pedido conserva su folio aunque presione enviar dos veces.
  const huella = JSON.stringify([carrito, datos.entrega, municipio, datos.direccion, datos.telefono, datos.nombre, datos.zona, cita, repetir])
  if (intento.current.huella !== huella) intento.current = { huella, id: nuevoId() }
  const { id } = intento.current
  const texto = (apartado) => mensajePedido({ ...r, envio, descuento, folio: id.slice(0, 6).toUpperCase(),
    cita: { zona: zona && zona.nombre, cuando: agendado ? `${fechaTexto(cita.dia)}, ${horaTexto(cita.hora)}${apartado ? '' : ' (por confirmar)'}` : conAgenda ? 'por confirmar' : '', repetir: repetir ? REPETIR.find(([n]) => n === repetir)[1].toLowerCase() : '' },
    datos: { ...datos, municipio, pago: formas.length > 1 ? formas.find(([k]) => k === pago)[3] : '', perro: datos.conPerro ? `${perro.nombre?.trim() ? `${perro.nombre.trim()}, ` : ''}${perro.raza}${edadTexto(perro) && ` ${edadTexto(perro)}`}, ${perro.peso} kg` : '' } })
  const enviar = async () => {
    // La ventana se abre en el toque para que el navegador no la bloquee. Si va a pagar antes, primero ve los datos aquí.
    const ventana = pago === 'entrega' ? window.open('', '_blank') : null
    setEstado('enviando')
    const meta = { bajar: parseFloat(perro.bajar) || perro.peso * 0.9, subir: parseFloat(perro.subir) || perro.peso * 1.1 }[perro.objetivo]
    const { gramos } = datos.conPerro ? calcularPorcion({ peso: parseFloat(perro.peso), etapa: perro.etapa, objetivo: perro.objetivo, meta }, CONFIG.kcalPorKg) : {}
    let apartado = false, cobro = null
    try {
      await guardarPedido({ id, nombre: datos.nombre.trim(), telefono: telefonoValido(datos.telefono), direccion: datos.direccion?.trim(), municipio, entrega: datos.entrega, avisar: !!datos.avisar, gramos_dia: gramos ? Math.round(gramos) : null,
        zona: zona ? zona.id : null, dia: agendado ? cita.dia : null, hora: agendado ? cita.hora : null, repetir: repetir || null, productos: Object.fromEntries(r.lineas.map((l) => [l.id, l.cantidad])) })
      apartado = true
      registrar(null)
      if (pago === 'transferencia') cobro = await pagarPorTransferencia(id).catch(() => null)
      if (pago === 'entrega' && intento.current.listo) await pagarAlRecibir(id).catch(() => {})
      if (pago === 'mercadopago') {
        const enlaceMP = await pagarEnLinea(id).catch(() => null)
        if (enlaceMP) {
          if (!intento.current.listo) registrar({ carrito, total, kg: r.kg })
          return location.assign(enlaceMP)
        }
      }
    } catch (e) {
      if (e.message?.includes('HORARIO_OCUPADO')) { ventana?.close(); setVuelta((n) => n + 1); return setEstado('ocupado') }
      // Si la base falla, el pedido llega de todos modos por WhatsApp.
      console.warn('No se guardó el pedido', e.message)
    }
    if (!intento.current.listo) registrar({ carrito, total, kg: r.kg })
    intento.current.listo = true
    const enlace = enlaceWhatsApp(CONFIG.whatsapp, texto(apartado))
    if (ventana) { ventana.opener = null; ventana.location.href = enlace }
    setEstado({ enlace, apartado, huella, cobro, pago })
  }
  return (
    <Panel titulo="Mi pedido" nota={pago === 'mercadopago' ? 'Se confirma al recibir tu pago' : 'Lo confirmas por WhatsApp'} cerrar={cerrar}>
      <div className="cuerpo">
        {r.lineas.map((l) => <div className="tarjeta renglon" key={l.id}><img src={foto(l.foto)} alt="" /><div><h4>{l.nombre}</h4><p>{l.presentacion}, {pesos(l.precio)}</p><Contador n={l.cantidad} nombre={l.nombre} cambiar={(n) => poner(l.id, n)} /></div><b>{pesos(l.total)}</b></div>)}
        <label className="campo" htmlFor="nombre">Tu nombre<input id="nombre" autoComplete="name" value={datos.nombre || ''} onChange={escribir('nombre')} /></label>
        <label className="campo" htmlFor="telefono">Tu WhatsApp<input id="telefono" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="10 dígitos" value={datos.telefono || ''} onChange={escribir('telefono')} /></label>
        <label className="campo" htmlFor="direccion">Dirección<input id="direccion" autoComplete="street-address" placeholder="Calle, número y colonia" value={datos.direccion || ''} onChange={escribir('direccion')} /></label>
        <label className="campo" htmlFor="municipio">Municipio<select id="municipio" value={municipio} onChange={escribir('municipio')}>{MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}</select></label>
        <fieldset className="entregas"><legend>¿Cómo quieres recibirlo?</legend>
          {opciones.map((o) => <label key={o.id} htmlFor={`e-${o.id}`} className={o.id === datos.entrega ? 'elegida' : ''}><input id={`e-${o.id}`} type="radio" name="entrega" value={o.id} checked={o.id === datos.entrega} onChange={escribir('entrega')} />
            <span><b>{o.id === 'punto' ? 'Punto de entrega' : o.nombre}</b><small>{o.motivo}</small></span>
            <strong>{precio(o)}</strong></label>)}
        </fieldset>
        {datos.entrega === 'punto' && <p>{CONFIG.punto.direccion}. <a href={CONFIG.punto.mapa} target="_blank" rel="noreferrer">Ver en el mapa</a>. El día y la hora los acuerdas por WhatsApp.</p>}
        {conAgenda && <Agenda datos={datos} setDatos={setDatos} cita={cita} setCita={setCita} vuelta={vuelta} />}
        {envio && domicilio && !conAgenda && <p>El dueño te confirma el día y la hora{envio.cliente === null && ", y el envío,"} por WhatsApp.</p>}
        <label className="casilla" htmlFor="avisar"><input id="avisar" type="checkbox" checked={!!datos.avisar} onChange={escribir('avisar')} />Quiero recordatorios y avisos de mis beneficios por WhatsApp</label>
        <label className="casilla" htmlFor="conPerro"><input id="conPerro" type="checkbox" checked={!!datos.conPerro} onChange={escribir('conPerro')} />Incluir a mi perro: {perro.nombre?.trim() || perro.raza}, {perro.peso} kg</label>
        {domicilio && envio?.cliente > 0 && r.kg > 0 && <p>Con {CONFIG.envioGratisKg - r.kg} kg más, tu envío es gratis.</p>}
        <div className="tarjeta total">
          <div><span>Productos</span><span>{pesos(r.subtotal)}</span></div>
          {descuento > 0 && <div><span>Descuento por estar registrado</span><span>-{pesos(descuento)}</span></div>}
          <div><span>Envío</span><span>{envio ? precio(envio) : 'Por elegir'}</span></div>
          <div className="suma"><span>Total{envio?.cliente === null && ' sin envío'}</span><b className="grande">{pesos(total)}</b></div>
        </div>
        {formas.length > 1 && <fieldset className="entregas"><legend>¿Cómo quieres pagar?</legend>
          {formas.map(([k, t, d]) => <label key={k} htmlFor={`p-${k}`} className={pago === k ? 'elegida' : ''}><input id={`p-${k}`} type="radio" name="pago" value={k} checked={pago === k} onChange={escribir('pago')} /><span><b>{t}</b><small>{d}</small></span></label>)}
        </fieldset>}
        {ahorro > 0 && <div className="tarjeta ahorro"><p>Regístrate gratis y ahorra <b>{pesos(Math.round(ahorro * 100) / 100)}</b> en este pedido. Es opcional.</p><button type="button" className="boton borde" onClick={abrirCuenta}>Registrarme</button></div>}
        {estado === 'ocupado' && <p className="falta" role="alert">Alguien acaba de tomar esa hora. Elige otra, por favor.</p>}
        {estado.huella === huella && estado.pago === pago ? <div className="tarjeta ahorro" role="status" ref={(e) => e && !e.dataset.visto && (e.dataset.visto = 1, e.scrollIntoView({ block: 'center' }))}>
            {estado.apartado && agendado && <p><b>Apartamos el {fechaTexto(cita.dia)} a las {horaTexto(cita.hora)}.</b></p>}
            {estado.cobro ? <Pago cobro={estado.cobro} /> : pago !== 'entrega' && <p>{pago === 'mercadopago' ? 'No pudimos abrir Mercado Pago. No se te cobró nada; acuerda el pago con el dueño por WhatsApp.' : 'No pudimos mostrar los datos. El dueño te los manda por WhatsApp.'}</p>}
            <p>{estado.cobro ? 'Último paso: ' : ''}{estado.cobro ? 'envía' : 'Envía'} tu pedido por WhatsApp para que el dueño lo confirme.</p>
            <a className="boton" href={estado.enlace} target="_blank" rel="noreferrer">Enviar por WhatsApp</a></div>
          : falta ? <p className="falta" role="status">{falta}</p> : <button type="button" className="boton" disabled={estado === 'enviando'} onClick={enviar}>{estado === 'enviando' ? 'Apartando…' : pago === 'transferencia' ? 'Continuar y ver la CLABE' : pago === 'mercadopago' ? `Continuar y pagar ${pesos(total)}` : 'Enviar pedido por WhatsApp'}</button>}
        <label className="campo prueba" htmlFor="prueba">Solo para esta prueba: ver la página como<select id="prueba" value={prueba} onChange={(e) => setPrueba(e.target.value)}><option value="">Mi historial real</option><option value="registrado">Cliente registrado</option></select></label>
      </div>
    </Panel>
  )
}
