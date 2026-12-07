with vales_eliminados as (
  delete from public.vales
  where lower(btrim(coalesce(estado::text, ''))) = 'utilizado'
     or fecha_carga is not null
     or nullif(btrim(playero), '') is not null
  returning 1
)
select count(*) as vales_cargados_eliminados
from vales_eliminados;
