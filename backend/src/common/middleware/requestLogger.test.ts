import { rutaSinSecretos } from './requestLogger';

describe('rutaSinSecretos', () => {
  it('oculta el token de la vuelta de la Junta', () => {
    expect(rutaSinSecretos('/api/iuws/callback?peticion=123456789012&token=Bearer%20eyJabc.def.ghi')).toBe(
      '/api/iuws/callback?peticion=123456789012&token=[oculto]',
    );
    expect(rutaSinSecretos('/api/iuws/callback?token=eyJ.a.b&peticion=1')).toBe('/api/iuws/callback?token=[oculto]&peticion=1');
  });

  it('deja igual las rutas sin token', () => {
    expect(rutaSinSecretos('/api/actividades?fincaId=abc')).toBe('/api/actividades?fincaId=abc');
  });
});
