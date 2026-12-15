-- Del ticket de almazara al cuaderno de la Junta.
-- Cada ticket puede tener su venta (la entrega de ese día) y apunta a la cosecha de su
-- parcela en la campaña, que comparten todos los tickets de esa parcela.
-- Si se borra la actividad, el ticket se queda sin enlace y se puede volver a apuntar.

alter table public.tickets
  add column if not exists venta_actividad_id uuid null references public.actividades(id) on delete set null,
  add column if not exists cosecha_actividad_id uuid null references public.actividades(id) on delete set null;

create index if not exists tickets_cosecha_actividad_idx on public.tickets (cosecha_actividad_id) where cosecha_actividad_id is not null;
