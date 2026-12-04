-- Additive attendance mode. Existing employees remain geofenced.
ALTER TABLE public.employees
  ADD COLUMN IF NOT EXISTS workforce_mode TEXT NOT NULL DEFAULT 'GEOFENCED',
  ADD COLUMN IF NOT EXISTS geofence_exempt BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.employees
  ADD CONSTRAINT employees_workforce_mode_check
  CHECK (workforce_mode IN ('GEOFENCED','HOVERING'));
CREATE INDEX IF NOT EXISTS employees_workforce_mode_idx ON public.employees(workforce_mode);
NOTIFY pgrst,'reload schema';
