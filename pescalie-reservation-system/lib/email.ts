// Solo se usa desde acciones de servidor (app/actions).

// Emails con Resend (RESEND_API_KEY en Vercel). Si falla el envío, la reserva sigue valiendo.
// Todo lo que escribe el cliente se escapa: así nadie puede meter HTML o enlaces
// falsos en un correo enviado desde nuestro dominio.

const RESEND_API_URL = 'https://api.resend.com/emails'
const FROM_EMAIL = 'El Pirata <no-responder@pescalie.com>'
const ADMIN_EMAIL = 'cofradiacastilloelpirata@gmail.com'
const GOOGLE_REVIEW_LINK = 'https://share.google/8nZbNldDVabWGZsxk'
const WHATSAPP = 'https://wa.me/34649940831'

type Lang = 'es' | 'en' | 'de'

export function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Quita saltos de línea para que no se puedan inyectar cabeceras en el asunto. */
const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ').slice(0, 150)

async function sendEmail({ to, subject, html }: { to: string; subject: string; html: string }) {
  const apiKey = process.env.RESEND_API_KEY
  if (!apiKey) {
    console.error('[email] RESEND_API_KEY no configurada; no se envía.')
    return
  }
  try {
    const res = await fetch(RESEND_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from: FROM_EMAIL, to, subject: oneLine(subject), html }),
    })
    // Sin registrar direcciones ni cuerpos: los logs no deben guardar datos personales.
    if (!res.ok) console.error('[email] Resend respondió', res.status)
  } catch (err) {
    console.error('[email] Error al enviar:', err instanceof Error ? err.message : 'desconocido')
  }
}

const wrap = (inner: string) =>
  `<div style="font-family: sans-serif; color: #1d2236; line-height: 1.6; max-width: 560px;">${inner}</div>`

type ReservationEmailInfo = {
  clientEmail: string
  clientName: string
  formattedDate: string
  time: string
  partySize: number
  lang?: Lang
}

const CONFIRM: Record<Lang, (i: ReservationEmailInfo) => { subject: string; body: string }> = {
  es: (i) => ({
    subject: 'Tu mesa en El Pirata está reservada',
    body: `<h2>Reserva confirmada</h2>
      <p>Hola, ${escapeHtml(i.clientName)}:</p>
      <p>Tu mesa queda reservada:</p>
      <ul><li><strong>Fecha:</strong> ${escapeHtml(i.formattedDate)}</li><li><strong>Hora:</strong> ${escapeHtml(i.time)}</li><li><strong>Personas:</strong> ${escapeHtml(i.partySize)}</li></ul>
      <p>Restaurante Cofradía de Pescadores El Pirata, Av. de la Playa, s/n, Castillo del Romeral.</p>
      <p>¿Cambios o cancelación? Escríbenos por <a href="${WHATSAPP}">WhatsApp</a> o llama al 928 91 53 98.</p>
      <p>Si te gusta la visita, nos ayuda mucho una <a href="${GOOGLE_REVIEW_LINK}">reseña en Google</a>.</p>
      <p>Te esperamos,<br>El Pirata</p>`,
  }),
  en: (i) => ({
    subject: 'Your table at El Pirata is booked',
    body: `<h2>Booking confirmed</h2>
      <p>Hello ${escapeHtml(i.clientName)},</p>
      <p>Your table is booked:</p>
      <ul><li><strong>Date:</strong> ${escapeHtml(i.formattedDate)}</li><li><strong>Time:</strong> ${escapeHtml(i.time)}</li><li><strong>People:</strong> ${escapeHtml(i.partySize)}</li></ul>
      <p>El Pirata, Fishermen’s Guild Restaurant, Av. de la Playa, s/n, Castillo del Romeral, Gran Canaria.</p>
      <p>Changes or cancellation? Message us on <a href="${WHATSAPP}">WhatsApp</a> or call +34 928 91 53 98.</p>
      <p>If you enjoy your visit, a <a href="${GOOGLE_REVIEW_LINK}">Google review</a> helps us a lot.</p>
      <p>See you soon,<br>El Pirata</p>`,
  }),
  de: (i) => ({
    subject: 'Ihr Tisch im El Pirata ist reserviert',
    body: `<h2>Reservierung bestätigt</h2>
      <p>Hallo ${escapeHtml(i.clientName)},</p>
      <p>Ihr Tisch ist reserviert:</p>
      <ul><li><strong>Datum:</strong> ${escapeHtml(i.formattedDate)}</li><li><strong>Uhrzeit:</strong> ${escapeHtml(i.time)} Uhr</li><li><strong>Personen:</strong> ${escapeHtml(i.partySize)}</li></ul>
      <p>El Pirata, Restaurant der Fischerzunft, Av. de la Playa, s/n, Castillo del Romeral, Gran Canaria.</p>
      <p>Änderungen oder Stornierung? Schreiben Sie uns auf <a href="${WHATSAPP}">WhatsApp</a> oder rufen Sie +34 928 91 53 98 an.</p>
      <p>Wenn es Ihnen gefallen hat, hilft uns eine <a href="${GOOGLE_REVIEW_LINK}">Google-Bewertung</a> sehr.</p>
      <p>Bis bald,<br>El Pirata</p>`,
  }),
}

