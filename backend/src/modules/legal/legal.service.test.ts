import { legalService } from './legal.service';

const DATOS = { responsable: 'Finca Ejemplo SL', nif: 'B00000000', email: 'privacidad@ejemplo.es', direccion: 'Calle Mayor 1, Córdoba' };

describe('paginaPrivacidad', () => {
  it('muestra quién es el responsable y cómo contactar', () => {
    const html = legalService.paginaPrivacidad(DATOS);
    expect(html).toContain('Finca Ejemplo SL');
    expect(html).toContain('B00000000');
    expect(html).toContain('mailto:privacidad@ejemplo.es');
    expect(html).toContain('Calle Mayor 1, Córdoba');
  });

  it('explica los datos, los proveedores y cómo borrar la cuenta', () => {
    const html = legalService.paginaPrivacidad(DATOS);
    for (const texto of ['Supabase', 'Railway', 'Google', 'Junta de Andalucía', 'Agencia Española de Protección de Datos', '/borrar-cuenta']) {
      expect(html).toContain(texto);
    }
  });

  it('sin NIF ni dirección no muestra esas líneas: basta con el nombre y un correo de contacto', () => {
    const html = legalService.paginaPrivacidad({ ...DATOS, nif: undefined, direccion: undefined });
    expect(html).toContain('Finca Ejemplo SL');
    expect(html).toContain('mailto:privacidad@ejemplo.es');
    expect(html).not.toContain('NIF:');
    expect(html).not.toContain('Dirección:');
    expect(html).not.toContain('Pendiente de completar');
  });

  it('sin nombre ni correo avisa de que faltan en vez de inventarlos', () => {
    const html = legalService.paginaPrivacidad({ responsable: undefined, nif: undefined, email: undefined, direccion: undefined });
    expect(html).toContain('Pendiente de completar');
    expect(html).not.toContain('mailto:');
  });

  it('escapa lo que venga en los datos', () => {
    const html = legalService.paginaPrivacidad({ ...DATOS, responsable: '<script>x</script>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});

describe('paginaBorrarCuenta', () => {
  it('explica cómo borrar la cuenta desde la app y qué se borra y qué se queda', () => {
    const html = legalService.paginaBorrarCuenta(DATOS);
    expect(html).toContain('Ajustes');
    expect(html).toContain('Borrar mi cuenta');
    expect(html).toContain('usuario eliminado');
    expect(html).toContain('mailto:privacidad@ejemplo.es');
  });
});
