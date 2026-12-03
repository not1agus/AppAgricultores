-- Fotos de tickets y actividades: buckets privados.
--
-- Antes eran públicos y tenían una política de lectura para el rol public, así
-- que cualquiera con la clave anónima podía listar y descargar las fotos de
-- todos. Ahora solo las lee el backend (service_role), que entrega a cada
-- miembro de la finca enlaces firmados que caducan.
--
-- La subida desde la app sigue igual: cada usuario solo puede escribir en su
-- carpeta (<auth.uid()>/...). Se limita además el tamaño y el tipo de fichero.

update storage.buckets
set public = false,
    file_size_limit = 10485760, -- 10 MB
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
where id in ('tickets', 'actividades');

drop policy if exists tickets_public_read on storage.objects;
drop policy if exists actividades_public_read on storage.objects;
