import { DatosResponsable } from './legal.types';

const PENDIENTE = '<em>Pendiente de completar</em>';

function escapar(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

function dato(valor: string | undefined): string {
  return valor ? escapar(valor) : PENDIENTE;
}

/** NIF y dirección solo se muestran si están puestos: para la privacidad bastan nombre y correo de contacto. */
function opcional(etiqueta: string, valor: string | undefined): string {
  return valor ? `<br>${etiqueta}: ${escapar(valor)}` : '';
}

function correo(email: string | undefined): string {
  return email ? `<a href="mailto:${escapar(email)}">${escapar(email)}</a>` : PENDIENTE;
}

function pagina(titulo: string, cuerpo: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo} · Campolivo</title></head><body style="font-family:system-ui,sans-serif;max-width:44rem;margin:2rem auto;padding:0 1rem;line-height:1.55;color:#2b2b2b"><h1 style="font-size:1.6rem">${titulo}</h1>${cuerpo}</body></html>`;
}

export const legalService = {
  paginaPrivacidad(d: DatosResponsable): string {
    return pagina(
      'Política de privacidad',
      `<p>Última actualización: 15 de diciembre de 2026.</p>

<h2>Quién trata tus datos</h2>
<p>Responsable: ${dato(d.responsable)}${opcional('NIF', d.nif)}${opcional('Dirección', d.direccion)}<br>Contacto: ${correo(d.email)}</p>

<h2>Qué datos guardamos</h2>
<ul>
<li><strong>Tu cuenta:</strong> correo electrónico y contraseña (guardada cifrada; nadie puede leerla).</li>
<li><strong>Tus fincas:</strong> fincas, parcelas y recintos SIGPAC con su dibujo, campañas, actividades del cuaderno de campo (tratamientos, abonados, labores…), gastos, ingresos y las fotos que añadas.</li>
<li><strong>Tickets de almazara:</strong> las fotos que hagas y los datos que se leen de ellas.</li>
<li><strong>Datos de tu explotación del Registro (REA):</strong> NIF del titular, código de explotación, recintos y, si los indicas, tu número ROPO y los de tu maquinaria.</li>
<li><strong>Personas de tu equipo:</strong> el correo de las personas a las que das acceso a una finca.</li>
</ul>
<p>No usamos tus datos para publicidad ni los vendemos.</p>

<h2>Para qué los usamos</h2>
<ul>
<li>Llevar tu cuaderno de campo y la rentabilidad de tus fincas (base legal: el servicio que nos pides).</li>
<li>Enviar tus anotaciones al Cuaderno Digital de la Junta de Andalucía cuando tú lo pides, como exige la normativa del cuaderno de explotación (base legal: tu petición y la obligación legal que tienes como titular).</li>
<li>Avisarte del tiempo y de plazos de tus parcelas.</li>
</ul>

<h2>Con quién se comparten</h2>
<ul>
<li><strong>Supabase</strong> (base de datos, cuentas y fotos) y <strong>Railway</strong> (servidor de la app), con servidores en Europa.</li>
<li><strong>Junta de Andalucía y FEGA (Ministerio de Agricultura):</strong> solo las anotaciones que tú envías al Cuaderno Digital y la lectura de tu explotación en el Registro.</li>
<li><strong>Google (Gemini):</strong> si usas el asistente o la revisión con inteligencia artificial, se le envían datos agronómicos (cultivos, productos, fechas), nunca tu nombre ni tu NIF.</li>
<li><strong>Open-Meteo y AEMET:</strong> la ubicación aproximada de tus parcelas para darte el tiempo.</li>
</ul>
<p>Estos proveedores solo tratan los datos para darnos su servicio.</p>

<h2>Cuánto tiempo</h2>
<p>Mientras tengas la cuenta. Si la borras, se borran tus datos en ese momento (ver más abajo). Lo que ya enviaste a la Junta queda en el Cuaderno Digital oficial, que no depende de Campolivo.</p>

<h2>Tus derechos</h2>
<p>Puedes pedir ver, corregir, llevarte o borrar tus datos, y oponerte a su uso. Desde la app puedes descargar todos tus datos (Ajustes → Descargar mis datos) y borrar tu cuenta (Ajustes → Borrar mi cuenta). Para lo demás, escríbenos a ${correo(d.email)}. Si no estás conforme con la respuesta, puedes reclamar ante la Agencia Española de Protección de Datos (<a href="https://www.aepd.es">www.aepd.es</a>).</p>

<h2>Borrar tu cuenta</h2>
<p>Cómo hacerlo y qué se borra: <a href="/borrar-cuenta">borrar tu cuenta de Campolivo</a>.</p>`,
    );
  },

  paginaBorrarCuenta(d: DatosResponsable): string {
    return pagina(
      'Borrar tu cuenta de Campolivo',
      `<h2>Desde la app</h2>
<ol>
<li>Abre Campolivo e inicia sesión.</li>
<li>Entra en <strong>Ajustes</strong>.</li>
<li>Pulsa <strong>Borrar mi cuenta</strong>, revisa lo que se va a borrar y escribe BORRAR para confirmar.</li>
</ol>
<p>Si ya no puedes entrar en la app, escríbenos desde el correo de tu cuenta a ${correo(d.email)} y la borramos nosotros.</p>

<h2>Qué se borra</h2>
<ul>
<li>Tu cuenta y tu acceso.</li>
<li>Las fincas de las que eres dueño, con todo lo que tienen: parcelas, campañas, actividades, gastos, tickets y fotos. Las personas a las que diste acceso dejan de verlas.</li>
<li>Tus explotaciones y tu conexión con la Junta.</li>
</ul>

<h2>Qué se queda</h2>
<ul>
<li>Lo que apuntaste en fincas de otras personas se queda en su cuaderno, que están obligadas a conservar, y aparece como hecho por «usuario eliminado».</li>
<li>Lo que ya enviaste al Cuaderno Digital de la Junta sigue allí: es el registro oficial y no depende de Campolivo.</li>
</ul>
<p>El borrado es inmediato y no se puede deshacer. Antes, si quieres, descarga tus datos en Ajustes → Descargar mis datos.</p>`,
    );
  },
};
