import { validarDatosCue, validarDatosDgc } from './secciones';

describe('validarDatosCue', () => {
  it('valida los datos de un tratamiento con su esquema', () => {
    expect(validarDatosCue('tratamiento_fitosanitario', { eficacia: 1, justificaciones: [1] })).toEqual({
      ok: true,
      datos: { eficacia: 1, justificaciones: [1] },
    });
  });

  it('los errores salen en español y nombran el campo', () => {
    const r = validarDatosCue('tratamiento_fitosanitario', { observaciones: 'x'.repeat(151) });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.mensaje).toMatch(/Observaciones.*como máximo 150/);
  });

  it('un campo desconocido es un error con mensaje', () => {
    const r = validarDatosCue('tratamiento_fitosanitario', { plaga: 'mosca' });
    expect(r.ok).toBe(false);
  });

  it('una sección sin formulario todavía acepta solo un objeto vacío', () => {
    expect(validarDatosCue('riego', {}).ok).toBe(true);
    expect(validarDatosCue('riego', { algo: 1 }).ok).toBe(false);
  });

  it('un tipo que no va al cuaderno no lleva datos', () => {
    expect(validarDatosCue('otro', { eficacia: 1 }).ok).toBe(false);
  });

  it('valida los datos de cada DGC del tratamiento', () => {
    expect(validarDatosDgc('tratamiento_fitosanitario', { estadoFenologico: 5 }).ok).toBe(true);
    expect(validarDatosDgc('tratamiento_fitosanitario', { estado: 5 }).ok).toBe(false);
  });
});