/** Email al cliente cuando confirma su reserva. */
export async function sendReservationConfirmationEmail(info: ReservationEmailInfo) {
  const { subject, body } = CONFIRM[info.lang ?? 'es'](info)
  await sendEmail({ to: info.clientEmail, subject, html: wrap(body) })
}

/** Email al cliente cuando el restaurante cancela su reserva. */
export async function sendReservationCancellationEmail(info: ReservationEmailInfo) {
  await sendEmail({
    to: info.clientEmail,
    subject: 'Tu reserva en El Pirata ha sido cancelada',
    html: wrap(`<h2>Reserva cancelada</h2>
      <p>Hola, ${escapeHtml(info.clientName)}:</p>
      <p>Tu reserva del <strong>${escapeHtml(info.formattedDate)}</strong> a las <strong>${escapeHtml(info.time)}</strong> (${escapeHtml(info.partySize)} personas) ha sido cancelada.</p>
      <p>Si no lo esperabas o quieres reservar otra vez, escríbenos por <a href="${WHATSAPP}">WhatsApp</a>.</p>`),
  })
}

/** Email interno cuando entra una reserva nueva. */
export async function sendNewReservationAdminAlert(info: {
  formattedDate: string
  time: string
  partySize: number
  clientName: string
  clientPhone: string
  notes?: string
  tags?: string[]
  lang?: string
}) {
  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `Nueva reserva: ${info.formattedDate} a las ${info.time} (${info.partySize} pers.)`,
    html: wrap(`<h2>Nueva reserva</h2>
      <ul>
        <li><strong>Fecha:</strong> ${escapeHtml(info.formattedDate)}</li>
        <li><strong>Hora:</strong> ${escapeHtml(info.time)}</li>
        <li><strong>Personas:</strong> ${escapeHtml(info.partySize)}</li>
        <li><strong>Nombre:</strong> ${escapeHtml(info.clientName)}</li>
        <li><strong>Teléfono:</strong> ${escapeHtml(info.clientPhone)}</li>
        ${info.lang && info.lang !== 'es' ? `<li><strong>Idioma:</strong> ${escapeHtml(info.lang)}</li>` : ''}
        ${info.tags?.length ? `<li><strong>Preferencias:</strong> ${escapeHtml(info.tags.join(', '))}</li>` : ''}
        ${info.notes ? `<li><strong>Notas:</strong> ${escapeHtml(info.notes)}</li>` : ''}
      </ul>`),
  })
}

/** Email al cliente cuando solicita la terraza superior (aún no confirmado). */
export async function sendTerraceRequestClientEmail(info: {
  clientEmail: string
  clientName: string
  formattedDate: string
  time: string
  guestCount: number
}) {
  await sendEmail({
    to: info.clientEmail,
    subject: 'Hemos recibido tu solicitud para la Terraza Superior',
    html: wrap(`<h2>Solicitud recibida</h2>
      <p>Hola, ${escapeHtml(info.clientName)}:</p>
      <p>Hemos recibido tu solicitud para un evento en la Terraza Superior:</p>
      <ul><li><strong>Fecha:</strong> ${escapeHtml(info.formattedDate)}</li><li><strong>Hora:</strong> ${escapeHtml(info.time)}</li><li><strong>Invitados:</strong> ${escapeHtml(info.guestCount)}</li></ul>
      <p>Esta zona necesita confirmación: te contactaremos en breve.</p>
      <p>Un saludo,<br>El Pirata</p>`),
  })
}

/** Email interno cuando llega una solicitud de terraza superior. */
export async function sendTerraceRequestAdminAlert(info: {
  formattedDate: string
  time: string
  guestCount: number
  clientName: string
  clientPhone: string
  clientEmail: string
  notes: string
}) {
  await sendEmail({
    to: ADMIN_EMAIL,
    subject: `Nueva solicitud Terraza Superior: ${info.formattedDate} a las ${info.time}`,
    html: wrap(`<h2>Solicitud de evento: Terraza Superior</h2>
      <p>Recuerda llamar al cliente para confirmar la disponibilidad.</p>
      <ul>
        <li><strong>Fecha:</strong> ${escapeHtml(info.formattedDate)}</li>
        <li><strong>Hora:</strong> ${escapeHtml(info.time)}</li>
        <li><strong>Invitados:</strong> ${escapeHtml(info.guestCount)}</li>
        <li><strong>Nombre:</strong> ${escapeHtml(info.clientName)}</li>
        <li><strong>Teléfono:</strong> ${escapeHtml(info.clientPhone)}</li>
        <li><strong>Email:</strong> ${escapeHtml(info.clientEmail)}</li>
        ${info.notes ? `<li><strong>Notas:</strong> ${escapeHtml(info.notes)}</li>` : ''}
      </ul>`),
  })
}
