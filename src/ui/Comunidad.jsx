import { useEffect, useRef, useState } from 'react'
import { VIDEOS } from '../videos.js'
import { COMENTARIOS } from '../comentarios.js'
import { CONFIG } from '../config.js'
import { PREVIA } from '../lib/ubicacion.js'
import { enlaceWhatsApp } from '../lib/pedido.js'
import { leerComentarios, mandarComentario } from '../lib/bd.js'
import { foto } from '../datos.js'
import { Titulo } from './Piezas.jsx'
const perfil = `https://www.tiktok.com/@${CONFIG.tiktok}`
const estrellas = (n) => '★'.repeat(n) + '☆'.repeat(5 - n)

const archivos = import.meta.glob('../video/*', { eager: true, import: 'default' })

export function Videos() {
  const pista = useRef(null)
  const mover = (s) => pista.current.scrollBy({ left: s * (pista.current.firstElementChild.offsetWidth + 14), behavior: 'smooth' })
  // Solo suena un video a la vez.
  const alReproducir = (e) => pista.current.querySelectorAll('video').forEach((v) => v !== e.target && v.pause())
  return (
    <section id="videos" className="seccion">
      <div className="conFlechas"><Titulo texto="Clientes y perros que ya conocen Ahumakan.">Videos</Titulo>
        <div><button type="button" onClick={() => mover(-1)} aria-label="Videos anteriores">‹</button><button type="button" onClick={() => mover(1)} aria-label="Más videos">›</button></div></div>
      <ul className="carrusel" ref={pista}>
        {VIDEOS.map((v) => <li key={v.tiktok || v.archivo}>
          {v.archivo ? <video controls playsInline preload="none" poster={archivos[`../video/${v.archivo}.jpg`]} src={archivos[`../video/${v.archivo}.mp4`]} onPlay={alReproducir} aria-label={v.titulo} />
            : PREVIA ? <a className="cuadro" href={`${perfil}/video/${v.tiktok}`} target="_blank" rel="noreferrer"><img src={foto('logo')} alt="" /><b>Ver en TikTok</b></a>
            : <iframe src={`https://www.tiktok.com/player/v1/${v.tiktok}?rel=0&description=0&music_info=0`} title={v.titulo} loading="lazy" allow="fullscreen" />}
          <p>{v.titulo}</p></li>)}
      </ul>
      <p className="nota">El tiempo de entrega puede variar según la demanda y la distancia.</p>
    </section>
  )
}

export function Comentarios({ registrado }) {
  const [publicados, setPublicados] = useState(COMENTARIOS)
  const [aviso, setAviso] = useState('')
  useEffect(() => { leerComentarios().then((l) => l.length && setPublicados([...l, ...COMENTARIOS])).catch(() => {}) }, [])
  const enviar = async () => {
    setAviso('Enviando…')
    try { await mandarComentario({ nombre: f.nombre.trim(), perro: f.perro.trim() || null, estrellas: f.estrellas, texto: f.texto.trim() }); setF({ nombre: '', perro: '', estrellas: 0, texto: '', acepto: false }); setAviso('Gracias. Aparecerá aquí cuando Ahumakan lo apruebe.') } catch { setAviso('No se pudo enviar. Intenta otra vez.') }
  }
  const [f, setF] = useState({ nombre: '', perro: '', estrellas: 0, texto: '', acepto: false })
  const listo = f.nombre.trim() && f.texto.trim() && f.estrellas && f.acepto
  const enlace = enlaceWhatsApp(CONFIG.whatsapp, [`Comentario para la página (${f.estrellas} de 5 estrellas):`, f.texto.trim(), '', `Nombre: ${f.nombre.trim()}`, ...(f.perro.trim() ? [`Perro: ${f.perro.trim()}`] : []), 'Acepto que se publique en la página.'].join('\n'))
  const escribir = (k) => (e) => setF({ ...f, [k]: e.target.value })
  return (
    <section id="comentarios" className="seccion">
      <Titulo texto="Opiniones de clientes, revisadas por Ahumakan antes de publicarse.">Lo que dicen nuestros clientes</Titulo>
      <div className="opiniones">
        <div className="publicados">{publicados.length
          ? publicados.map((c) => <figure className="tarjeta" key={c.id || c.nombre + c.fecha}><span role="img" aria-label={`${c.estrellas} de 5 estrellas`}>{estrellas(c.estrellas)}</span><blockquote>{c.texto}</blockquote><figcaption><b>{c.nombre}</b>{c.perro && <>, {c.perro}</>}</figcaption></figure>)
          : <div className="tarjeta vacio"><img src={foto('alto')} alt="" /><h3>Aún no hay comentarios</h3><p>Cuéntanos cómo le fue a tu perro y sé de los primeros.</p></div>}</div>
        <form className="tarjeta opinar" onSubmit={(e) => e.preventDefault()}>
          <h3>Deja tu comentario</h3>
          <div className="calificar" role="group" aria-label="Calificación">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n} de 5 estrellas`} aria-pressed={f.estrellas === n} className={n <= f.estrellas ? 'llena' : ''} onClick={() => setF({ ...f, estrellas: n })}>★</button>)}</div>
          <label className="campo" htmlFor="cNombre">Tu nombre<input id="cNombre" autoComplete="given-name" value={f.nombre} onChange={escribir('nombre')} /></label>
          <label className="campo" htmlFor="cPerro">Nombre y raza de tu perro<input id="cPerro" value={f.perro} onChange={escribir('perro')} /></label>
          <label className="campo" htmlFor="cTexto">¿Cómo le fue?<textarea id="cTexto" rows="4" maxLength="500" value={f.texto} onChange={escribir('texto')} /></label>
          <label className="casilla" htmlFor="cAcepto"><input id="cAcepto" type="checkbox" checked={f.acepto} onChange={(e) => setF({ ...f, acepto: e.target.checked })} />Acepto que se publique con mi nombre</label>
          {registrado ? <button type="button" className="boton" disabled={!listo} onClick={enviar}>Enviar comentario</button> : listo ? <a className="boton" href={enlace} target="_blank" rel="noreferrer">Enviar por WhatsApp</a> : <button type="button" className="boton" disabled>Enviar por WhatsApp</button>}
          {aviso && <p role="status">{aviso}</p>}
        </form>
      </div>
    </section>
  )
}
