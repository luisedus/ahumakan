// Valores de respaldo. En el sitio mandan los de la tabla `ajustes` de Supabase.
export const CONFIG = {
  whatsapp: '524492038841',
  telefono: '449 203 8841',
  kcalPorKg: 1850,
  // Envío a domicilio: precio parejo, gratis desde estos kilos. En otros municipios lo confirma el dueño.
  envioFijo: 30,
  envioGratisKg: 10,
  compraMinima: 300,
  municipio: 'Aguascalientes',
  envioMunicipios: { 'Jesús María': 50 },
  // Se encienden desde Supabase: `ajustes.mercado_pago` y la tabla `cobro`. Las claves nunca van en este repo.
  pagos: { mercadopago: false, transferencia: false },
  // Recompensa por registrar el correo, que es opcional: descuento en compras con envío gratis por kilos.
  descuentoGrande: 0.05,
  // Cliente frecuente: 3 meses seguidos con 2 compras al mes, o con una compra grande cada 1 o 2 meses.
  comprasPorMes: 2,
  compraGrandeKg: 7,
  // Agenda: un día por zona (1 = lunes) y un cliente por horario.
  agenda: { inicio: '14:00', porHora: 3, porDia: 20, semanas: 3 },
  zonas: [
    { id: 'norte', nombre: 'Norte', dia: 1 }, { id: 'centro', nombre: 'Centro', dia: 3 }, { id: 'sur', nombre: 'Sur', dia: 4 },
    { id: 'poniente', nombre: 'Poniente', dia: 5 }, { id: 'oriente', nombre: 'Oriente', dia: 6 },
  ],
  // Punto de entrega gratis.
  punto: {
    nombre: 'Bodega Aurrera Haciendas',
    direccion: 'Av. Siglo XXI 5190, Haciendas de Aguascalientes',
    mapa: 'https://maps.app.goo.gl/8GNc2xUwqaZg2MmY7',
  },
  tiktok: 'ahumakan19barfags',
  diasAvisoAntes: 5,
}
