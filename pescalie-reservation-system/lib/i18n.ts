// Textos públicos de la web de reservas en español, inglés y alemán.
// El panel de administración se queda en español.

export const LANGS = ['es', 'en', 'de'] as const
export type Lang = (typeof LANGS)[number]

export const RESTAURANT = {
  name: 'El Pirata',
  fullName: 'Restaurante Cofradía de Pescadores El Pirata',
  address: 'Av. de la Playa, s/n, 35107 Castillo del Romeral, Las Palmas',
  phoneDisplay: '928 91 53 98',
  phoneHref: 'tel:+34928915398',
  whatsapp: 'https://wa.me/34649940831',
  maps: 'https://www.google.com/maps/search/?api=1&query=Restaurante+Cofradia+de+Pescadores+El+Pirata+Castillo+del+Romeral',
  web: 'https://elpirata.pescalie.com',
}

export const homePath = (lang: Lang) => (lang === 'es' ? '/' : `/${lang}`)

export type Dict = {
  metaTitle: string
  metaDescription: string
  heroTitle: string
  heroLead: string
  hoursNote: string
  formTitle: string
  steps: { party: string; date: string; time: string; details: string }
  party: { people: (n: number) => string; bigGroup: string; bigGroupLink: string }
  date: { closed: string; pickOther: string; loading: string; noneOpen: string }
  time: {
    loading: string
    error: string
    available: string
    few: string
    full: string
    noneLeft: string
    lunch: string
    dinner: string
    breakfastNote: string
  }
  details: {
    name: string
    phone: string
    phoneHint: string
    email: string
    emailHint: string
    notes: string
    optional: string
    notesPlaceholder: string
    preferences: string
    tags: Record<'terrace' | 'highchair' | 'allergies' | 'celebration' | 'salt_fish', string>
    submit: string
    submitting: string
    summary: (people: string, date: string, time: string) => string
    change: string
    privacy: string
  }
  errors: Record<
    'name' | 'phone' | 'email' | 'party' | 'date' | 'slot' | 'past' | 'closed' | 'full' | 'too_many' | 'generic',
    string
  >
  done: {
    title: string
    text: (name: string, people: string, date: string, time: string) => string
    noEmail: string
    calendar: string
    directions: string
    change: string
    another: string
    calendarTitle: string
    ref: string
  }
  terrace: {
    teaser: string
    teaserText: (min: number) => string
    title: string
    intro: (min: number) => string
    close: string
    date: string
    time: string
    pickTime: string
    guests: string
    name: string
    phone: string
    email: string
    notes: string
    notesPlaceholder: string
    accept: (min: number) => string
    send: string
    sending: string
    sentTitle: string
    sentText: string
    sendError: string
  }
  footer: { phone: string; staff: string; poweredBy: string; back: string }
  languages: string
}

