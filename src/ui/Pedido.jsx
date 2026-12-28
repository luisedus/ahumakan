import { useRef, useState } from 'react'
import { VARIANTES, foto } from '../datos.js'
import { CONFIG } from '../config.js'
import { MUNICIPIOS, TRAMOS, compraParaGratis, descuentoCompra, opcionesEnvio } from '../lib/envio.js'
import { PREVIA, porDireccion, porGps } from '../lib/ubicacion.js'
import { guardarPedido, nuevoId } from '../lib/bd.js'
import { calcularPorcion } from '../lib/calculadora.js'
import { enlaceWhatsApp, mensajePedido, pesos, resumen, telefonoValido } from '../lib/pedido.js'
import { Contador, Panel } from './Piezas.jsx'

const precio = (o) => o.cliente === null ? (o.id === 'didi' ? 'Por cotizar' : 'Falta distancia') : o.cliente === 0 ? 'Gratis' : pesos(o.cliente)

export default function Pedido({ carrito, poner, datos, setDatos, nivel, prueba, setPrueba, perro, registrar, abrirCuenta, cerrar }) {
  const [aviso, setAviso] = useState('')
  const [listo, setListo] = useState(false)
  const r = resumen(carrito, VARIANTES)
  const lejos = datos.km === 'mas'
  const km = parseFloat(datos.gps ? datos.medido : lejos ? datos.kmExtra : datos.km)
  const municipio = datos.municipio || CONFIG.municipio
  const opciones = opcionesEnvio({ km, municipio, subtotal: r.subtotal, nivel }, CONFIG)
  const envio = opciones.find((o) => o.id === datos.entrega)
  const activa = opciones[2]
  const descuento = descuentoCompra({ envio, kg: r.kg, subtotal: r.subtotal, nivel }, CONFIG)
  const total = r.subtotal - descuento + (envio?.cliente || 0)
  // Cuánto ahorraría en este mismo pedido si se registra.
  const conRegistro = { ...nivel, registrado: true }
  const envio2 = opcionesEnvio({ km, municipio, subtotal: r.subtotal, nivel: conRegistro }, CONFIG).find((o) => o.id === datos.entrega)
  const ahorro = nivel.registrado || !envio || envio.cliente === null ? 0 : total - (r.subtotal - descuentoCompra({ envio: envio2, kg: r.kg, subtotal: r.subtotal, nivel: conRegistro }, CONFIG) + envio2.cliente)
  const intento = useRef({})
  const faltaGratis = datos.entrega === 'activa' && activa.cliente > 0 ? compraParaGratis(activa.tarifa, CONFIG) - r.subtotal : 0
  const domicilio = datos.entrega !== 'punto'
  const distancia = datos.gps ? `${km} km` : TRAMOS.find((t) => t.hasta === km)?.texto || (km ? `${km} km` : '')
  const escribir = (k) => (e) => setDatos({ ...datos, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value, ...(k === 'km' ? { gps: false } : {}) })
  const medir = async (buscar) => {
    setAviso('Calculando distancia…')
    try { const medido = await buscar(); setDatos((d) => ({ ...d, medido, gps: true })); setAviso(`Estás a unos ${medido} km del punto de salida.`) } catch (e) { setAviso(e.message === 'Failed to fetch' ? 'No pudimos buscar tu dirección. Elige la distancia en la lista.' : e.message) }
  }
  const falta = !datos.nombre?.trim() ? 'Escribe tu nombre.'
    : !telefonoValido(datos.telefono) ? 'Escribe tu WhatsApp a 10 dígitos.'
    : !envio ? 'Elige cómo quieres recibirlo.'
    : domicilio && !datos.direccion?.trim() ? 'Escribe tu dirección.'
    : domicilio && !(km > 0) ? 'Falta tu distancia.'
    : domicilio && lejos && !datos.gps && !(km > 10) ? 'Escribe los kilómetros, más de 10.' : ''
  if (!r.piezas) return <Panel titulo="Mi pedido" nota="Aún no agregas nada" cerrar={cerrar}><div className="cuerpo"><p>Elige una fórmula y aparecerá aquí.</p><button type="button" className="boton" onClick={cerrar}>Ver fórmulas</button></div></Panel>
  // El mismo pedido conserva su folio aunque presione enviar dos veces.
  const huella = JSON.stringify([carrito, datos.entrega, km, municipio, datos.direccion, datos.telefono, datos.nombre])
  if (intento.current.huella !== huella) intento.current = { huella, id: nuevoId() }
  const { id } = intento.current
  const enviar = () => {
    if (!intento.current.listo) registrar({ carrito, total, kg: r.kg })
    intento.current.listo = true
    setListo(true)
    const meta = { bajar: parseFloat(perro.bajar) || perro.peso * 0.9, subir: parseFloat(perro.subir) || perro.peso * 1.1 }[perro.objetivo]
    const { gramos } = datos.conPerro ? calcularPorcion({ peso: parseFloat(perro.peso), etapa: perro.etapa, objetivo: perro.objetivo, meta }, CONFIG.kcalPorKg) : {}
    // Si la base falla, el pedido llega de todos modos por WhatsApp.
    guardarPedido({ id, nombre: datos.nombre.trim(), telefono: telefonoValido(datos.telefono), direccion: datos.direccion?.trim(), municipio, entrega: datos.entrega, km: km > 0 ? km : null, avisar: !!datos.avisar, gramos_dia: gramos ? Math.round(gramos) : null, productos: Object.fromEntries(r.lineas.map((l) => [l.id, l.cantidad])) })
      .then(() => registrar(null)).catch((e) => console.warn('No se guardó el pedido', e.message))
  }
  const texto = envio && mensajePedido({ ...r, envio, descuento, folio: id.slice(0, 6).toUpperCase(), distancia, datos: { ...datos, municipio, perro: datos.conPerro ? `${perro.nombre?.trim() ? `${perro.nombre.trim()}, ` : ''}${perro.raza}, ${perro.peso} kg` : '' } })
  return (
    <Panel titulo="Mi pedido" nota="Lo confirmas por WhatsApp" cerrar={cerrar}>
      <div className="cuerpo">
        {r.lineas.map((l) => <div className="tarjeta renglon" key={l.id}><img src={foto(l.foto)} alt="" /><div><h4>{l.nombre}</h4><p>{l.presentacion}, {pesos(l.precio)}</p><Contador n={l.cantidad} nombre={l.nombre} cambiar={(n) => poner(l.id, n)} /></div><b>{pesos(l.total)}</b></div>)}
        <label className="campo" htmlFor="nombre">Tu nombre<input id="nombre" autoComplete="name" value={datos.nombre || ''} onChange={escribir('nombre')} /></label>
        <label className="campo" htmlFor="telefono">Tu WhatsApp<input id="telefono" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="10 dígitos" value={datos.telefono || ''} onChange={escribir('telefono')} /></label>
        <label className="campo" htmlFor="direccion">Dirección<input id="direccion" autoComplete="street-address" placeholder="Calle, número y colonia" value={datos.direccion || ''} onChange={escribir('direccion')} /></label>
        <label className="campo" htmlFor="municipio">Municipio<select id="municipio" value={municipio} onChange={escribir('municipio')}>{MUNICIPIOS.map((m) => <option key={m}>{m}</option>)}</select></label>
        {!PREVIA && <div className="fila"><button type="button" className="boton borde" disabled={!datos.direccion?.trim()} onClick={() => medir(() => porDireccion(datos.direccion, municipio))}>Calcular con mi dirección</button><button type="button" className="boton borde" onClick={() => medir(porGps)}>Usar mi ubicación</button></div>}
        {aviso && <p role="status">{aviso}</p>}
        <label className="campo" htmlFor="km">Distancia desde {CONFIG.punto.nombre}<select id="km" value={datos.gps ? 'gps' : datos.km || ''} onChange={escribir('km')}>
          <option value="" disabled>Elige una opción</option>{datos.gps && <option value="gps">{distancia}, calculada</option>}
          {TRAMOS.map((t) => <option key={t.hasta} value={t.hasta}>{t.texto}</option>)}<option value="mas">Más de 10 km</option></select></label>
        {lejos && !datos.gps && <label className="campo" htmlFor="kmExtra">¿Cuántos kilómetros?<input id="kmExtra" type="number" inputMode="decimal" min="10" step="0.5" value={datos.kmExtra || ''} onChange={escribir('kmExtra')} /></label>}
        <fieldset className="entregas"><legend>¿Cómo quieres recibirlo?</legend>
          {opciones.map((o) => <label key={o.id} htmlFor={`e-${o.id}`} className={o.id === datos.entrega ? 'elegida' : ''}><input id={`e-${o.id}`} type="radio" name="entrega" value={o.id} checked={o.id === datos.entrega} onChange={escribir('entrega')} />
            <span><b>{o.id === 'punto' ? 'Punto de entrega' : `${o.nombre} a domicilio`}</b><small>{o.id === 'punto' ? o.nombre : o.id === 'didi' && o.cliente === null ? `El dueño te confirma el precio. ${o.motivo}` : o.motivo}</small></span>
            <strong>{o.tarifa > 0 && o.cliente < o.tarifa && <s>{pesos(o.tarifa)}</s>}{precio(o)}</strong></label>)}
        </fieldset>
        {datos.entrega === 'punto' && <p>{CONFIG.punto.direccion}. <a href={CONFIG.punto.mapa} target="_blank" rel="noreferrer">Ver en el mapa</a>. El día y la hora los acuerdas por WhatsApp.</p>}
        {envio && domicilio && <p>El tiempo de entrega puede variar según la demanda y la distancia.</p>}
        <label className="casilla" htmlFor="avisar"><input id="avisar" type="checkbox" checked={!!datos.avisar} onChange={escribir('avisar')} />Quiero recordatorios y avisos de mis beneficios por WhatsApp</label>
        <label className="casilla" htmlFor="conPerro"><input id="conPerro" type="checkbox" checked={!!datos.conPerro} onChange={escribir('conPerro')} />Incluir a mi perro: {perro.nombre?.trim() || perro.raza}, {perro.peso} kg</label>
        {faltaGratis > 0 && <p>Agrega {pesos(faltaGratis)} más y Activa te sale gratis.</p>}
        <div className="tarjeta total">
          <div><span>Productos</span><span>{pesos(r.subtotal)}</span></div>
          {descuento > 0 && <div><span>Descuento por estar registrado</span><span>-{pesos(descuento)}</span></div>}
          <div><span>Envío</span><span>{envio ? precio(envio) : 'Por elegir'}</span></div>
          <div className="suma"><span>Total{envio?.cliente === null && ' sin envío'}</span><b className="grande">{pesos(total)}</b></div>
        </div>
        {ahorro > 0 && <div className="tarjeta ahorro"><p>Regístrate gratis y ahorra <b>{pesos(Math.round(ahorro * 100) / 100)}</b> en este pedido. Es opcional.</p><button type="button" className="boton borde" onClick={abrirCuenta}>Registrarme</button></div>}
        {falta ? <p className="falta" role="status">{falta}</p> : <a className="boton" href={enlaceWhatsApp(CONFIG.whatsapp, texto)} target="_blank" rel="noreferrer" onClick={enviar}>Enviar pedido por WhatsApp</a>}
        {listo && <p role="status">Se abrió WhatsApp con tu pedido escrito. Falta que presiones enviar ahí.</p>}
        <label className="campo prueba" htmlFor="prueba">Solo para esta prueba: ver la página como<select id="prueba" value={prueba} onChange={(e) => setPrueba(e.target.value)}><option value="">Mi historial real</option><option value="registrado">Cliente registrado</option><option value="frecuente">Cliente frecuente</option></select></label>
      </div>
    </Panel>
  )
}
