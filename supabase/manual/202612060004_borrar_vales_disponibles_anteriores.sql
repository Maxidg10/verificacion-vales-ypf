with vales_eliminados as (
  delete from public.vales
  where lower(btrim(coalesce(estado::text, ''))) = 'disponible'
  returning 1
)
select count(*) as vales_disponibles_eliminados
from vales_eliminados;
