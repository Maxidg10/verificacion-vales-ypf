# Control de Vales — YPF San Cristóbal

Aplicación interna para administrar vales de combustible de la estación YPF San Cristóbal. Permite emitir vales, consultar sus datos, registrar cargas y revisar el historial según el perfil de acceso.

## Idea

Modernizar la aplicación con **Next.js** y una experiencia de uso clara en escritorio y celular: navegación compartida, acceso por perfil, formularios sencillos y mejor lectura de estados, resúmenes y listados.

## Estado de implementación

La nueva interfaz usa Next.js App Router y conserva los servicios existentes de Supabase. La página principal contiene el selector de perfil y los paneles autenticados; los elementos visuales reutilizables y el cliente de Supabase están separados en módulos.

La interfaz desplegada se sirve desde Next.js App Router. Los archivos HTML y JavaScript heredados se retiraron para evitar que Netlify los analice como entradas activas. El proyecto Supabase y sus datos no se reemplazaron.

### Perfiles

- **Bases y Soluciones:** resumen de vales, registro y listado con búsqueda por número, patente, conductor, playero o combustible.
- **Playeros:** acceso por código, cambio inicial obligatorio de contraseña, consulta de vales y confirmación de carga.
- **Administración YPF:** resumen, historial filtrable y detalle de cada vale.
- **Administración YPF:** directorio CRUD de operarios, restablecimiento con contraseña temporal y cambio obligatorio al primer ingreso.
- **Métricas de Administración:** litros de los vales utilizados, agrupados por tipo de combustible.
- Al registrar un vale o confirmar una carga como playero, se muestra un modal con la confirmación y los datos principales.

Las vistas autenticadas comparten una barra superior, navegación lateral (adaptada a navegación inferior en celular) y cierre de sesión. La sesión se conserva al recargar la página.

## Supabase

Se mantienen **Supabase Auth, la base de datos, las políticas RLS y las funciones RPC**. La aplicación sigue usando las funciones existentes, entre ellas:

- `correo_login_operario`
- `mi_operario`
- `consultar_vale`
- `cargar_vale`
- `bases_listar_vales`
- `historial_vales_completo`

Las operaciones de datos continúan ejecutándose con el cliente de Supabase y los permisos de la base de datos. No se debe agregar una clave `service_role` al frontend.

La opción **Tanque lleno** agrega la columna `tanque_lleno` a la tabla `vales` y permite dejar `litros_autorizados` sin valor cuando corresponda. Para habilitarla, aplicá el SQL de `supabase/migrations/202611270001_add_tanque_lleno_to_vales.sql` en el SQL Editor de Supabase. Mientras tanto se pueden emitir vales con litros; la aplicación los guarda sin la marca nueva y avisa que falta la migración. Las RPC `bases_listar_vales` e `historial_vales_completo` deben devolver la columna `tanque_lleno` para que el indicador también aparezca en el listado y el detalle.

La configuración local está en `.env.local`, archivo ignorado por Git. Usá `.env.example` como referencia para otros entornos:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
SUPABASE_SECRET_KEY=your-server-only-supabase-secret-key
```

`SUPABASE_SECRET_KEY` solo se usa en rutas de servidor para acciones de administración de usuarios. No uses el prefijo `NEXT_PUBLIC_` ni la compartas en el navegador o el chat.

El CRUD de operarios usa las tablas `auth.users` y `public.operarios`. El usuario de servidor debe tener acceso administrativo a Supabase.

Para completar el flujo de cambio obligatorio de clave, aplicá `supabase/migrations/202611280001_marcar_clave_operario_actualizada.sql` en el SQL Editor de Supabase. Configurá también `SUPABASE_SECRET_KEY` en el entorno local y en el servidor de despliegue; las acciones administrativas responderán con error hasta que la variable esté configurada. No pegues esa clave en el repositorio ni en el chat.

Al crear o restablecer un acceso, Administración YPF muestra una contraseña temporal de un solo uso para entregar al operario. El inicio de sesión requiere su número y una contraseña; no se usa una contraseña vacía porque permitiría acceder con solo conocer el número de operario. En el primer ingreso, el sistema exige definir y confirmar una nueva clave.

## Desarrollo local

Requisitos: Node.js 20.9 o superior y npm.

```bash
npm install
npm run dev
```

El servidor de desarrollo y la compilación usan Webpack (`next dev --webpack` y `next build --webpack`) para evitar que Turbopack reaccione a las actualizaciones frecuentes que OneDrive genera dentro de `node_modules`.

Abrí `http://localhost:3000`. Para compilar y ejecutar la versión de producción:

```bash
npm run build
npm run start
```

## Estructura

```text
app/
  globals.css       # sistema visual adaptable
  layout.tsx        # layout y metadatos
  page.tsx          # selector, autenticación y vistas por perfil
lib/
  supabase/
    client.ts       # cliente de Supabase para el navegador
```

## Próximos pasos

1. Recorrer los tres flujos con credenciales reales de cada perfil y comprobar la integración con Supabase.
2. Revisar la interfaz en los dispositivos y navegadores que usa el personal.
3. Confirmar el despliegue y configurar allí las dos variables públicas de Supabase.
4. Mantener la interfaz activa en Next.js App Router y desplegarla desde Netlify.
