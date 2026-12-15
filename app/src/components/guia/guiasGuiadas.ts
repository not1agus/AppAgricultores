/**
 * Guías guiadas: van por las pantallas reales señalando qué pulsar.
 *
 * - `pulsar`: el usuario pulsa el elemento señalado; la guía avanza sola cuando ese
 *   elemento desaparece (cambió de pantalla) y aparece el del paso siguiente.
 * - `mirar`: se explica algo de la pantalla; se avanza con «Siguiente».
 * - `donde`: lo que se dice si el elemento no está en pantalla (el usuario se ha ido).
 */
export interface PasoGuia {
  marca: string;
  tipo: 'pulsar' | 'mirar';
  texto: string;
  donde: string;
}

export interface GuiaGuiada {
  /** El mismo id que su guía de texto en Ayuda. */
  id: string;
  titulo: string;
  pasos: PasoGuia[];
}

const IR_A_LA_FINCA: PasoGuia[] = [
  { marca: 'mis-fincas', tipo: 'pulsar', texto: 'Pulsa «Mis fincas».', donde: 'Vuelve a la pantalla de inicio para seguir.' },
  { marca: 'finca', tipo: 'pulsar', texto: 'Toca tu finca.', donde: 'Vuelve a «Mis fincas» para seguir.' },
];

export const GUIAS_GUIADAS: GuiaGuiada[] = [
  {
    id: 'tratamiento',
    titulo: 'Apuntar un tratamiento',
    pasos: [
      ...IR_A_LA_FINCA,
      { marca: 'seccion-cuaderno', tipo: 'pulsar', texto: 'Entra en «Cuaderno de campo»: ahí van todas las labores.', donde: 'Vuelve a la ficha de tu finca para seguir.' },
      { marca: 'nueva-actividad', tipo: 'pulsar', texto: 'Pulsa «Nueva» para apuntar el tratamiento.', donde: 'Vuelve al cuaderno de campo para seguir.' },
      { marca: 'tipo-actividad', tipo: 'mirar', texto: 'Comprueba que está elegido «Tratamiento fitosanitario» y pon la fecha en que lo hiciste.', donde: 'Vuelve a la nueva actividad para seguir.' },
      { marca: 'actividad-parcelas', tipo: 'mirar', texto: 'Marca los recintos donde has tratado. Si no trataste el recinto entero, escribe la superficie tratada.', donde: 'Vuelve a la nueva actividad para seguir.' },
      { marca: 'actividad-productos', tipo: 'mirar', texto: 'Rellena qué tratas (la plaga o enfermedad), el producto con su dosis y quién lo aplicó.', donde: 'Vuelve a la nueva actividad para seguir.' },
      { marca: 'actividad-guardar', tipo: 'mirar', texto: 'Cuando lo tengas, pulsa «Crear». Si falta algo de lo que pide la Junta, la app te lo dirá.', donde: 'Vuelve a la nueva actividad para seguir.' },
    ],
  },
  {
    id: 'ticket',
    titulo: 'Pasar un ticket al cuaderno',
    pasos: [
      ...IR_A_LA_FINCA,
      { marca: 'seccion-tickets', tipo: 'pulsar', texto: 'Entra en «Tickets de almazara».', donde: 'Vuelve a la ficha de tu finca para seguir.' },
      { marca: 'escanear-ticket', tipo: 'pulsar', texto: 'Pulsa «Escanear» para hacer la foto del ticket.', donde: 'Vuelve a «Tickets de almazara» para seguir.' },
      { marca: 'ticket-tipo', tipo: 'pulsar', texto: 'Elige «Ingreso» si te pagan la aceituna, o «Gasto» si pagas tú (por ejemplo, la molienda).', donde: 'Vuelve a «Escanear ticket» para seguir.' },
      { marca: 'ticket-camara', tipo: 'mirar', texto: 'Pulsa «Cámara» y haz la foto del ticket, con buena luz y que se vea entero (o elígela de la «Galería»). Cuando la tengas, pulsa «Siguiente».', donde: 'Vuelve a «Escanear ticket» para seguir.' },
      { marca: 'ticket-subir', tipo: 'pulsar', texto: 'Pulsa «Subir y procesar». La app lee el ticket; tarda unos segundos.', donde: 'Vuelve a «Escanear ticket» para seguir.' },
      { marca: 'ticket-datos', tipo: 'mirar', texto: 'Revisa lo que ha leído la app (kg, fecha, nº de ticket) y corrige lo que esté mal: la lectura automática se equivoca a veces.', donde: 'Abre el ticket ya leído para seguir.' },
      { marca: 'ticket-cuaderno', tipo: 'mirar', texto: 'Con los datos bien, ve a «Cuaderno de la Junta» (encima de los datos del ticket): comprueba la parcela, elige si es una venta o aceite propio y pulsa «Apuntar en el cuaderno».', donde: 'Abre el ticket ya leído para seguir.' },
    ],
  },
  {
    id: 'conectar',
    titulo: 'Conectar tu finca con la Junta',
    pasos: [
      ...IR_A_LA_FINCA,
      { marca: 'junta-tarjeta', tipo: 'mirar', texto: 'Esta es la tarjeta «Cuaderno de la Junta»: aquí está todo lo de la Junta de esta finca.', donde: 'Vuelve a la ficha de tu finca para seguir.' },
      { marca: 'junta-conectar', tipo: 'pulsar', texto: 'Pulsa «Conectar con la Junta».', donde: 'Si tu finca ya está conectada, no hace falta: puedes salir de la guía.' },
      { marca: 'explotacion-datos', tipo: 'mirar', texto: 'Escribe un nombre, tu NIF y el código REA de tu explotación (empieza por ES; viene en los papeles de la PAC o de la cooperativa).', donde: 'Vuelve a «Conectar con la Junta» para seguir.' },
      { marca: 'explotacion-guardar', tipo: 'mirar', texto: 'Pulsa «Guardar». Después, en la tarjeta de la Junta, entra en «Tu explotación y sus recintos» y pulsa «Traer recintos».', donde: 'Vuelve a «Conectar con la Junta» para seguir.' },
    ],
  },
  {
    id: 'enviar',
    titulo: 'Enviar el cuaderno a la Junta',
    pasos: [
      ...IR_A_LA_FINCA,
      { marca: 'junta-tarjeta', tipo: 'mirar', texto: 'Esta es la tarjeta «Cuaderno de la Junta». Si tu finca aún no está conectada, usa antes la guía «Conectar tu finca con la Junta».', donde: 'Vuelve a la ficha de tu finca para seguir.' },
      { marca: 'junta-enviar', tipo: 'pulsar', texto: 'En «Cuaderno de la Junta», pulsa «Enviar a la Junta».', donde: 'Vuelve a la ficha de tu finca. Si no ves «Enviar a la Junta», primero conecta la finca con la Junta.' },
      { marca: 'envio-enviar', tipo: 'mirar', texto: 'Aquí ves lo que está listo. Pulsa «Enviar a la Junta». La Junta tarda unos minutos en contestar: vuelve después para ver qué ha aceptado.', donde: 'Vuelve a «Envíos a la Junta» para seguir.' },
    ],
  },
];
