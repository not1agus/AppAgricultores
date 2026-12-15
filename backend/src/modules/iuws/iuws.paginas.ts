/** Páginas que ve el agricultor en su navegador al conectar con la Junta. */

/** Página sencilla para el navegador del agricultor (texto fijo o ya escapado: lo de fuera pasa por escaparHtml). */
export function pagina(titulo: string, texto: string): string {
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#2b2b2b"><h1 style="font-size:1.4rem">${titulo}</h1><p>${texto}</p></body></html>`;
}

function escaparHtml(t: string): string {
  return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Antes de ir a la Junta se dice qué cuenta de Campolivo recibirá el permiso. Así, si
 * alguien manda su enlace a otro agricultor, este ve que la cuenta no es suya y no sigue.
 */
export function paginaConfirmacion(email: string | null, peticion: string): string {
  const cuenta = email ? `la cuenta de Campolivo <strong>${escaparHtml(email)}</strong>` : 'una cuenta de Campolivo';
  const boton = `<a href="${escaparHtml(peticion)}?seguir=1" style="display:inline-block;margin-top:1rem;padding:.8rem 1.2rem;border-radius:999px;background:#4a5d23;color:#fff;text-decoration:none;font-weight:600">Es mi cuenta: seguir a la Junta</a>`;
  return pagina(
    'Identificarte en la Junta',
    `Vas a dar permiso a ${cuenta} para consultar tu explotación y enviar tu cuaderno a la Junta durante un día.</p><p><strong>Si esa cuenta no es tuya, no sigas</strong> y cierra esta página: alguien te habría mandado su enlace.</p><p>${boton}`,
  );
}
