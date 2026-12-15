import type { IconName } from '@/components/IconCircle';

/** Correo de soporte (el mismo que figura en la política de privacidad). */
export const CORREO_SOPORTE = 'team.omeyalabs@gmail.com';

export interface Guia {
  id: string;
  icono: IconName;
  titulo: string;
  pasos: string[];
  /** Nota final opcional (un consejo o un aviso). */
  nota?: string;
  /** Botón opcional que abre un correo a soporte con este asunto. */
  correo?: { etiqueta: string; asunto: string };
}

/** Guías cortas de «cómo hacer…». Frases sencillas, sin jerga, en el orden en que se hacen. */
export const GUIAS: Guia[] = [
  {
    id: 'tratamiento',
    icono: 'spray',
    titulo: 'Apuntar un tratamiento fitosanitario',
    pasos: [
      'Entra en tu finca, pulsa «Cuaderno de campo» y después «Nueva».',
      'Elige «Tratamiento fitosanitario» y la fecha.',
      'En «Parcelas», marca los recintos donde has tratado. Si no trataste todo el recinto, pon la superficie tratada.',
      'Rellena qué tratas (la plaga o enfermedad), el producto y la dosis, y quién lo aplicó.',
      'Guarda. Si falta algo que pide la Junta, la app te lo dice antes de enviarlo.',
    ],
  },
  {
    id: 'ticket',
    icono: 'receipt',
    titulo: 'Pasar un ticket de almazara al cuaderno',
    pasos: [
      'En tu finca, entra en «Tickets de almazara» y haz la foto del ticket.',
      'Revisa lo que ha leído la app (los kg, la fecha, el nº de ticket) y corrígelo si hace falta: la lectura automática se equivoca a veces.',
      'Abajo, en «Cuaderno de la Junta», comprueba la parcela y elige si es una venta o aceite propio (maquila).',
      'Pulsa «Apuntar en el cuaderno». La venta del día se crea sola y los kg se suman a la cosecha de la parcela.',
    ],
    nota: 'Si después corriges el ticket, la venta y la cosecha se actualizan solas.',
  },
  {
    id: 'conectar',
    icono: 'link-variant',
    titulo: 'Conectar tu finca con la Junta',
    pasos: [
      'Abre tu finca y baja hasta «Cuaderno de la Junta».',
      'Pulsa «Conectar con la Junta» y escribe tu NIF y el código REA de tu explotación (empieza por ES, viene en los papeles de la PAC o de la cooperativa).',
      'Guarda y entra en «Tu explotación y sus recintos» → «Traer recintos». La app trae tus recintos de la Junta y los pone en tus parcelas.',
    ],
  },
  {
    id: 'enviar',
    icono: 'cloud-upload-outline',
    titulo: 'Enviar el cuaderno a la Junta',
    pasos: [
      'En tu finca, en «Cuaderno de la Junta», pulsa «Enviar a la Junta».',
      'Verás lo que está listo para enviar y lo que tiene datos por completar.',
      'Pulsa «Enviar». La Junta tarda un poco en responder: vuelve a mirarlo pasados unos minutos.',
      'Si la Junta rechaza algo, la app te dice qué y cómo corregirlo. Corrígelo y vuelve a enviar.',
    ],
    nota: 'La ley pide pasar las anotaciones al cuaderno al menos una vez al mes.',
  },
  {
    id: 'autorizar',
    icono: 'account-check-outline',
    titulo: 'Autorizar a Campolivo para que envíe por ti',
    pasos: [
      'Sin autorización, cada día que quieras enviar tienes que identificarte en la Junta con tu certificado o Cl@ve: pantalla de envíos → «Identificarme en la Junta». Sirve para un día.',
      'Con la autorización, Campolivo envía tu cuaderno por ti y no tienes que identificarte cada vez.',
      'La autorización es un documento que firma el titular de la explotación a favor de Campolivo. Escríbenos y te lo mandamos con las instrucciones.',
      'La Junta activa las autorizaciones los días 1 y 15 de cada mes. Hasta entonces, usa «Identificarme en la Junta».',
    ],
    correo: { etiqueta: 'Pedir la autorización', asunto: 'Campolivo: quiero autorizar a Campolivo en la Junta' },
  },
  {
    id: 'parcela',
    icono: 'map-marker-plus-outline',
    titulo: 'Añadir una parcela a mano',
    pasos: [
      'En tu finca, entra en «Parcelas» y pulsa «Nueva».',
      'Escribe su referencia SIGPAC (provincia, municipio, polígono, parcela y recinto): la app trae su dibujo y su superficie.',
      'Si tu finca está conectada con la Junta, es más fácil «Traer recintos», que lo hace solo.',
    ],
  },
  {
    id: 'equipo',
    icono: 'account-multiple-plus-outline',
    titulo: 'Dar acceso a un trabajador',
    pasos: [
      'En tu finca, pulsa «Miembros».',
      'Escribe el correo con el que se ha registrado en la app y elige «Trabajador».',
      'Podrá apuntar actividades y tickets, pero no cambiar la finca ni borrar lo de otros.',
    ],
  },
  {
    id: 'datos',
    icono: 'database-export-outline',
    titulo: 'Descargar tus datos o borrar tu cuenta',
    pasos: [
      'Entra en «Ajustes».',
      'Para guardar una copia: «Descargar mis datos».',
      'Para darte de baja: «Borrar mi cuenta». Te dice antes qué se borra y qué se queda.',
    ],
  },
];

/** Plan B: qué hacer si algo de lo que necesitas no está en la app. */
export const PLAN_B: Guia = {
  id: 'plan-b',
  icono: 'lifebuoy',
  titulo: 'Si algo no está en la app',
  pasos: [
    'Apúntalo igualmente en la app como actividad «Otro», con una nota que diga qué es: así no se te olvida y queda en tu copia.',
    'Descarga el cuaderno en PDF desde la «Ficha de inspección» de tu finca: te sirve como copia de lo que llevas apuntado.',
    'Para pasarlo al cuaderno oficial por otra vía, pregunta en tu Oficina Comarcal Agraria (OCA) o en tu cooperativa cómo hacerlo.',
    'Escríbenos contándonos qué te falta: lo añadimos a la app.',
  ],
};
