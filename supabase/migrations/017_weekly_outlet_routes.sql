-- Additive weekly plans. Existing identities remain unchanged; no BigInt columns.
CREATE TABLE IF NOT EXISTS public.sales_route_plans (
 id TEXT PRIMARY KEY, company_id INTEGER NOT NULL, agent_id TEXT NOT NULL,
 week_start DATE NOT NULL, days JSONB NOT NULL, revision INTEGER NOT NULL DEFAULT 1,
 updated_by TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
 UNIQUE(company_id,agent_id,week_start),
 CHECK(jsonb_typeof(days)='array' AND jsonb_array_length(days)=6)
);
ALTER TABLE public.sales_route_plans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sales_route_plans FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.sales_route_plans TO service_role;
CREATE OR REPLACE FUNCTION public.save_sales_route_plan(p_record JSONB,p_revision INTEGER)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE changed INTEGER;
BEGIN
 IF p_revision=0 THEN
  INSERT INTO sales_route_plans(id,company_id,agent_id,week_start,days,revision,updated_by)
  VALUES(p_record->>'id',(p_record->>'company_id')::integer,p_record->>'agent_id',(p_record->>'week_start')::date,p_record->'days',1,p_record->>'updated_by');
 ELSE
  UPDATE sales_route_plans SET days=p_record->'days',revision=revision+1,updated_by=p_record->>'updated_by',updated_at=now()
  WHERE id=p_record->>'id' AND company_id=(p_record->>'company_id')::integer AND revision=p_revision;
  GET DIAGNOSTICS changed=ROW_COUNT;
  IF changed<>1 THEN RAISE EXCEPTION 'Another administrator changed this plan. Reload before saving.'; END IF;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.save_sales_route_plan(JSONB,INTEGER) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_sales_route_plan(JSONB,INTEGER) TO service_role;
NOTIFY pgrst,'reload schema';
