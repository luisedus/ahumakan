import { useState } from 'react'
import { PRODUCTOS, foto } from '../datos.js'
import { CONFIG } from '../config.js'
import { enlaceWhatsApp, pesos } from '../lib/pedido.js'
import { Contador, Titulo } from './Piezas.jsx'

const preguntar = (p) => enlaceWhatsApp(CONFIG.whatsapp, `Hola, ¿qué precio tiene ${p.nombre}?`)

function Accion({ producto, id, carrito, poner }) {
  if (!producto.variantes.length) return <a className="agregar" href={preguntar(producto)} target="_blank" rel="noreferrer">Preguntar precio</a>
  if (producto.variantes.find((v) => v.id === id)?.agotado) return <button type="button" className="agregar" disabled>Agotado</button>
  const n = carrito[id] || 0
  return n ? <Contador n={n} nombre={producto.nombre} cambiar={(x) => poner(id, x)} />
    : <button type="button" className="agregar" onClick={() => poner(id, 1)}>Agregar</button>
}

function Tarjeta({ producto: p, ...resto }) {
  const [id, setId] = useState(p.variantes[0]?.id)
  const formula = p.tipo === 'formula'
  return (
    <article className={formula ? 'formula' : 'tarjeta otro'} style={formula ? { background: p.color, color: p.oscuro ? '#1d0d02' : '#fff' } : undefined}>
      <div className="nombre"><h3>{p.nombre}</h3><p>{p.lema}</p></div>
      <img src={foto(p.foto || p.id)} alt={p.nombre} loading="lazy" />
      {p.lleva && <p className="lleva">{p.lleva}</p>}
      <div className="compra">
        {p.variantes.length > 1 && <div className="medidas" role="group" aria-label={`Presentación de ${p.nombre}`}>
          {p.variantes.map((v) => <button type="button" key={v.id} aria-pressed={v.id === id} onClick={() => setId(v.id)}><span>{v.presentacion}</span><b>{pesos(v.precio)}</b></button>)}
        </div>}
        {p.variantes.length === 1 && <b className="grande">{pesos(p.variantes[0].precio)}</b>}
        <Accion producto={p} id={id} {...resto} />
      </div>
    </article>
  )
}
const Lista = ({ tipo, ...r }) => PRODUCTOS.filter((p) => p.tipo === tipo).map((p) => <Tarjeta key={p.id} producto={p} {...r} />)

export const Formulas = (r) => (
  <section id="formulas" className="seccion primera">
    <Titulo texto={`Entrega gratis en ${CONFIG.punto.nombre}. A domicilio cuesta ${pesos(CONFIG.envioFijo)}, y es gratis desde ${CONFIG.envioGratisKg} kg.`}>Elige su fórmula</Titulo>
    <div className="formulas"><Lista tipo="formula" {...r} /></div>
  </section>
)
export const Otros = (r) => (
  <section id="paquetes" className="seccion">
    <Titulo texto="Paquetes con medio kilo de regalo, de una fórmula o mitad y mitad, y complementos para su plato.">Paquetes y extras</Titulo>
    <div className="otros"><Lista tipo="paquete" {...r} /><Lista tipo="extra" {...r} /></div>
  </section>
)
