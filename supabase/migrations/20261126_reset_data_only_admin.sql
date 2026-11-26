-- ============================================================================
-- LIMPIEZA TOTAL DE DATOS DE NEGOCIO Y USUARIO ÚNICO ADMIN
-- Ejecutar en Supabase SQL Editor si ya existían datos previos.
-- ============================================================================

DELETE FROM public.payments;
DELETE FROM public.sales;
DELETE FROM public.lots;
DELETE FROM public.urbanizations;
DELETE FROM public.properties;
DELETE FROM public.clients;
DELETE FROM public.activities;

DELETE FROM public.system_users WHERE id <> 'USR-ADMIN';

INSERT INTO public.system_users (
  id,
  full_name,
  username,
  password,
  role,
  position,
  active,
  created_at,
  permissions
)
VALUES (
  'USR-ADMIN',
  'Administrador General',
  'admin',
  'admin123',
  'admin',
  'Gestión Central',
  TRUE,
  '2025-05-01',
  '{"viewTerrenos":true,"manageUrbanizations":true,"viewPropiedades":true,"manageProperties":true,"viewClientes":true,"viewVentas":true,"createSales":true,"viewPagos":true,"createPayments":true,"manageExchangeRate":true,"manageUsers":true}'::jsonb
)
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  username = EXCLUDED.username,
  password = EXCLUDED.password,
  role = EXCLUDED.role,
  position = EXCLUDED.position,
  active = TRUE,
  permissions = EXCLUDED.permissions;

INSERT INTO public.app_settings (key, value)
VALUES ('reset_v2_only_admin', '{"completed": true}'::jsonb)
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value;
