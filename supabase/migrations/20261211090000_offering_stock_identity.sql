ALTER TABLE public.preorders ADD COLUMN IF NOT EXISTS product_id text, ADD COLUMN IF NOT EXISTS option_id text;

CREATE OR REPLACE FUNCTION public.is_bird_offering(product_id text, legacy_label text)
RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT CASE WHEN product_id IS NOT NULL THEN product_id IN ('live', 'dressed')
 ELSE legacy_label ~* '(bird|broiler|chicken|hen|layer|cockerel)' AND legacy_label !~* '(egg|crate|manure)' END;
$$;

CREATE OR REPLACE FUNCTION public.validate_physical_stock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_batch uuid; new_batch uuid; BEGIN
 IF TG_OP<>'INSERT' THEN old_batch:=OLD.batch_id; END IF;
 IF TG_OP<>'DELETE' THEN new_batch:=NEW.batch_id; END IF;
 IF TG_OP<>'DELETE' AND NEW.batch_id IS NULL THEN
  IF TG_TABLE_NAME='orders' THEN
   IF NEW.status='delivered' AND EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.items::jsonb) i WHERE public.is_bird_offering(i->>'productId', i->>'product')) THEN RAISE EXCEPTION 'Assign bird orders to a batch before fulfillment'; END IF;
  ELSIF TG_TABLE_NAME='preorders' THEN
   IF NEW.delivery_status='delivered' AND public.is_bird_offering(NEW.product_id, NEW.product) THEN RAISE EXCEPTION 'Assign bird preorders to a batch before fulfillment'; END IF;
  END IF;
 END IF;
 IF EXISTS(SELECT 1 FROM public.batch_stock_summary(ARRAY[old_batch,new_batch]) s
   JOIN public.farm_batches b ON b.id=s.batch_id
   WHERE b.initial_headcount+s.total_adjustments<s.total_mortality+s.total_birds_sold) THEN
  RAISE EXCEPTION 'Insufficient physical birds: review the sale quantity, fulfilled orders, mortality or stock adjustments';
 END IF;
 RETURN coalesce(NEW,OLD);
END $$;

CREATE OR REPLACE FUNCTION public.batch_stock_summary(batch_ids uuid[])
RETURNS TABLE(batch_id uuid, total_mortality bigint, total_birds_sold numeric, total_adjustments bigint, live_birds numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT b.id,
   coalesce(a.dead,0),
   coalesce(f.sold,0) + coalesce(c.sold,0) + coalesce(o.sold,0) + coalesce(p.sold,0),
   coalesce(adj.quantity,0),
   GREATEST(0, b.initial_headcount - coalesce(a.dead,0) - coalesce(f.sold,0) - coalesce(c.sold,0) - coalesce(o.sold,0) - coalesce(p.sold,0) + coalesce(adj.quantity,0))
 FROM public.farm_batches b
 LEFT JOIN LATERAL (
   SELECT sum(mortality_count) dead
   FROM public.farm_activities
   WHERE batch_id = b.id AND approval_status = 'approved'
 ) a ON true
 LEFT JOIN LATERAL (
   SELECT sum(coalesce(birds_sold,0)) sold
   FROM public.farm_financials
   WHERE batch_id = b.id AND type = 'income' AND approval_status = 'approved'
 ) f ON true
 LEFT JOIN LATERAL (
   SELECT sum(quantity) sold
   FROM public.contact_transactions
   WHERE batch_id = b.id AND NOT sync_to_farm AND transaction_type = 'sale_to_contact' AND approval_status = 'approved'
     AND (coalesce(unit,'') || ' ' || item_description) ~* '(bird|broiler|chicken|hen|layer|cockerel)'
     AND (coalesce(unit,'') || ' ' || item_description) !~* '(egg|crate|manure)'
 ) c ON true
 LEFT JOIN LATERAL (
   SELECT sum((item->>'qty')::numeric) sold
   FROM public.orders ord
   CROSS JOIN LATERAL jsonb_array_elements(ord.items::jsonb) item
   WHERE ord.batch_id = b.id
     AND (ord.status = 'delivered' OR (ord.payment_status::text = 'approved' AND ord.status NOT IN ('cancelled')))
     AND public.is_bird_offering(item->>'productId', (item->>'product'))
 ) o ON true
 LEFT JOIN LATERAL (
   SELECT sum(quantity) sold
   FROM public.preorders
   WHERE batch_id = b.id
     AND (delivery_status = 'delivered' OR (payment_status::text = 'approved' AND delivery_status::text <> 'cancelled'))
     AND public.is_bird_offering(product_id, product)
 ) p ON true
 LEFT JOIN LATERAL (
   SELECT sum(quantity) quantity
   FROM public.batch_stock_adjustments
   WHERE batch_id = b.id
 ) adj ON true
 WHERE b.id = ANY(batch_ids);
$$;

CREATE OR REPLACE FUNCTION public.partner_batch_sales(batch_input uuid) RETURNS TABLE(sale_date date,birds numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT sale_day,sum(qty) FROM (
  SELECT transaction_date AS sale_day,birds_sold::numeric AS qty FROM farm_financials WHERE batch_id=batch_input AND type='income' AND approval_status='approved' AND birds_sold>0
  UNION ALL SELECT transaction_date,quantity FROM contact_transactions WHERE batch_id=batch_input AND NOT sync_to_farm AND transaction_type='sale_to_contact' AND approval_status='approved' AND (coalesce(unit,'')||' '||item_description) ~* '(bird|broiler|chicken|hen|layer|cockerel)' AND (coalesce(unit,'')||' '||item_description) !~* '(egg|crate|manure)'
  UNION ALL SELECT (o.created_at AT TIME ZONE 'Africa/Lagos')::date,(item->>'qty')::numeric FROM orders o CROSS JOIN LATERAL jsonb_array_elements(o.items::jsonb) item WHERE o.batch_id=batch_input AND o.status='delivered' AND public.is_bird_offering(item->>'productId', item->>'product')
  UNION ALL SELECT (created_at AT TIME ZONE 'Africa/Lagos')::date,quantity FROM preorders WHERE batch_id=batch_input AND delivery_status='delivered' AND public.is_bird_offering(product_id, product)
 ) sales GROUP BY sale_day ORDER BY sale_day DESC;
$$;
