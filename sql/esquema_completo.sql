-- =====================================================================
--  PATRIMONIO MIÑÁN SÁNCHEZ · ESQUEMA COMPLETO DE BASE DE DATOS (v5.11)
--  ---------------------------------------------------------------------
--  Un único script para Supabase → SQL Editor → New query → Run.
--
--  • En una base de datos nueva: lo crea todo.
--  • En tu base de datos actual: solo añade lo que falte.
--  • Se puede ejecutar todas las veces que quieras: NUNCA borra ni
--    modifica tus datos (solo "create … if not exists", "add column
--    if not exists" y datos de ejemplo únicamente si las tablas están vacías).
--
--  SEGURIDAD: solo pueden leer y escribir los usuarios de la lista
--  "usuarios_permitidos" (bloque 0), aunque alguien se cree una cuenta.
--  El acceso anónimo queda bloqueado.
--  ⚠ Ejecútalo DESPUÉS de crear vuestros usuarios en Supabase → Authentication.
--
--  Al terminar muestra una tabla de comprobación con ✅ / ❌.
-- =====================================================================


-- #####################################################################
--  BLOQUE 0 · Lista de usuarios con acceso (v5.11.0)
-- #####################################################################
-- Solo los emails de esta lista pueden leer o modificar datos, aunque alguien consiga crearse
-- una cuenta en el proyecto. La primera vez se rellena sola con los usuarios que ya existen
-- (tú y tu pareja). Después se gestiona desde la app: ⚙️ Ajustes → Usuarios con acceso.
create table if not exists public.usuarios_permitidos (
  email       text primary key,
  created_at  timestamptz default now()
);
create or replace function public.es_permitido() returns boolean
  language plpgsql stable security definer set search_path = public as $$
begin
  return exists (select 1 from public.usuarios_permitidos u
                 where u.email = lower(coalesce(auth.jwt() ->> 'email', '')));
end $$;
revoke all on function public.es_permitido() from public, anon;
grant execute on function public.es_permitido() to authenticated;
do $$
begin
  if not exists (select 1 from public.usuarios_permitidos) and to_regclass('auth.users') is not null then
    insert into public.usuarios_permitidos (email)
      select distinct lower(email) from auth.users where email is not null on conflict do nothing;
  end if;
end $$;
alter table public.usuarios_permitidos enable row level security;
drop policy if exists acceso_personal on public.usuarios_permitidos;
create policy acceso_personal on public.usuarios_permitidos for all to authenticated
  using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.usuarios_permitidos from anon;
grant select, insert, delete on public.usuarios_permitidos to authenticated;


-- #####################################################################
--  BLOQUE 1 · Tablas base, seguridad y datos iniciales
-- #####################################################################
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. CUENTAS (corriente, ahorro, efectivo, inversión)
-- ---------------------------------------------------------------------
create table if not exists public.cuentas (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null,
  entidad              text,
  tipo                 text not null check (tipo in ('corriente','ahorro','efectivo','inversion')),
  saldo_inicial        numeric(14,2) not null default 0,     -- saldo real a cierre de "fecha_saldo_inicial"
  fecha_saldo_inicial  date not null default current_date,
  valor_mercado        numeric(14,2),                        -- solo inversión: valor de mercado actualizado a mano
  fecha_valor_mercado  date,
  color                text default '#1e3a5f',
  orden                int  default 0,
  activa               boolean default true,
  notas                text,
  created_at           timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 2. CATEGORÍAS (dinámicas, con subcategorías y presupuesto mensual)
-- ---------------------------------------------------------------------
create table if not exists public.categorias (
  id                   uuid primary key default gen_random_uuid(),
  nombre               text not null,
  tipo                 text not null check (tipo in ('gasto','ingreso')),
  parent_id            uuid references public.categorias(id) on delete cascade,
  presupuesto_mensual  numeric(12,2) default 0,
  color                text,
  orden                int default 0,
  created_at           timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 3. INMUEBLES
-- ---------------------------------------------------------------------
create table if not exists public.inmuebles (
  id                    uuid primary key default gen_random_uuid(),
  nombre                text not null,
  descripcion           text,
  direccion             text,
  fecha_compra          date,
  precio_compra         numeric(14,2) default 0,
  gastos_adquisicion    numeric(14,2) default 0,   -- ITP/IVA, notaría, registro, gestoría, reformas
  valor_mercado         numeric(14,2) default 0,
  fecha_valoracion      date,
  renta_mensual         numeric(12,2) default 0,   -- renta estimada si se alquilase
  meses_vacio           numeric(4,1)  default 0,   -- meses/año sin inquilino estimados
  gastos_ibi            numeric(12,2) default 0,   -- €/año
  gastos_comunidad      numeric(12,2) default 0,   -- €/año
  gastos_seguro         numeric(12,2) default 0,   -- €/año
  gastos_mantenimiento  numeric(12,2) default 0,   -- €/año
  notas                 text,
  created_at            timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 4. DEUDAS (hipoteca y otros préstamos)
-- ---------------------------------------------------------------------
create table if not exists public.deudas (
  id                       uuid primary key default gen_random_uuid(),
  nombre                   text not null,
  tipo                     text default 'hipoteca' check (tipo in ('hipoteca','prestamo_personal','prestamo_vehiculo','otro')),
  entidad                  text,
  capital_inicial          numeric(14,2) default 0,
  fecha_inicio             date,
  plazo_meses              int,
  tipo_interes             text default 'fijo' check (tipo_interes in ('fijo','variable','mixto')),
  interes                  numeric(6,3) default 0,       -- TIN anual vigente en %
  cuota_mensual            numeric(12,2),
  capital_pendiente        numeric(14,2),
  fecha_capital_pendiente  date,
  inmueble_id              uuid references public.inmuebles(id) on delete set null,
  activa                   boolean default true,
  notas                    text,
  created_at               timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 5. VEHÍCULOS
-- ---------------------------------------------------------------------
create table if not exists public.vehiculos (
  id                   uuid primary key default gen_random_uuid(),
  tipo                 text default 'coche' check (tipo in ('coche','moto','autocaravana','otro')),
  nombre               text not null,
  marca_modelo         text,
  matricula            text,
  anio                 int,
  fecha_compra         date,
  valor_compra         numeric(14,2) default 0,
  valor_actual         numeric(14,2) default 0,
  fecha_valoracion     date,
  km                   int,
  gasto_seguro         numeric(12,2) default 0,   -- €/año
  gasto_impuesto       numeric(12,2) default 0,   -- €/año (IVTM)
  gasto_mantenimiento  numeric(12,2) default 0,   -- €/año
  notas                text,
  created_at           timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 6. MOVIMIENTOS
--    importe con signo: negativo = sale de la cuenta, positivo = entra.
--    Una transferencia interna se guarda como 2 filas (una por cuenta)
--    unidas por transfer_id. Nunca computan como gasto.
-- ---------------------------------------------------------------------
create table if not exists public.movimientos (
  id                     uuid primary key default gen_random_uuid(),
  cuenta_id              uuid not null references public.cuentas(id) on delete cascade,
  fecha                  date not null,
  mes_imputacion         date not null,              -- 1er día del mes al que se imputa (regla de nómina)
  concepto               text,
  notas                  text,                       -- concepto original del banco al importar
  importe                numeric(14,2) not null,
  tipo                   text not null check (tipo in ('gasto','ingreso','transferencia')),
  subtipo_transferencia  text check (subtipo_transferencia in ('liquidez','ahorro','inversion')),
  categoria_id           uuid references public.categorias(id) on delete set null,
  transfer_id            uuid,
  cuenta_contraria_id    uuid references public.cuentas(id) on delete set null,
  origen                 text default 'manual' check (origen in ('manual','import')),
  hash_import            text,
  created_at             timestamptz default now()
);

create unique index if not exists movimientos_hash_import_uq on public.movimientos(hash_import) where hash_import is not null;
create index if not exists movimientos_mes_idx      on public.movimientos(mes_imputacion);
create index if not exists movimientos_cuenta_idx   on public.movimientos(cuenta_id, fecha);
create index if not exists movimientos_transfer_idx on public.movimientos(transfer_id);
create index if not exists categorias_parent_idx    on public.categorias(parent_id);

-- ---------------------------------------------------------------------
-- 7. SNAPSHOTS TRIMESTRALES (auditoría patrimonial)
-- ---------------------------------------------------------------------
create table if not exists public.snapshots (
  id               uuid primary key default gen_random_uuid(),
  anio             int not null,
  trimestre        int not null check (trimestre between 1 and 4),
  fecha            date not null default current_date,
  liquidez         numeric(14,2) default 0,
  inversiones      numeric(14,2) default 0,
  inmuebles        numeric(14,2) default 0,
  vehiculos        numeric(14,2) default 0,
  deudas           numeric(14,2) default 0,
  patrimonio_neto  numeric(14,2) default 0,
  detalle          jsonb default '{}'::jsonb,
  notas            text,
  created_at       timestamptz default now(),
  unique (anio, trimestre)
);

-- ---------------------------------------------------------------------
-- 8. AJUSTES (compartidos entre móvil y ordenador)
-- ---------------------------------------------------------------------
create table if not exists public.ajustes (
  clave       text primary key,
  valor       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 9. SEGURIDAD: RLS activado con política abierta (uso personal sin login)
--    ⚠ Cualquiera que tenga tu URL + clave anon puede leer/escribir.
--      No publiques la clave en un repositorio público.
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['cuentas','categorias','movimientos','inmuebles','vehiculos','deudas','snapshots','ajustes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acceso_personal on public.%I', t);
    execute format('create policy acceso_personal on public.%I for all to authenticated using (public.es_permitido()) with check (public.es_permitido())', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 10. DATOS INICIALES (solo si las tablas están vacías)
-- ---------------------------------------------------------------------
do $$
declare v_inm uuid;
begin
  if not exists (select 1 from public.cuentas) then
    insert into public.cuentas (nombre, entidad, tipo, orden, color) values
      ('Cuenta Principal',    'Unicaja',        'corriente', 1, '#1d4ed8'),
      ('Fondo de Emergencia', 'MyInvestor',     'ahorro',    2, '#0891b2'),
      ('Efectivo',            null,             'efectivo',  3, '#65a30d'),
      ('Inversión Niños',     'Trade Republic', 'inversion', 4, '#7c3aed'),
      ('Inversión Familia',   'MyInvestor',     'inversion', 5, '#c026d3');
  end if;

  if not exists (select 1 from public.categorias) then
    insert into public.categorias (nombre, tipo, orden, color) values
      ('Vivienda',                'gasto',   1,  '#1e3a8a'),
      ('Alimentación',            'gasto',   2,  '#16a34a'),
      ('Transporte y vehículos',  'gasto',   3,  '#0891b2'),
      ('Hijos',                   'gasto',   4,  '#db2777'),
      ('Salud',                   'gasto',   5,  '#dc2626'),
      ('Ocio y viajes',           'gasto',   6,  '#ca8a04'),
      ('Compras',                 'gasto',   7,  '#7c3aed'),
      ('Suscripciones',           'gasto',   8,  '#ea580c'),
      ('Impuestos y comisiones',  'gasto',   9,  '#475569'),
      ('Otros gastos',            'gasto',   10, '#94a3b8'),
      ('Nómina',                  'ingreso', 1,  '#15803d'),
      ('Otros ingresos',          'ingreso', 2,  '#0d9488');

    insert into public.categorias (nombre, tipo, parent_id, orden)
    select s.hijo, p.tipo, p.id, s.ord
    from (values
      ('Vivienda','Hipoteca',1), ('Vivienda','Comunidad',2), ('Vivienda','Luz',3), ('Vivienda','Agua',4),
      ('Vivienda','Gas',5), ('Vivienda','Internet y móvil',6), ('Vivienda','Seguro hogar',7),
      ('Vivienda','IBI y tasas',8), ('Vivienda','Mantenimiento hogar',9),
      ('Alimentación','Supermercado',1), ('Alimentación','Restaurantes y bares',2),
      ('Transporte y vehículos','Combustible',1), ('Transporte y vehículos','Mantenimiento vehículos',2),
      ('Transporte y vehículos','Seguros vehículos',3), ('Transporte y vehículos','Impuestos vehículos',4),
      ('Transporte y vehículos','Peajes y parking',5), ('Transporte y vehículos','Autocaravana',6),
      ('Hijos','Colegio y material',1), ('Hijos','Extraescolares',2), ('Hijos','Ropa y calzado',3),
      ('Salud','Farmacia',1), ('Salud','Médicos y seguros',2),
      ('Ocio y viajes','Viajes',1), ('Ocio y viajes','Ocio',2), ('Ocio y viajes','Deporte',3),
      ('Compras','Ropa adultos',1), ('Compras','Hogar y electrónica',2), ('Compras','Regalos',3),
      ('Impuestos y comisiones','Hacienda',1), ('Impuestos y comisiones','Comisiones bancarias',2),
      ('Otros ingresos','Devolución Hacienda',1), ('Otros ingresos','Intereses y dividendos',2),
      ('Otros ingresos','Ventas',3), ('Otros ingresos','Ayudas y prestaciones',4)
    ) as s(padre, hijo, ord)
    join public.categorias p on p.nombre = s.padre and p.parent_id is null;
  end if;

  if not exists (select 1 from public.inmuebles) then
    insert into public.inmuebles (nombre, descripcion)
    values ('Vivienda habitual', 'Piso + plaza de parking + trastero')
    returning id into v_inm;

    if not exists (select 1 from public.deudas) then
      insert into public.deudas (nombre, tipo, inmueble_id, tipo_interes)
      values ('Hipoteca vivienda', 'hipoteca', v_inm, 'fijo');
    end if;
  end if;

  if not exists (select 1 from public.vehiculos) then
    insert into public.vehiculos (tipo, nombre) values
      ('coche', 'Coche'), ('moto', 'Moto'), ('autocaravana', 'Autocaravana');
  end if;

  insert into public.ajustes (clave, valor)
  values ('regla_nomina', '{"dias": 5, "umbral": 300}'::jsonb)
  on conflict (clave) do nothing;
end $$;

-- #####################################################################
--  BLOQUE 2 · Histórico de valoraciones de inversión
-- #####################################################################
-- Histórico de valoraciones de las cuentas de inversión
create table if not exists public.valoraciones (
  id             uuid primary key default gen_random_uuid(),
  cuenta_id      uuid not null references public.cuentas(id) on delete cascade,
  fecha          date not null default current_date,
  valor          numeric(14,2) not null,          -- valor de mercado de la cuenta ese día
  aportado_neto  numeric(14,2),                   -- capital aportado neto a esa fecha
  notas          text,
  created_at     timestamptz default now()
);
create index if not exists valoraciones_cuenta_idx on public.valoraciones(cuenta_id, fecha);

-- Mismo acceso que el resto de tablas (uso personal sin login)
alter table public.valoraciones enable row level security;
drop policy if exists acceso_personal on public.valoraciones;
create policy acceso_personal on public.valoraciones for all to authenticated using (public.es_permitido()) with check (public.es_permitido());
grant select, insert, update, delete on public.valoraciones to authenticated;

-- Punto de partida: guarda como primera valoración el valor actual que ya tengas introducido
insert into public.valoraciones (cuenta_id, fecha, valor, aportado_neto)
select c.id, coalesce(c.fecha_valor_mercado, current_date), c.valor_mercado, null
from public.cuentas c
where c.tipo = 'inversion' and c.valor_mercado is not null
  and not exists (select 1 from public.valoraciones v where v.cuenta_id = c.id);

-- Ajustes por defecto de las alertas del Dashboard
insert into public.ajustes (clave, valor)
values ('alertas', '{"extra_umbral": 300, "fondo_meses": 6}'::jsonb)
on conflict (clave) do nothing;

-- #####################################################################
--  BLOQUE 3 · Seguros, amortizaciones, aportaciones periódicas, posiciones y m²
-- #####################################################################
-- ---------------------------------------------------------------------
-- 1. Movimientos: permitir el origen 'auto' (aportaciones periódicas)
--    Solo se amplía la regla de valores permitidos; los datos no cambian.
-- ---------------------------------------------------------------------
alter table public.movimientos drop constraint if exists movimientos_origen_check;
alter table public.movimientos add constraint movimientos_origen_check check (origen in ('manual','import','auto'));

-- ---------------------------------------------------------------------
-- 2. Inmuebles: superficie y precio por m²
-- ---------------------------------------------------------------------
alter table public.inmuebles add column if not exists referencia_catastral text;
alter table public.inmuebles add column if not exists metros_construidos  numeric(8,2);
alter table public.inmuebles add column if not exists metros_utiles       numeric(8,2);
alter table public.inmuebles add column if not exists precio_m2_venta     numeric(10,2);   -- €/m² zona
alter table public.inmuebles add column if not exists precio_m2_alquiler  numeric(8,2);    -- €/m²/mes zona
alter table public.inmuebles add column if not exists fecha_precio_m2     date;
alter table public.inmuebles add column if not exists ajuste_pct          numeric(6,2) default 0;  -- +/- % por estado, planta, reforma…
alter table public.inmuebles add column if not exists valor_anejos        numeric(14,2) default 0; -- parking + trastero
alter table public.inmuebles add column if not exists renta_anejos        numeric(10,2) default 0; -- €/mes parking + trastero
alter table public.inmuebles add column if not exists valor_automatico    boolean default true;
alter table public.inmuebles add column if not exists url_precios         text;

create table if not exists public.precios_m2 (
  id            uuid primary key default gen_random_uuid(),
  inmueble_id   uuid not null references public.inmuebles(id) on delete cascade,
  fecha         date not null default current_date,
  m2_venta      numeric(10,2),
  m2_alquiler   numeric(8,2),
  valor_venta   numeric(14,2),
  renta_mensual numeric(12,2),
  created_at    timestamptz default now()
);
create index if not exists precios_m2_inm_idx on public.precios_m2(inmueble_id, fecha);

-- ---------------------------------------------------------------------
-- 3. Deudas: comisión por amortización anticipada y amortizaciones
-- ---------------------------------------------------------------------
alter table public.deudas add column if not exists comision_amortizacion numeric(5,2) default 0;  -- % sobre lo amortizado

create table if not exists public.amortizaciones (
  id                  uuid primary key default gen_random_uuid(),
  deuda_id            uuid not null references public.deudas(id) on delete cascade,
  fecha               date not null,
  importe             numeric(14,2) not null,
  modo                text not null default 'plazo' check (modo in ('plazo','cuota')),
  comision            numeric(12,2) default 0,
  pendiente_antes     numeric(14,2),
  cuota_antes         numeric(12,2),
  cuota_despues       numeric(12,2),
  meses_ahorrados     int,
  ahorro_intereses    numeric(14,2),     -- ahorro total previsto calculado al registrarla
  notas               text,
  created_at          timestamptz default now()
);
create index if not exists amortizaciones_deuda_idx on public.amortizaciones(deuda_id, fecha);

create table if not exists public.amortizaciones_plan (
  id          uuid primary key default gen_random_uuid(),
  deuda_id    uuid not null references public.deudas(id) on delete cascade,
  importe     numeric(14,2) not null,
  cada_meses  int not null default 12,
  desde       date not null,
  hasta       date,
  modo        text not null default 'plazo' check (modo in ('plazo','cuota')),
  activo      boolean default true,
  notas       text,
  created_at  timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 4. Inversiones: aportaciones periódicas y posiciones (ISIN / producto)
-- ---------------------------------------------------------------------
create table if not exists public.aportaciones_periodicas (
  id               uuid primary key default gen_random_uuid(),
  cuenta_id        uuid not null references public.cuentas(id) on delete cascade,   -- cuenta de inversión destino
  cuenta_origen_id uuid references public.cuentas(id) on delete set null,           -- de dónde sale el dinero
  importe          numeric(12,2) not null,
  dia_mes          int not null default 1 check (dia_mes between 1 and 28),
  desde            date not null default current_date,
  hasta            date,
  activo           boolean default true,
  omitidos         text[] default '{}',      -- meses (AAAA-MM) que no deben generarse (borrados a mano)
  notas            text,
  created_at       timestamptz default now()
);

create table if not exists public.posiciones (
  id           uuid primary key default gen_random_uuid(),
  cuenta_id    uuid not null references public.cuentas(id) on delete cascade,
  nombre       text not null,
  isin         text,
  tipo_activo  text default 'fondo',      -- fondo, etf, accion, bono, plan_pensiones, monetario, cripto, liquidez, otro
  clase        text default 'renta_variable',  -- renta_variable, renta_fija, monetario, liquidez, inmobiliario, materias_primas, cripto, otro
  region       text,                      -- Global, EEUU, Europa, Emergentes, España…
  porcentaje   numeric(6,2),              -- % de la cuenta (opción A)
  valor        numeric(14,2),             -- valor en € (opción B)
  orden        int default 0,
  notas        text,
  created_at   timestamptz default now()
);
create index if not exists posiciones_cuenta_idx on public.posiciones(cuenta_id);

-- ---------------------------------------------------------------------
-- 5. Seguros
-- ---------------------------------------------------------------------
create table if not exists public.seguros (
  id                  uuid primary key default gen_random_uuid(),
  tipo                text not null default 'otro',   -- vehiculo, hogar, salud, vida, mascota, decesos, responsabilidad_civil, viaje, accidentes, otro
  nombre              text not null,
  aseguradora         text,
  poliza              text,
  tomador             text,
  asegurado           text,                           -- persona o bien asegurado
  vehiculo_id         uuid references public.vehiculos(id) on delete set null,
  inmueble_id         uuid references public.inmuebles(id) on delete set null,
  prima_anual         numeric(12,2) default 0,
  forma_pago          text default 'anual' check (forma_pago in ('anual','semestral','trimestral','mensual')),
  fecha_inicio        date,
  fecha_vencimiento   date,
  renovacion_auto     boolean default true,
  capital_asegurado   numeric(14,2),
  franquicia          numeric(12,2),
  coberturas          text,
  telefono_asistencia text,
  cuenta_id           uuid references public.cuentas(id) on delete set null,
  activo              boolean default true,
  notas               text,
  created_at          timestamptz default now()
);

-- ---------------------------------------------------------------------
-- 6. Acceso (mismo criterio que el resto: uso personal sin login)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['precios_m2','amortizaciones','amortizaciones_plan','aportaciones_periodicas','posiciones','seguros'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acceso_personal on public.%I', t);
    execute format('create policy acceso_personal on public.%I for all to authenticated using (public.es_permitido()) with check (public.es_permitido())', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- Recarga la caché del API para que vea las columnas nuevas al momento
notify pgrst, 'reload schema';

-- #####################################################################
--  BLOQUE 4 · Reglas de categorización
-- #####################################################################
-- Reglas "si el concepto contiene X → categoría Y" que la app aprende de ti
create table if not exists public.reglas_categoria (
  id                   uuid primary key default gen_random_uuid(),
  patron               text not null,                 -- palabra clave en minúsculas, sin acentos (ej: 'glovo')
  tipo_mov             text not null default 'gasto' check (tipo_mov in ('gasto','ingreso','transferencia')),
  categoria_id         uuid references public.categorias(id) on delete cascade,
  cuenta_contraria_id  uuid references public.cuentas(id) on delete cascade,
  subtipo              text check (subtipo in ('liquidez','ahorro','inversion')),
  origen               text not null default 'usuario' check (origen in ('usuario','aprendida')),
  activa               boolean default true,
  usos                 int default 0,
  ultima_vez           date,
  created_at           timestamptz default now()
);
create unique index if not exists reglas_patron_uq on public.reglas_categoria (lower(patron));

alter table public.reglas_categoria enable row level security;
drop policy if exists acceso_personal on public.reglas_categoria;
create policy acceso_personal on public.reglas_categoria for all to authenticated using (public.es_permitido()) with check (public.es_permitido());
grant select, insert, update, delete on public.reglas_categoria to authenticated;

-- Subcategoría útil para las reglas predefinidas (Glovo, Just Eat, Uber Eats…)
insert into public.categorias (nombre, tipo, parent_id, orden)
select 'Comida a domicilio', 'gasto', p.id, 3
from public.categorias p
where p.nombre = 'Alimentación' and p.parent_id is null
  and not exists (select 1 from public.categorias c where c.parent_id = p.id and c.nombre = 'Comida a domicilio');

notify pgrst, 'reload schema';

-- #####################################################################
--  BLOQUE 6 · Fase 2: hipoteca intereses/capital y patrimonio mensual
-- #####################################################################
-- Categoría en la que se registra la cuota de cada préstamo (para separar intereses y capital)
alter table public.deudas add column if not exists categoria_cuota_id uuid references public.categorias(id) on delete set null;
-- Naturaleza especial de una categoría: 'amortizacion' = todo es capital de deuda (ahorro, no gasto)
alter table public.categorias add column if not exists naturaleza text;

-- Foto automática del patrimonio de cada mes (la app la actualiza al abrirse)
create table if not exists public.patrimonio_mensual (
  id               uuid primary key default gen_random_uuid(),
  anio_mes         text not null unique,          -- 'AAAA-MM'
  fecha            date not null default current_date,
  liquidez         numeric(14,2) default 0,
  inversiones      numeric(14,2) default 0,
  inmuebles        numeric(14,2) default 0,
  vehiculos        numeric(14,2) default 0,
  deudas           numeric(14,2) default 0,
  patrimonio_neto  numeric(14,2) default 0,
  detalle          jsonb default '{}'::jsonb,
  updated_at       timestamptz default now()
);
alter table public.patrimonio_mensual enable row level security;
drop policy if exists acceso_personal on public.patrimonio_mensual;
create policy acceso_personal on public.patrimonio_mensual for all to authenticated using (public.es_permitido()) with check (public.es_permitido());
grant select, insert, update, delete on public.patrimonio_mensual to authenticated;

-- Subcategoría para amortizaciones anticipadas (cuenta como ahorro, no como gasto)
insert into public.categorias (nombre, tipo, parent_id, orden, naturaleza)
select 'Amortización anticipada', 'gasto', p.id, 99, 'amortizacion'
from public.categorias p
where p.nombre = 'Vivienda' and p.parent_id is null
  and not exists (select 1 from public.categorias c where c.parent_id = p.id and c.nombre = 'Amortización anticipada');


-- #####################################################################
--  BLOQUE 7 · Fase 3: previsión de tesorería y metas de ahorro
-- #####################################################################
-- Partidas previstas que añades a mano (pagas extra, IBI, matrícula del colegio…)
create table if not exists public.partidas_previstas (
  id               uuid primary key default gen_random_uuid(),
  concepto         text not null,
  tipo             text not null default 'gasto' check (tipo in ('gasto','ingreso')),
  importe          numeric(12,2) not null,           -- siempre positivo
  frecuencia_meses int not null default 12,          -- 0 = una sola vez, 1 = mensual, 3 = trimestral, 6, 12…
  fecha_inicio     date not null,                     -- primera vez (marca también el día del mes)
  fecha_fin        date,
  categoria_id     uuid references public.categorias(id) on delete set null,
  activa           boolean default true,
  notas            text,
  created_at       timestamptz default now()
);
-- Metas de ahorro (huchas virtuales o vinculadas a una cuenta)
create table if not exists public.metas (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  icono             text default '🎯',
  importe_objetivo  numeric(14,2) not null,
  fecha_objetivo    date,
  modo              text not null default 'manual' check (modo in ('manual','cuenta')),
  cuenta_id         uuid references public.cuentas(id) on delete set null,
  ahorrado          numeric(14,2) default 0,          -- modo manual: total apartado
  aportaciones      jsonb default '[]'::jsonb,         -- [{fecha, importe, nota}]
  prioridad         int default 2,
  completada        boolean default false,
  notas             text,
  created_at        timestamptz default now()
);
do $$
declare t text;
begin
  foreach t in array array['partidas_previstas','metas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acceso_personal on public.%I', t);
    execute format('create policy acceso_personal on public.%I for all to authenticated using (public.es_permitido()) with check (public.es_permitido())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;


-- #####################################################################
--  BLOQUE 8 · Gastos compartidos y reembolsos (Bizum)
-- #####################################################################
-- En un gasto compartido: cuánto te tienen que devolver y entre cuántas personas
alter table public.movimientos add column if not exists a_cobrar numeric(12,2);
alter table public.movimientos add column if not exists personas int;
-- En un reembolso (Bizum recibido): de qué gasto es la devolución
alter table public.movimientos add column if not exists reembolso_de uuid references public.movimientos(id) on delete set null;
create index if not exists movimientos_reembolso_idx on public.movimientos(reembolso_de);


-- #####################################################################
--  BLOQUE 9 · Momento exacto en que fijas un saldo (v5.5.2)
-- #####################################################################
-- Si concilias una cuenta hoy y después apuntas un gasto con fecha de hoy,
-- la app necesita saber que el gasto es posterior al saldo para restarlo.
alter table public.cuentas add column if not exists saldo_actualizado timestamptz;
alter table public.cuentas add column if not exists valor_actualizado timestamptz;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 10 · Presupuestos anuales (anualidades) y gastos fijos (v5.8.0)
-- #####################################################################
-- presupuesto_anual: si tiene valor, el presupuesto es anual (p. ej. seguro de 600 €/año) y
--   presupuesto_mensual guarda su equivalente mensual (50 €). Se provisiona en la cuenta de anualidades.
-- gasto_fijo: true = gasto fijo (hipoteca, alquiler…), false = variable, vacío = lo decide la app.
alter table public.categorias add column if not exists presupuesto_anual numeric(12,2);
alter table public.categorias add column if not exists gasto_fijo boolean;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 11 · Base de cálculo de intereses de los préstamos (v5.10.2)
-- #####################################################################
-- '30/360' = TIN/12 cada mes · 'act/360' y 'act/365' = días reales entre cuotas. La app la ajusta sola
-- al comparar su estimación con el capital pendiente que copias del banco.
alter table public.deudas add column if not exists base_interes text;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 12 · Precios diarios por ISIN (v5.13.0)
-- #####################################################################
-- La tarea automática de GitHub (.github/workflows/precios.yml) guarda aquí el precio de cierre
-- de cada ISIN de tus productos. Con las participaciones de cada producto, la app calcula sola
-- el valor de la cuenta de inversión cada día.
create table if not exists public.precios (
  id          uuid primary key default gen_random_uuid(),
  isin        text not null,
  fecha       date not null,
  precio      numeric(18,6) not null,
  moneda      text,
  fuente      text,
  ticker      text,
  created_at  timestamptz default now(),
  unique (isin, fecha)
);
create index if not exists precios_isin_fecha_idx on public.precios(isin, fecha);
alter table public.precios enable row level security;
drop policy if exists acceso_personal on public.precios;
create policy acceso_personal on public.precios for all to authenticated
  using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.precios from anon;
grant select, insert, update, delete on public.precios to authenticated;
alter table public.posiciones add column if not exists participaciones numeric(18,6);
alter table public.posiciones add column if not exists fecha_participaciones date;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 13 · Historial de cambios (v5.16.0)
-- #####################################################################
-- Cada alta, cambio o borrado queda anotado con quién lo hizo y qué cambió (solo los campos modificados).
-- Lo rellena la propia base de datos (no se puede saltar desde la app). Se guarda 2 años.
create table if not exists public.historial (
  id           bigserial primary key,
  fecha        timestamptz not null default now(),
  usuario      text,
  tabla        text not null,
  registro_id  text,
  accion       text not null,          -- alta, cambio, borrado
  antes        jsonb,
  despues      jsonb
);
create index if not exists historial_fecha_idx on public.historial(fecha desc);
create index if not exists historial_registro_idx on public.historial(tabla, registro_id);

create or replace function public.registrar_historial() returns trigger
  language plpgsql security definer set search_path = public as $$
declare
  u text; o jsonb; n jsonb; a jsonb; d jsonb; rid text;
  ignorar text[] := array['updated_at','created_at'];
begin
  begin u := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'; exception when others then u := null; end;
  u := coalesce(u, 'sistema');
  o := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  -- Ajustes internos que cambian solos (estado de la descarga de precios, mapa de tickers): no se anotan
  if tg_table_name = 'ajustes' and coalesce(n ->> 'clave', o ->> 'clave') in ('precios_estado', 'tickers_isin', 'indice_vivienda', 'revision') then return coalesce(new, old); end if;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(key, value) into a from jsonb_each(o) where not (key = any(ignorar)) and (n -> key) is distinct from value;
    select jsonb_object_agg(key, value) into d from jsonb_each(n) where not (key = any(ignorar)) and (o -> key) is distinct from value;
    if d is null then return new; end if;
    -- La valoración automática diaria de las inversiones no se anota (sería ruido)
    if tg_table_name = 'cuentas' and (select bool_and(k in ('valor_mercado','fecha_valor_mercado','valor_actualizado')) from jsonb_object_keys(d) k) then return new; end if;
  elsif tg_op = 'INSERT' then d := n - ignorar;
  else a := o - ignorar;
  end if;
  rid := coalesce(n ->> 'id', o ->> 'id', n ->> 'clave', o ->> 'clave', n ->> 'email', o ->> 'email');
  insert into public.historial (usuario, tabla, registro_id, accion, antes, despues)
    values (u, tg_table_name, rid, case tg_op when 'INSERT' then 'alta' when 'UPDATE' then 'cambio' else 'borrado' end, a, d);
  if random() < 0.01 then delete from public.historial where fecha < now() - interval '2 years'; end if;
  return coalesce(new, old);
end $$;
revoke all on function public.registrar_historial() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['cuentas','categorias','movimientos','inmuebles','vehiculos','deudas','snapshots','ajustes',
                           'amortizaciones','amortizaciones_plan','aportaciones_periodicas','posiciones','seguros',
                           'reglas_categoria','partidas_previstas','metas','usuarios_permitidos','precios_m2','mantenimientos','pertenencias'] loop
    if to_regclass('public.' || t) is not null then
      execute format('drop trigger if exists trg_historial on public.%I', t);
      execute format('create trigger trg_historial after insert or update or delete on public.%I for each row execute function public.registrar_historial()', t);
    end if;
  end loop;
end $$;

alter table public.historial enable row level security;
drop policy if exists solo_lectura on public.historial;
create policy solo_lectura on public.historial for select to authenticated using (public.es_permitido());
revoke all on public.historial from anon, authenticated;
grant select on public.historial to authenticated;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 14 · Vehículos: libro de mantenimiento · Inmuebles: valor automático con el INE (v5.19.0)
-- #####################################################################
-- Cada visita al taller de cada vehículo (y cuándo toca la siguiente).
create table if not exists public.mantenimientos (
  id             uuid primary key default gen_random_uuid(),
  vehiculo_id    uuid not null references public.vehiculos(id) on delete cascade,
  fecha          date not null,
  tipo           text default 'revision',
  descripcion    text,
  km             int,
  coste          numeric(12,2),
  taller         text,
  proxima_fecha  date,
  proximo_km     int,
  notas          text,
  created_at     timestamptz default now()
);
create index if not exists mantenimientos_vehiculo_idx on public.mantenimientos(vehiculo_id, fecha desc);
alter table public.mantenimientos enable row level security;
drop policy if exists acceso_personal on public.mantenimientos;
create policy acceso_personal on public.mantenimientos for all to authenticated
  using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.mantenimientos from anon;
grant select, insert, update, delete on public.mantenimientos to authenticated;
drop trigger if exists trg_historial on public.mantenimientos;
create trigger trg_historial after insert or update or delete on public.mantenimientos for each row execute function public.registrar_historial();

-- Inmuebles: comunidad autónoma, características y el €/m² de referencia que metes tú.
-- Cada trimestre la app aplica la variación del Índice de Precios de Vivienda del INE (lo descarga la tarea de GitHub).
alter table public.inmuebles add column if not exists ccaa            text;
alter table public.inmuebles add column if not exists caracteristicas jsonb;
alter table public.inmuebles add column if not exists precio_m2_base  numeric(10,2);
alter table public.inmuebles add column if not exists fecha_m2_base   date;
alter table public.inmuebles add column if not exists trimestre_ipv   text;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 15 · Pertenencias (inventario de cada vivienda) y contenido del seguro de hogar (v5.22.0)
-- #####################################################################
-- No suman al patrimonio neto: sirven para el seguro de hogar, las garantías y el "patrimonio con pertenencias".
create table if not exists public.pertenencias (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  categoria         text default 'otros',
  inmueble_id       uuid references public.inmuebles(id) on delete set null,
  cantidad          int default 1,
  marca_modelo      text,
  fecha_compra      date,
  precio_compra     numeric(12,2) default 0,
  valor_reposicion  numeric(12,2),
  valor_venta       numeric(12,2),
  garantia_hasta    date,
  notas             text,
  created_at        timestamptz default now()
);
create index if not exists pertenencias_inmueble_idx on public.pertenencias(inmueble_id);
alter table public.pertenencias enable row level security;
drop policy if exists acceso_personal on public.pertenencias;
create policy acceso_personal on public.pertenencias for all to authenticated
  using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.pertenencias from anon;
grant select, insert, update, delete on public.pertenencias to authenticated;
drop trigger if exists trg_historial on public.pertenencias;
create trigger trg_historial after insert or update or delete on public.pertenencias for each row execute function public.registrar_historial();

-- Seguro de hogar: capital de contenido (el de continente es capital_asegurado)
alter table public.seguros add column if not exists capital_contenido numeric(14,2);
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 5 · Seguridad: solo usuarios con sesión + espacio para copias
-- #####################################################################
-- Quita cualquier permiso del rol anónimo en las tablas de la app
do $$
declare t text;
begin
  foreach t in array array['cuentas','categorias','movimientos','inmuebles','vehiculos','deudas','snapshots','ajustes',
                           'valoraciones','precios_m2','amortizaciones','amortizaciones_plan','aportaciones_periodicas',
                           'posiciones','seguros','reglas_categoria','patrimonio_mensual','partidas_previstas','metas'] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on public.%I from anon', t);
    end if;
  end loop;
end $$;

-- Espacio privado "copias" para las copias de seguridad automáticas (Supabase Storage)
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public) values ('copias', 'copias', false) on conflict (id) do nothing;
    execute 'drop policy if exists copias_familia on storage.objects';
    execute $p$create policy copias_familia on storage.objects for all to authenticated
              using (bucket_id = 'copias' and public.es_permitido()) with check (bucket_id = 'copias' and public.es_permitido())$p$;
  end if;
end $$;

notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 16 · Notas (v5.26.0)
-- #####################################################################
-- Notas de texto libre de la familia en Planificar › Notas (de la más nueva a la más antigua).
create table if not exists public.notas (
  id           uuid primary key default gen_random_uuid(),
  titulo       text,
  texto        text not null,
  autor        text,
  created_at   timestamptz default now(),
  updated_at   timestamptz default now()
);
create index if not exists notas_created_idx on public.notas(created_at desc);
alter table public.notas enable row level security;
drop policy if exists acceso_personal on public.notas;
create policy acceso_personal on public.notas for all to authenticated
  using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.notas from anon;
grant select, insert, update, delete on public.notas to authenticated;
notify pgrst, 'reload schema';

-- =====================================================================
-- 17. CONEXIÓN CON EL BANCO (open banking PSD2 vía Enable Banking, solo lectura)
--     La tarea diaria de GitHub guarda aquí los movimientos tal cual llegan del banco;
--     la app los clasifica con vuestras reglas y los pasa a «movimientos».
-- =====================================================================
create table if not exists public.banco_cuentas (
  uid            text primary key,             -- id de la cuenta en Enable Banking
  banco          text,
  iban           text,
  nombre         text,
  cuenta_id      uuid references public.cuentas(id) on delete set null,  -- cuenta de la app
  desde          date,                         -- no se importa nada anterior (lo anterior ya estaba en la app)
  saldo          numeric(14,2),
  saldo_fecha    timestamptz,
  ultima_sync    timestamptz,
  created_at     timestamptz default now()
);
create table if not exists public.banco_mov (
  id             text primary key,             -- cuenta + referencia del banco (evita duplicados)
  cuenta_uid     text not null references public.banco_cuentas(uid) on delete cascade,
  fecha          date not null,
  fecha_valor    date,
  importe        numeric(14,2) not null,
  concepto       text,
  contraparte    text,
  saldo          numeric(14,2),
  raw            jsonb,
  estado         text default 'nuevo',         -- nuevo | importado | duplicado | anterior
  movimiento_id  uuid,
  created_at     timestamptz default now(),
  procesado_at   timestamptz
);
create index if not exists banco_mov_estado_idx on public.banco_mov(estado, fecha);
alter table public.banco_cuentas enable row level security;
alter table public.banco_mov enable row level security;
drop policy if exists acceso_personal on public.banco_cuentas;
create policy acceso_personal on public.banco_cuentas for all to authenticated using (public.es_permitido()) with check (public.es_permitido());
drop policy if exists acceso_personal on public.banco_mov;
create policy acceso_personal on public.banco_mov for all to authenticated using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.banco_cuentas, public.banco_mov from anon;
grant select, insert, update, delete on public.banco_cuentas, public.banco_mov to authenticated;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 18 · Etiquetas en movimientos y coste por km de los vehículos (v5.46.0)
-- #####################################################################
-- Etiquetas libres en cada movimiento (#vacaciones, #coche, #bautizo…): se suman aparte de las categorías.
alter table public.movimientos add column if not exists etiquetas text[];
create index if not exists movimientos_etiquetas_idx on public.movimientos using gin (etiquetas);
-- Vehículos: km al empezar a llevar la cuenta, fecha de la última lectura y etiqueta de sus gastos (repostajes…).
alter table public.vehiculos add column if not exists km_inicial       int;
alter table public.vehiculos add column if not exists fecha_km_inicial date;
alter table public.vehiculos add column if not exists fecha_km         date;
alter table public.vehiculos add column if not exists etiqueta         text;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 19 · Atajo del iPhone: apuntar un gasto sin abrir la app (v5.70.0)
-- #####################################################################
-- El atajo llama a estas dos funciones con la clave publishable y una clave propia del atajo.
-- La clave del atajo se crea en la app (Ajustes › Atajo del iPhone); aquí solo se guarda su huella (sha256).
-- Sin esa clave no se puede leer ni escribir nada: el acceso anónimo al resto de tablas sigue cerrado.
create or replace function public.atajo_cfg(p_token text) returns jsonb
  language plpgsql stable security definer set search_path = public as $$
declare c jsonb;
begin
  select valor into c from public.ajustes where clave = 'atajo';
  if c is null or coalesce(c ->> 'hash', '') = '' then
    raise exception 'El atajo está desactivado. Actívalo en la app: Ajustes › Atajo del iPhone';
  end if;
  if c ->> 'hash' <> encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex') then
    raise exception 'La clave del atajo no es correcta. Cópiala otra vez desde la app';
  end if;
  return c;
end $$;
revoke all on function public.atajo_cfg(text) from public, anon, authenticated;

-- Lista de categorías de gasto (sin p_padre) o de subcategorías de una categoría (con p_padre = su nombre)
create or replace function public.atajo_categorias(p_token text, p_padre text default null) returns jsonb
  language plpgsql stable security definer set search_path = public as $$
declare pid uuid; r jsonb;
begin
  begin
    perform public.atajo_cfg(p_token);
  exception when others then
    return jsonb_build_array('⚠️ ' || sqlerrm);
  end;
  if coalesce(trim(p_padre), '') = '' then
    select jsonb_agg(nombre order by orden, nombre) into r from public.categorias where tipo = 'gasto' and parent_id is null;
    return coalesce(r, '[]'::jsonb);
  end if;
  select id into pid from public.categorias where tipo = 'gasto' and parent_id is null and lower(nombre) = lower(trim(p_padre)) limit 1;
  if pid is null then return jsonb_build_array('Sin subcategoría'); end if;
  select jsonb_agg(nombre order by orden, nombre) into r from public.categorias where parent_id = pid;
  return coalesce(r, jsonb_build_array('Sin subcategoría'));
end $$;

-- Apunta el gasto de hoy en la cuenta elegida en la app. Devuelve { message } para la notificación del iPhone.
create or replace function public.atajo_gasto(p_token text, p_importe numeric, p_categoria text,
                                              p_subcategoria text default null, p_concepto text default null) returns jsonb
  language plpgsql volatile security definer set search_path = public as $$
declare
  c jsonb; cta uuid; cta_nom text; pid uuid; cid uuid; sub text; nom text; imp numeric;
  hoy date := (now() at time zone 'Europe/Madrid')::date;
begin
  c := public.atajo_cfg(p_token);
  imp := round(abs(coalesce(p_importe, 0)), 2);
  if imp <= 0 then raise exception 'Pon un importe mayor que cero'; end if;
  if imp > 50000 then raise exception 'Importe demasiado alto para un gasto rápido: apúntalo en la app'; end if;
  cta := nullif(c ->> 'cuenta_id', '')::uuid;
  if cta is null or not exists (select 1 from public.cuentas where id = cta) then
    select id into cta from public.cuentas where tipo = 'efectivo' and activa is not false order by orden limit 1;
  end if;
  if cta is null then raise exception 'Elige en la app la cuenta donde apunta el atajo'; end if;
  select nombre into cta_nom from public.cuentas where id = cta;
  select id into pid from public.categorias where tipo = 'gasto' and parent_id is null and lower(nombre) = lower(trim(coalesce(p_categoria, ''))) limit 1;
  if pid is null then raise exception 'No existe la categoría «%»', coalesce(p_categoria, ''); end if;
  cid := pid;
  sub := nullif(trim(coalesce(p_subcategoria, '')), '');
  if sub is not null and lower(sub) <> 'sin subcategoría' then
    select id into cid from public.categorias where parent_id = pid and lower(nombre) = lower(sub) limit 1;
    if cid is null then cid := pid; sub := null; end if;
  else sub := null;
  end if;
  nom := coalesce(nullif(trim(coalesce(p_concepto, '')), ''), (select nombre from public.categorias where id = cid));
  -- En el historial de cambios queda como «atajo del iPhone»
  perform set_config('request.jwt.claims', '{"email":"atajo del iPhone"}', true);
  insert into public.movimientos (cuenta_id, fecha, mes_imputacion, concepto, notas, importe, tipo, categoria_id, origen)
    values (cta, hoy, date_trunc('month', hoy)::date, left(nom, 200), 'Atajo del iPhone', -imp, 'gasto', cid, 'manual');
  return jsonb_build_object('message', 'Apuntado ' || replace(to_char(imp, 'FM999999990.00'), '.', ',') || ' € · '
    || (select nombre from public.categorias where id = pid) || coalesce(' › ' || sub, '') || ' · ' || cta_nom);
end $$;
revoke all on function public.atajo_categorias(text, text) from public;
revoke all on function public.atajo_gasto(text, numeric, text, text, text) from public;
grant execute on function public.atajo_categorias(text, text) to anon, authenticated;
grant execute on function public.atajo_gasto(text, numeric, text, text, text) to anon, authenticated;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 17 · Mi frigorífico: lo que hay en casa y cuándo caduca (v5.75.0)
-- #####################################################################
-- Productos de la nevera, el congelador y la despensa (desde el ticket del súper o a mano).
-- estado: activo (en casa) · consumido (aprovechado) · tirado (con su valor en valor_tirado).
-- movimiento_id: el gasto del banco de esa compra (sin clave ajena: si se borra el gasto, el producto sigue).
create table if not exists public.despensa (
  id                uuid primary key default gen_random_uuid(),
  nombre            text not null,
  original          text,                        -- texto tal cual viene en el ticket
  cantidad          numeric(10,2) default 1,     -- lo que queda
  cantidad_inicial  numeric(10,2) default 1,     -- lo que se compró (para el precio por unidad)
  ubicacion         text default 'nevera',       -- nevera · congelador · despensa
  categoria         text,
  caduca            date,
  caduca_estimada   boolean default true,        -- true: fecha aproximada según el tipo de producto
  fecha_compra      date,
  precio            numeric(10,2),               -- importe de la línea del ticket
  tienda            text,
  ticket            text,                        -- tienda|fecha|total: avisa si se mete dos veces el mismo
  movimiento_id     uuid,
  estado            text default 'activo',
  fecha_fin         date,
  valor_tirado      numeric(10,2),
  autor             text,
  created_at        timestamptz default now()
);
create index if not exists despensa_estado_idx on public.despensa(estado, caduca);
alter table public.despensa enable row level security;
drop policy if exists acceso_personal on public.despensa;
create policy acceso_personal on public.despensa for all to authenticated
  using (public.es_permitido()) with check (public.es_permitido());
revoke all on public.despensa from anon;
grant select, insert, update, delete on public.despensa to authenticated;
notify pgrst, 'reload schema';

-- #####################################################################
--  BLOQUE 18 · MISAN: lista de la compra, menú semanal y avisos en el móvil (v6.9.0)
-- #####################################################################
-- Lista de la compra compartida (Alimentación › Compra). seccion: pasillo del Mercadona.
create table if not exists public.compra (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  cantidad    text,
  seccion     text,
  hecho       boolean default false,
  hecho_en    timestamptz,
  autor       text,
  created_at  timestamptz default now()
);
-- Menú semanal (Alimentación › Menú). momento: desayuno · comida · merienda · cena.
create table if not exists public.menu (
  id          uuid primary key default gen_random_uuid(),
  fecha       date not null,
  momento     text not null default 'comida',
  plato       text not null,
  kcal        integer,
  receta      text,
  hecho       boolean default false,
  notas       text,
  autor       text,
  created_at  timestamptz default now()
);
create index if not exists menu_fecha_idx on public.menu(fecha);
-- Móviles que reciben avisos (notificaciones push). Las envía la tarea avisos.yml de GitHub.
create table if not exists public.push_subs (
  endpoint    text primary key,
  sub         jsonb not null,
  autor       text,
  dispositivo text,
  created_at  timestamptz default now()
);
do $$ declare t text; begin
  foreach t in array array['compra','menu','push_subs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acceso_personal on public.%I', t);
    execute format('create policy acceso_personal on public.%I for all to authenticated using (public.es_permitido()) with check (public.es_permitido())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
notify pgrst, 'reload schema';


-- #####################################################################
--  BLOQUE 20 · MISAN: autocaravana (rutas e inventario) (v6.12.0)
-- #####################################################################
-- Rutas: paradas = lista de { nombre, lat, lng, tipo, fecha, noches, p4n, notas } en orden.
create table if not exists public.ac_rutas (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  inicio      date,
  fin         date,
  paradas     jsonb not null default '[]'::jsonb,
  notas       text,
  autor       text,
  created_at  timestamptz default now()
);
-- Lo que se lleva en la autocaravana, con etiquetas (verano, invierno…) y si ya está cargado.
create table if not exists public.ac_inventario (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null,
  cantidad    integer default 1,
  zona        text,
  etiquetas   text[] default '{}',
  cargado     boolean default false,
  notas       text,
  autor       text,
  created_at  timestamptz default now()
);
do $$ declare t text; begin
  foreach t in array array['ac_rutas','ac_inventario'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists acceso_personal on public.%I', t);
    execute format('create policy acceso_personal on public.%I for all to authenticated using (public.es_permitido()) with check (public.es_permitido())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
notify pgrst, 'reload schema';



-- #####################################################################
--  COMPROBACIÓN FINAL (solo lectura)
-- #####################################################################
select 'Tabla ' || t as elemento,
       case when to_regclass('public.' || t) is not null then '✅ OK' else '❌ FALTA' end as estado
from unnest(array['cuentas','categorias','movimientos','inmuebles','vehiculos','deudas','snapshots','ajustes',
                  'valoraciones','precios_m2','amortizaciones','amortizaciones_plan','aportaciones_periodicas',
                  'posiciones','seguros','reglas_categoria','patrimonio_mensual','partidas_previstas','metas','precios','historial','mantenimientos','pertenencias','notas','despensa','banco_cuentas','banco_mov','compra','menu','push_subs','ac_rutas','ac_inventario']) as t
union all
select 'Columna ' || tb || '.' || col,
       case when exists (select 1 from information_schema.columns
                         where table_schema = 'public' and table_name = tb and column_name = col)
            then '✅ OK' else '❌ FALTA' end
from (values ('inmuebles','metros_construidos'), ('inmuebles','precio_m2_venta'),
             ('deudas','comision_amortizacion'), ('aportaciones_periodicas','omitidos'),
             ('deudas','categoria_cuota_id'), ('categorias','naturaleza'),
             ('movimientos','reembolso_de'), ('movimientos','a_cobrar'),
             ('cuentas','saldo_actualizado'), ('cuentas','valor_actualizado'),
             ('categorias','presupuesto_anual'), ('categorias','gasto_fijo'), ('deudas','base_interes'),
             ('posiciones','participaciones'), ('posiciones','fecha_participaciones'),
             ('inmuebles','ccaa'), ('inmuebles','precio_m2_base'), ('seguros','capital_contenido'),
             ('movimientos','etiquetas'), ('vehiculos','km_inicial'), ('vehiculos','etiqueta')) as y(tb, col)
union all
select 'Función del atajo del iPhone',
       case when to_regprocedure('public.atajo_gasto(text,numeric,text,text,text)') is not null then '✅ OK' else '❌ FALTA' end
union all
select 'Usuarios con acceso: ' || coalesce((select string_agg(email, ', ' order by email) from public.usuarios_permitidos), 'ninguno'),
       case when exists (select 1 from public.usuarios_permitidos) then '✅ revisa que sean solo los vuestros' else '❌ VACÍA: añade vuestros emails' end
union all
select 'Tablas abiertas a cualquier usuario',
       case when exists (select 1 from pg_policies where schemaname = 'public' and qual = 'true') then '❌ REVISAR' else '✅ Ninguna' end
union all
select 'Acceso anónimo bloqueado',
       case when exists (select 1 from pg_roles where rolname = 'anon')
                 and not has_table_privilege('anon', 'public.movimientos', 'select') then '✅ OK' else '❌ REVISAR' end
union all
select 'Espacio de copias de seguridad',
       case when to_regclass('storage.buckets') is null then '— (solo en Supabase)'
            when (xpath('/row/n/text()', query_to_xml('select count(*) as n from storage.buckets where id = ''copias''', false, true, '')))[1]::text::int > 0
              then '✅ OK' else '❌ FALTA' end;
