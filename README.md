# Ahumakan

Tienda de alimento BARF en Aguascalientes: catálogo, calculadora de porciones, pedido por WhatsApp y asistente de dudas.

```
npm install
npm run dev     # abrir en local
npm test        # probar cálculos
npm run build   # genera dist/
```

## Dónde se cambia cada cosa

| Qué | Archivo |
| --- | --- |
| WhatsApp, kcal, envío, kilos para envío gratis y compra mínima | `src/config.js` |
| Productos, precios, ingredientes | `src/datos.js` |
| Fórmulas de la calculadora | `src/lib/calculadora.js` |
| Respuestas del asistente | `src/lib/asistente.js` |
| Razas | `src/razas.js` |
| Comentarios publicados | `src/comentarios.js` |
| Carrusel de videos | `src/videos.js` |

Un producto con `variantes: []` muestra "Preguntar precio".

`npm run build:previa` genera la versión sin base de datos ni reproductor de TikTok, para vistas previas con red cerrada.

## Base de datos (Supabase)

- `supabase/migrations/`: tablas, reglas y permisos. `supabase/pruebas/permisos.sql` las prueba y deshace todo al final.
- Los precios y las reglas de envío se cambian en las tablas `productos` y `ajustes`; los de `src/` son el respaldo si no hay conexión.
- La clave publicable de `src/lib/bd.js` puede ser pública. La clave secreta (`sb_secret_` o `service_role`) nunca va en este repo.
- El registro es **opcional**. Quien no se registra puede pedir igual. Recompensa: `descuento_grande` en `ajustes`.
- Un pedido entra como `pendiente` y cuenta para cliente frecuente cuando pasa a `confirmado`.
- Para dar acceso de dueño: que se registre en la página y ejecutar en el SQL Editor
  `insert into privado.duenos select id from auth.users where email = 'correo@del-dueno';`

## Agenda y panel del dueño

- Cada zona tiene su día en la tabla `zonas` (1 = lunes). Horario, entregas por hora y por día están en `ajustes`.
- Un índice único impide dos clientes en el mismo horario. Un pedido sin confirmar aparta su hora 24 horas.
- Al confirmar un pedido que se repite, la base aparta la siguiente fecha con la misma hora, o la más cercana libre.
- El panel está en `/#dueno` y solo abre con la cuenta del dueño. En la vista previa muestra datos de ejemplo.

## Pago por transferencia

- La CLABE, el titular y el banco se escriben en la tabla `cobro` desde el Table Editor de Supabase. **Nunca en este repo ni en `src/`.**
- Con los tres datos completos, la página ofrece transferencia. Si se borran, deja de ofrecerla.
- Nadie puede cambiar la CLABE desde la página, ni con la cuenta del dueño.
- La página no detecta el depósito: el dueño lo revisa en su banco y presiona "Marcar pagado".

## Mercado Pago

1. `supabase/functions/pagar` crea el cobro con el total de la base; `mercadopago-aviso` recibe el aviso, revisa la firma y consulta el pago a Mercado Pago antes de confirmar el pedido.
2. Secretos, solo en Supabase (Edge Functions > Secrets): `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET` y `SITIO_URL` (dirección de la tienda, separadas por coma si son varias).
3. Webhook en Mercado Pago: evento Pagos, con la dirección `https://xjloakrpoqnzhnyhqneu.supabase.co/functions/v1/mercadopago-aviso`.
4. Se enciende con `ajustes.mercado_pago = true`; mientras esté encendido no se ofrece la CLABE directa.
5. Pruebas: `deno test -A --no-check supabase/pruebas/pagos_test.ts`.

## Pendiente

- Configurar SMTP y la URL del sitio en Supabase Auth: sin SMTP solo llegan correos al equipo del proyecto.
- Snacks (faltan fotos), membresía VIP (en espera).
- Aviso de privacidad.
- Quitar el campo "Solo para esta prueba" de `src/ui/Pedido.jsx` antes de publicar.
