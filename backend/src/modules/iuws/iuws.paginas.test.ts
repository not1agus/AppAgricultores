import { paginaConfirmacion } from './iuws.paginas';

describe('paginaConfirmacion (antes de ir a la Junta)', () => {
  it('dice qué cuenta de Campolivo pide el permiso y enlaza a seguir con la misma petición', () => {
    const html = paginaConfirmacion('ana@example.com', '123456789012');
    expect(html).toContain('ana@example.com');
    expect(html).toContain('href="123456789012?seguir=1"');
    expect(html).toMatch(/si esa cuenta no es tuya/i);
  });

  it('escapa el email para que no se pueda meter HTML en la página', () => {
    const html = paginaConfirmacion('<script>x</script>"@example.com', '123456789012');
    expect(html).not.toContain('<script>x</script>');
    expect(html).toContain('&lt;script&gt;x&lt;/script&gt;&quot;@example.com');
  });

  it('sin email conocido no muestra ninguno, pero sigue pidiendo confirmación', () => {
    const html = paginaConfirmacion(null, '123456789012');
    expect(html).toContain('href="123456789012?seguir=1"');
    expect(html).not.toContain('null');
  });
});
