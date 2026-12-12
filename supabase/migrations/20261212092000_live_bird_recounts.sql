CREATE TABLE public.live_bird_recounts (
  id uuid PRIMARY KEY,
  batch_id uuid NOT NULL REFERENCES public.farm_batches(id),
  previous_count numeric NOT NULL,
  counted integer NOT NULL CHECK (counted >= 0),
  recorded_by text NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.live_bird_recounts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.live_bird_recounts FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON public.live_bird_recounts TO service_role;
CREATE INDEX live_bird_recounts_batch_date ON public.live_bird_recounts(batch_id, recorded_at DESC);

CREATE FUNCTION public.record_live_bird_recount(recount_id uuid, batch uuid, expected numeric, counted_birds integer, username text)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE stock inventory_batch_balances; previous live_bird_recounts;
BEGIN
  PERFORM id FROM farm_batches WHERE id=batch AND status='active' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active batch'; END IF;
  SELECT * INTO previous FROM live_bird_recounts WHERE id=recount_id;
  IF FOUND THEN
    IF (previous.batch_id,previous.previous_count,previous.counted,previous.recorded_by)
      IS DISTINCT FROM (batch,expected,counted_birds,username) THEN RAISE EXCEPTION 'Recount reference already used'; END IF;
    RETURN;
  END IF;
  SELECT * INTO STRICT stock FROM inventory_batch_balances WHERE batch_id=batch;
  IF stock.live IS DISTINCT FROM expected THEN
    RAISE EXCEPTION 'Stock changed during the recount. Check the updated on-hand quantity and enter the count again.';
  END IF;
  IF counted_birds < stock.live_reserved THEN
    RAISE EXCEPTION 'There are % live birds reserved. Review those orders before saving a lower count.', stock.live_reserved;
  END IF;
  INSERT INTO live_bird_recounts(id,batch_id,previous_count,counted,recorded_by)
  VALUES(recount_id,batch,expected,counted_birds,username);
  IF counted_birds <> expected THEN
    PERFORM record_inventory_movement(recount_id,batch,'live','birds',counted_birds-expected,
      format('Physical count: %s birds (previously %s)',counted_birds,expected),username);
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.record_live_bird_recount(uuid,uuid,numeric,integer,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_live_bird_recount(uuid,uuid,numeric,integer,text) TO service_role;