export const DICTS: Record<Lang, Dict> = {
  es: {
    metaTitle: 'Reservar mesa · El Pirata, Castillo del Romeral',
    metaDescription:
      'Reserva tu mesa en el Restaurante Cofradía de Pescadores El Pirata, en Castillo del Romeral. Elige personas, día y hora; confirmación al momento.',
    heroTitle: 'Reserva tu mesa',
    heroLead: 'Restaurante Cofradía de Pescadores El Pirata, frente al mar en Castillo del Romeral.',
    hoursNote: 'Reservas todos los días, de 12:00 a 22:00. Los desayunos (desde las 9:00) no se reservan: ven directamente.',
    formTitle: 'Tu reserva',
    steps: { party: '¿Cuántos sois?', date: '¿Qué día?', time: '¿A qué hora?', details: 'Tus datos' },
    party: {
      people: (n) => (n === 1 ? '1 persona' : `${n} personas`),
      bigGroup: '¿Sois más de 4? Para grupos, escríbenos y te preparamos la mesa.',
      bigGroupLink: 'Escribir por WhatsApp',
    },
    date: {
      closed: 'Cerrado',
      pickOther: 'Otra fecha',
      loading: 'Cargando días…',
      noneOpen: 'No hay días abiertos en estas fechas.',
    },
    time: {
      loading: 'Buscando mesas libres…',
      error: 'No pudimos comprobar las mesas. Inténtalo de nuevo o llámanos.',
      available: 'Disponible',
      few: 'Últimas mesas',
      full: 'Completo',
      noneLeft: 'Ese día no quedan mesas para tu grupo. Prueba otro día o llámanos.',
      lunch: 'Mediodía',
      dinner: 'Noche',
      breakfastNote: 'La mesa es tuya durante 2 horas y media.',
    },
    details: {
      name: 'Nombre',
      phone: 'Teléfono',
      phoneHint: 'Con prefijo si no es español, por ejemplo +49…',
      email: 'Email',
      emailHint: 'Te enviamos aquí la confirmación.',
      notes: 'Algo que debamos saber',
      optional: '(opcional)',
      notesPlaceholder: 'Alergias, una celebración, si venís con carrito…',
      preferences: 'Preferencias',
      tags: {
        terrace: 'Terraza si es posible',
        highchair: 'Trona',
        allergies: 'Alergias o intolerancias',
        celebration: 'Celebración',
        salt_fish: 'Pescado a la sal (por encargo)',
      },
      submit: 'Confirmar reserva',
      submitting: 'Confirmando…',
      summary: (people, date, time) => `${people}, ${date}, a las ${time}`,
      change: 'Cambiar',
      privacy: 'Usamos tus datos solo para gestionar esta reserva.',
    },
    errors: {
      name: 'Escribe tu nombre.',
      phone: 'Escribe un teléfono válido.',
      email: 'Escribe un email válido.',
      party: 'Por internet se reservan mesas de 1 a 4 personas.',
      date: 'Elige un día válido.',
      slot: 'Elige una hora válida.',
      past: 'Esa hora ya ha pasado.',
      closed: 'Ese día el restaurante está cerrado.',
      full: 'Esa hora acaba de llenarse. Elige otra, por favor.',
      too_many: 'Ya tienes reservas a tu nombre para esas fechas. Para más, escríbenos por WhatsApp.',
      generic: 'No se pudo completar la reserva. Inténtalo de nuevo o llámanos.',
    },
    done: {
      title: 'Reserva confirmada',
      text: (name, people, date, time) => `Gracias, ${name}. Te esperamos el ${date} a las ${time}, mesa para ${people}.`,
      noEmail: 'Te hemos enviado la confirmación por email. Puedes añadir la reserva a tu calendario.',
      calendar: 'Añadir al calendario',
      directions: 'Cómo llegar',
      change: '¿Cambios o cancelación? Escríbenos por WhatsApp',
      another: 'Hacer otra reserva',
      calendarTitle: 'Mesa en El Pirata',
      ref: 'Código de reserva',
    },
    terrace: {
      teaser: '¿Un evento o una celebración? Terraza Superior',
      teaserText: (min) => `Zona privada para cumpleaños y celebraciones, con consumición mínima de ${min} €. Lo confirmamos nosotros.`,
      title: 'Terraza Superior para eventos',
      intro: (min) => `Consumición mínima de ${min} €. Esta solicitud no se confirma al momento: te contactamos para cerrar los detalles.`,
      close: 'Cerrar',
      date: 'Fecha',
      time: 'Hora',
      pickTime: 'Elige una hora',
      guests: 'Número de invitados',
      name: 'Nombre completo',
      phone: 'Teléfono',
      email: 'Email',
      notes: 'Notas (opcional)',
      notesPlaceholder: 'Tipo de evento, decoración, menú…',
      accept: (min) => `He leído y acepto la consumición mínima de ${min} € para la Terraza Superior.`,
      send: 'Enviar solicitud',
      sending: 'Enviando…',
      sentTitle: 'Solicitud enviada',
      sentText: 'Hemos recibido tu solicitud para la Terraza Superior. Te contactamos en breve para confirmar la disponibilidad.',
      sendError: 'No se pudo enviar la solicitud. Inténtalo de nuevo o escríbenos por WhatsApp.',
    },
    footer: { phone: 'Teléfono', staff: 'Acceso del equipo', poweredBy: 'Reservas con Pescalie', back: 'Volver a la web del restaurante' },
    languages: 'Idioma',
  },

  en: {
    metaTitle: 'Book a table · El Pirata, Castillo del Romeral',
    metaDescription:
      'Book a table at El Pirata, the Fishermen’s Guild Restaurant in Castillo del Romeral, Gran Canaria. Choose party size, day and time; instant confirmation.',
    heroTitle: 'Book a table',
    heroLead: 'El Pirata, the Fishermen’s Guild Restaurant, by the sea in Castillo del Romeral.',
    hoursNote: 'Bookings every day, 12:00 to 22:00. Breakfast (from 9:00) is walk-in only.',
    formTitle: 'Your booking',
    steps: { party: 'How many of you?', date: 'Which day?', time: 'What time?', details: 'Your details' },
    party: {
      people: (n) => (n === 1 ? '1 person' : `${n} people`),
      bigGroup: 'More than 4? For groups, message us and we will set up your table.',
      bigGroupLink: 'Message us on WhatsApp',
    },
    date: { closed: 'Closed', pickOther: 'Another date', loading: 'Loading days…', noneOpen: 'No open days in this range.' },
    time: {
      loading: 'Looking for free tables…',
      error: 'We could not check the tables. Please try again or call us.',
      available: 'Available',
      few: 'Last tables',
      full: 'Full',
      noneLeft: 'No tables left for your group that day. Try another day or call us.',
      lunch: 'Lunch',
      dinner: 'Evening',
      breakfastNote: 'The table is yours for two and a half hours.',
    },
    details: {
      name: 'Name',
      phone: 'Phone',
      phoneHint: 'With country code, for example +44…',
      email: 'Email',
      emailHint: 'We send your confirmation here.',
      notes: 'Anything we should know',
      optional: '(optional)',
      notesPlaceholder: 'Allergies, a celebration, a pushchair…',
      preferences: 'Preferences',
      tags: {
        terrace: 'Terrace if possible',
        highchair: 'High chair',
        allergies: 'Allergies or intolerances',
        celebration: 'Celebration',
        salt_fish: 'Fish baked in salt (to order)',
      },
      submit: 'Confirm booking',
      submitting: 'Confirming…',
      summary: (people, date, time) => `${people}, ${date}, at ${time}`,
      change: 'Change',
      privacy: 'We only use your details to manage this booking.',
    },
    errors: {
      name: 'Please enter your name.',
      phone: 'Please enter a valid phone number.',
      email: 'Please enter a valid email.',
      party: 'Online bookings are for 1 to 4 people.',
      date: 'Please choose a valid day.',
      slot: 'Please choose a valid time.',
      past: 'That time has already passed.',
      closed: 'The restaurant is closed that day.',
      full: 'That time has just filled up. Please choose another.',
      too_many: 'You already have bookings for those dates. For more, message us on WhatsApp.',
      generic: 'The booking could not be completed. Please try again or call us.',
    },
    done: {
      title: 'Booking confirmed',
      text: (name, people, date, time) => `Thank you, ${name}. See you on ${date} at ${time}, table for ${people}.`,
      noEmail: 'We have emailed you the confirmation. You can also add the booking to your calendar.',
      calendar: 'Add to calendar',
      directions: 'Directions',
      change: 'Changes or cancellation? Message us on WhatsApp',
      another: 'Make another booking',
      calendarTitle: 'Table at El Pirata',
      ref: 'Booking code',
    },
    terrace: {
      teaser: 'An event or a celebration? Upper Terrace',
      teaserText: (min) => `A private area for birthdays and celebrations, with a minimum spend of €${min}. We confirm it personally.`,
      title: 'Upper Terrace for events',
      intro: (min) => `Minimum spend €${min}. This request is not confirmed instantly: we will contact you to arrange the details.`,
      close: 'Close',
      date: 'Date',
      time: 'Time',
      pickTime: 'Choose a time',
      guests: 'Number of guests',
      name: 'Full name',
      phone: 'Phone',
      email: 'Email',
      notes: 'Notes (optional)',
      notesPlaceholder: 'Type of event, decoration, menu…',
      accept: (min) => `I have read and accept the €${min} minimum spend for the Upper Terrace.`,
      send: 'Send request',
      sending: 'Sending…',
      sentTitle: 'Request sent',
      sentText: 'We have received your request for the Upper Terrace. We will contact you shortly to confirm availability.',
      sendError: 'The request could not be sent. Please try again or message us on WhatsApp.',
    },
    footer: { phone: 'Phone', staff: 'Staff access', poweredBy: 'Bookings by Pescalie', back: 'Back to the restaurant website' },
    languages: 'Language',
  },

  de: {
    metaTitle: 'Tisch reservieren · El Pirata, Castillo del Romeral',
    metaDescription:
      'Reservieren Sie einen Tisch im El Pirata, dem Restaurant der Fischerzunft in Castillo del Romeral, Gran Canaria. Personen, Tag und Uhrzeit wählen; sofortige Bestätigung.',
    heroTitle: 'Tisch reservieren',
    heroLead: 'El Pirata, das Restaurant der Fischerzunft, direkt am Meer in Castillo del Romeral.',
    hoursNote: 'Reservierungen täglich, 12:00 bis 22:00 Uhr. Frühstück (ab 9:00 Uhr) ohne Reservierung.',
    formTitle: 'Ihre Reservierung',
    steps: { party: 'Wie viele Personen?', date: 'Welcher Tag?', time: 'Welche Uhrzeit?', details: 'Ihre Daten' },
    party: {
      people: (n) => (n === 1 ? '1 Person' : `${n} Personen`),
      bigGroup: 'Mehr als 4 Personen? Für Gruppen schreiben Sie uns, wir bereiten Ihren Tisch vor.',
      bigGroupLink: 'Auf WhatsApp schreiben',
    },
    date: { closed: 'Geschlossen', pickOther: 'Anderes Datum', loading: 'Tage werden geladen…', noneOpen: 'In diesem Zeitraum keine geöffneten Tage.' },
    time: {
      loading: 'Freie Tische werden gesucht…',
      error: 'Wir konnten die Tische nicht prüfen. Bitte erneut versuchen oder anrufen.',
      available: 'Frei',
      few: 'Letzte Tische',
      full: 'Ausgebucht',
      noneLeft: 'An diesem Tag gibt es keinen Tisch mehr für Ihre Gruppe. Anderer Tag oder rufen Sie uns an.',
      lunch: 'Mittags',
      dinner: 'Abends',
      breakfastNote: 'Der Tisch gehört zweieinhalb Stunden lang Ihnen.',
    },
    details: {
      name: 'Name',
      phone: 'Telefon',
      phoneHint: 'Mit Ländervorwahl, zum Beispiel +49…',
      email: 'E-Mail',
      emailHint: 'Hierhin schicken wir Ihre Bestätigung.',
      notes: 'Was wir wissen sollten',
      optional: '(optional)',
      notesPlaceholder: 'Allergien, ein Anlass, ein Kinderwagen…',
      preferences: 'Wünsche',
      tags: {
        terrace: 'Terrasse, wenn möglich',
        highchair: 'Kinderstuhl',
        allergies: 'Allergien oder Unverträglichkeiten',
        celebration: 'Feier',
        salt_fish: 'Fisch in Salzkruste (auf Bestellung)',
      },
      submit: 'Reservierung bestätigen',
      submitting: 'Wird bestätigt…',
      summary: (people, date, time) => `${people}, ${date}, um ${time} Uhr`,
      change: 'Ändern',
      privacy: 'Wir verwenden Ihre Daten nur für diese Reservierung.',
    },
    errors: {
      name: 'Bitte geben Sie Ihren Namen ein.',
      phone: 'Bitte geben Sie eine gültige Telefonnummer ein.',
      email: 'Bitte geben Sie eine gültige E-Mail-Adresse ein.',
      party: 'Online-Reservierungen sind für 1 bis 4 Personen möglich.',
      date: 'Bitte wählen Sie einen gültigen Tag.',
      slot: 'Bitte wählen Sie eine gültige Uhrzeit.',
      past: 'Diese Uhrzeit ist bereits vorbei.',
      closed: 'An diesem Tag ist das Restaurant geschlossen.',
      full: 'Diese Uhrzeit ist gerade ausgebucht. Bitte wählen Sie eine andere.',
      too_many: 'Sie haben für diese Tage schon Reservierungen. Für weitere schreiben Sie uns auf WhatsApp.',
      generic: 'Die Reservierung konnte nicht abgeschlossen werden. Bitte erneut versuchen oder anrufen.',
    },
    done: {
      title: 'Reservierung bestätigt',
      text: (name, people, date, time) => `Danke, ${name}. Wir erwarten Sie am ${date} um ${time} Uhr, Tisch für ${people}.`,
      noEmail: 'Wir haben Ihnen die Bestätigung per E-Mail geschickt. Sie können die Reservierung auch Ihrem Kalender hinzufügen.',
      calendar: 'Zum Kalender hinzufügen',
      directions: 'Anfahrt',
      change: 'Änderungen oder Stornierung? Schreiben Sie uns auf WhatsApp',
      another: 'Weitere Reservierung',
      calendarTitle: 'Tisch im El Pirata',
      ref: 'Reservierungscode',
    },
    terrace: {
      teaser: 'Ein Event oder eine Feier? Obere Terrasse',
      teaserText: (min) => `Privater Bereich für Geburtstage und Feiern, Mindestverzehr ${min} €. Wir bestätigen persönlich.`,
      title: 'Obere Terrasse für Events',
      intro: (min) => `Mindestverzehr ${min} €. Diese Anfrage wird nicht sofort bestätigt: Wir melden uns, um die Details abzustimmen.`,
      close: 'Schließen',
      date: 'Datum',
      time: 'Uhrzeit',
      pickTime: 'Uhrzeit wählen',
      guests: 'Anzahl der Gäste',
      name: 'Vollständiger Name',
      phone: 'Telefon',
      email: 'E-Mail',
      notes: 'Notizen (optional)',
      notesPlaceholder: 'Art der Feier, Dekoration, Menü…',
      accept: (min) => `Ich habe den Mindestverzehr von ${min} € für die Obere Terrasse gelesen und akzeptiere ihn.`,
      send: 'Anfrage senden',
      sending: 'Wird gesendet…',
      sentTitle: 'Anfrage gesendet',
      sentText: 'Wir haben Ihre Anfrage für die Obere Terrasse erhalten und melden uns in Kürze, um die Verfügbarkeit zu bestätigen.',
      sendError: 'Die Anfrage konnte nicht gesendet werden. Bitte erneut versuchen oder auf WhatsApp schreiben.',
    },
    footer: { phone: 'Telefon', staff: 'Zugang für das Team', poweredBy: 'Reservierungen mit Pescalie', back: 'Zur Website des Restaurants' },
    languages: 'Sprache',
  },
}
