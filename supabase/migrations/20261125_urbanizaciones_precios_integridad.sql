-- ============================================================================
-- MIGRACIÓN: Integridad de Lotes, Precios Individuales, T.C. Histórico y Ventas
-- Ejecuta este script en el SQL Editor de Supabase si ya creaste las tablas antes.
-- ============================================================================

-- 1. Columnas adicionales para precio individual/moneda y trazabilidad histórica de ventas
ALTER TABLE public.lots
  ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'Bs.';

ALTER TABLE public.sales
  ADD COLUMN IF NOT EXISTS lot_id TEXT,
  ADD COLUMN IF NOT EXISTS exchange_rate NUMERIC DEFAULT 6.96,
  ADD COLUMN IF NOT EXISTS price_usd NUMERIC,
  ADD COLUMN IF NOT EXISTS initial_payment NUMERIC,
  ADD COLUMN IF NOT EXISTS installments_count INTEGER;

-- 2. Índice único parcial para impedir ventas duplicadas activas sobre el mismo lote
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_unique_active_lot
  ON public.sales (lot_id)
  WHERE lot_id IS NOT NULL AND status <> 'Cancelada';

-- 3. Trigger automático en PostgreSQL para mantener contadores reales por urbanización
CREATE OR REPLACE FUNCTION public.recalculate_urbanization_lot_counts()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  target_urb_id TEXT;
BEGIN
  IF (TG_OP = 'DELETE') THEN
    target_urb_id := OLD.urbanization_id;
  ELSE
    target_urb_id := NEW.urbanization_id;
  END IF;

  IF target_urb_id IS NOT NULL THEN
    UPDATE public.urbanizations u
    SET
      total_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = target_urb_id), 0),
      available_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = target_urb_id AND l.status = 'Disponible'), 0),
      sold_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = target_urb_id AND l.status = 'Vendido'), 0),
      reserved_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = target_urb_id AND l.status = 'Reservado'), 0),
      updated_at = NOW()
    WHERE u.id = target_urb_id;
  END IF;

  IF (TG_OP = 'UPDATE' AND OLD.urbanization_id IS DISTINCT FROM NEW.urbanization_id AND OLD.urbanization_id IS NOT NULL) THEN
    UPDATE public.urbanizations u
    SET
      total_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = OLD.urbanization_id), 0),
      available_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = OLD.urbanization_id AND l.status = 'Disponible'), 0),
      sold_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = OLD.urbanization_id AND l.status = 'Vendido'), 0),
      reserved_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = OLD.urbanization_id AND l.status = 'Reservado'), 0),
      updated_at = NOW()
    WHERE u.id = OLD.urbanization_id;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_recalculate_urbanization_lot_counts ON public.lots;
CREATE TRIGGER trg_recalculate_urbanization_lot_counts
  AFTER INSERT OR UPDATE OR DELETE ON public.lots
  FOR EACH ROW
  EXECUTE FUNCTION public.recalculate_urbanization_lot_counts();

-- 4. Recalcular inmediatamente todas las urbanizaciones existentes con sus lotes reales
UPDATE public.urbanizations u
SET
  total_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = u.id), 0),
  available_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = u.id AND l.status = 'Disponible'), 0),
  sold_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = u.id AND l.status = 'Vendido'), 0),
  reserved_lots = COALESCE((SELECT COUNT(*) FROM public.lots l WHERE l.urbanization_id = u.id AND l.status = 'Reservado'), 0),
  updated_at = NOW();
