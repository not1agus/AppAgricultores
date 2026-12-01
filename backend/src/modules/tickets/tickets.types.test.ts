import { createTicketSchema } from './tickets.types';

const BASE = {
  fincaId: '11111111-1111-4111-8111-111111111111',
};
const STORAGE = 'https://x.supabase.co/storage/v1/object/public/tickets/u1';

describe('createTicketSchema imageUrl', () => {
  it.each(['a.jpg', 'a.jpeg', 'a.png', 'a.webp', 'heic-notes.jpg'])(
    'accepts %s',
    (file) => {
      const r = createTicketSchema.safeParse({ ...BASE, imageUrl: `${STORAGE}/${file}` });
      expect(r.success).toBe(true);
    },
  );

  it.each(['a.heic', 'a.HEIC', 'a.heif', 'a.heic?token=abc'])('rejects %s', (file) => {
    const r = createTicketSchema.safeParse({ ...BASE, imageUrl: `${STORAGE}/${file}` });
    expect(r.success).toBe(false);
  });

  it('still rejects non-URLs without throwing', () => {
    expect(createTicketSchema.safeParse({ ...BASE, imageUrl: 'no-es-url.heic' }).success).toBe(
      false,
    );
  });
});
