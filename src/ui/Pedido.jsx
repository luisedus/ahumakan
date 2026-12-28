import { useRef, useState } from 'react'
import { VARIANTES, foto } from '../datos.js'
import { CONFIG } from '../config.js'
import { MUNICIPIOS, descuentoCompra, opcionesEnvio } from '../lib/envio.js'
import { guardarPedido, nuevoId } from '../lib/bd.js'
import { calcularPorcion } from '../lib/calculadora.js'
import { enlaceWhatsApp, mensajePedido, pesos, resumen, telefonoValido } from '../lib/pedido.js'
import { Contador, Panel } from './Piezas.jsx'

const precio = (o) => o.cliente === null ? 'Por confirmar' : o.cliente === 0 ? 'Gratis' : pesos(o.cliente)

export default function Pedido({ carrito, poner, datos, setDatos, nivel, prueba, setPrueba, perro, registrar, abrirCuenta, cerrar }) {
  const [listo, setListo] = useState(false)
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
  const escribir = (k) => (e) => setDatos({ ...datos, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const faltaMinimo = domicilio ? CONFIG.compraMinima - r.subtotal : 0
  const falta = !datos.nombre?.trim() ? 'Escribe tu nombre.'
    : !telefonoValido(datos.telefono) ? 'Escribe tu WhatsApp a 10 dígitos.'
    : !envio ? 'Elige cómo quieres recibirlo.'
    : domicilio && !datos.direccion?.trim() ? 'Escribe tu dirección.'
    : faltaMinimo > 0 ? `La compra mínima a domicilio es de ${pesos(CONFIG.compraMinima)}. Te faltan ${pesos(faltaMinimo)}, o recógelo gratis en ${CONFIG.punto.nombre}.` : ''
  if (!r.piezas) return <Panel titulo="Mi pedido" nota="Aún no agregas nada" cerrar={cerrar}><div className="cuerpo"><p>Elige una fórmula y aparecerá aquí.</p><button type="button" className="boton" onClick={cerrar}>Ver fórmulas</button></div></Panel>
  // El mismo pedido conserva su folio aunque presione enviar dos veces.
  const huella = JSON.stringify([carrito, datos.entrega, municipio, datos.direccion, datos.telefono, datos.nombre])
  if (intento.current.huella !== huella) intento.current = { huella, id: nuevoId() }
  const { id } = intento.current
  const enviar = () => {
    if (!intento.current.listo) registrar({ carrito, total, kg: r.kg })
    intento.current.listo = true
    setListo(true)
    const meta = { bajar: parseFloat(perro.bajar) || perro.peso * 0.9, subir: parseFloat(perro.subir) || perro.peso * 1.1 }[perro.objetivo]
    const { gramos } = datos.conPerro ? calcularPorcion({ peso: parseFloat(perro.peso), etapa: perro.etapa, objetivo: perro.objetivo, meta }, CONFIG.kcalPorKg) : {}
    // Si la base falla, el pedido llega de todos modos por WhatsApp.
    guardarPedido({ id, nombre: datos.nombre.trim(), telefono: telefonoValido(datos.telefono), direccion: datos.direccion?.trim(), municipio, entrega: datos.entrega, avisar: !!datos.avisar, gramos_dia: gramos ? Math.round(gramos) : null, productos: Object.fromEntries(r.lineas.map((l) => [l.id, l.cantidad])) })
      .then(() => registrar(null)).catch((e) => console.warn('No se guardó el pedido', e.message))
  }
  const texto = envio && mensajePedido({ ...r, envio, descuento, folio: id.slice(0, 6).toUpperCase(), datos: { ...datos, municipio, perro: datos.conPerro ? `${perro.nombre?.trim() ? `${perro.nombre.trim()}, ` : ''}${perro.raza}, ${perro.peso} kg` : '' } })
  return (
    <Panel titulo="Mi pedido" nota="Lo confirmas por WhatsApp" cerrar={cerrar}>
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
        {envio && domicilio && <p>Entregamos de 2 pm a 9 pm. El tiempo de entrega puede variar según la demanda y la distancia.</p>}
        <label className="casilla" htmlFor="avisar"><input id="avisar" type="checkbox" checked={!!datos.avisar} onChange={escribir('avisar')} />Quiero recordatorios y avisos de mis beneficios por WhatsApp</label>
        <label className="casilla" htmlFor="conPerro"><input id="conPerro" type="checkbox" checked={!!datos.conPerro} onChange={escribir('conPerro')} />Incluir a mi perro: {perro.nombre?.trim() || perro.raza}, {perro.peso} kg</label>
        {domicilio && envio?.cliente > 0 && r.kg > 0 && <p>Con {CONFIG.envioGratisKg - r.kg} kg más, tu envío es gratis.</p>}
        <div className="tarjeta total">
          <div><span>Productos</span><span>{pesos(r.subtotal)}</span></div>
          {descuento > 0 && <div><span>Descuento por estar registrado</span><span>-{pesos(descuento)}</span></div>}
          <div><span>Envío</span><span>{envio ? precio(envio) : 'Por elegir'}</span></div>
          <div className="suma"><span>Total{envio?.cliente === null && ' sin envío'}</span><b className="grande">{pesos(total)}</b></div>
        </div>
        {ahorro > 0 && <div className="tarjeta ahorro"><p>Regístrate gratis y ahorra <b>{pesos(Math.round(ahorro * 100) / 100)}</b> en este pedido. Es opcional.</p><button type="button" className="boton borde" onClick={abrirCuenta}>Registrarme</button></div>}
        {falta ? <p className="falta" role="status">{falta}</p> : <a className="boton" href={enlaceWhatsApp(CONFIG.whatsapp, texto)} target="_blank" rel="noreferrer" onClick={enviar}>Enviar pedido por WhatsApp</a>}
        {listo && <p role="status">Se abrió WhatsApp con tu pedido escrito. Falta que presiones enviar ahí.</p>}
        <label className="campo prueba" htmlFor="prueba">Solo para esta prueba: ver la página como<select id="prueba" value={prueba} onChange={(e) => setPrueba(e.target.value)}><option value="">Mi historial real</option><option value="registrado">Cliente registrado</option></select></label>
      </div>
    </Panel>
  )
}
