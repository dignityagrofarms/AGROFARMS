-- Orders remain the source of reservations and dispatches. Only physical events
-- without an existing farm record need an inventory movement.
CREATE TABLE public.inventory_movements (
 id uuid PRIMARY KEY,
 batch_id uuid NOT NULL REFERENCES public.farm_batches(id) ON DELETE RESTRICT,
 item text NOT NULL CHECK (length(trim(item)) BETWEEN 1 AND 80),
 unit text NOT NULL CHECK (length(trim(unit)) BETWEEN 1 AND 24),
 quantity numeric NOT NULL CHECK (quantity <> 0),
 reason text NOT NULL CHECK (length(trim(reason)) BETWEEN 1 AND 200),
 actor text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (item <> 'dressed' OR (quantity > 0 AND quantity = trunc(quantity) AND unit = 'birds')),
 CHECK (item <> 'dressed loss' OR (quantity < 0 AND quantity = trunc(quantity) AND unit = 'birds')),
 CHECK (item <> 'eggs' OR (quantity = trunc(quantity) AND unit = 'eggs')),
 CHECK (item <> 'feed' OR unit = 'kg')
);
CREATE INDEX inventory_movements_batch_item ON public.inventory_movements(batch_id,item);
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inventory_movements FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT, INSERT ON public.inventory_movements TO service_role;

ALTER TABLE public.orders ADD COLUMN prepared_birds_used integer NOT NULL DEFAULT 0;
ALTER TABLE public.preorders ADD COLUMN prepared_birds_used integer NOT NULL DEFAULT 0;

CREATE FUNCTION public.inventory_demand(items jsonb)
RETURNS TABLE(live numeric,dressed numeric,eggs numeric) LANGUAGE sql IMMUTABLE AS $$
 WITH lines AS (
 SELECT i->>'productId' AS id,i->>'product' AS label,
 coalesce(i->>'optionId',CASE WHEN i->>'option' ILIKE 'dozen%' THEN 'dozen'
   WHEN i->>'option' ILIKE 'half crate%' THEN 'half_crate'
   WHEN i->>'option' ILIKE 'full crate%' THEN 'crate' END) AS opt,
 (i->>'qty')::numeric AS qty FROM jsonb_array_elements(items) i
 ), classified AS (
 SELECT *, CASE WHEN id='dressed' OR (id IS NULL AND label ILIKE '%dressed%') THEN 'dressed'
 WHEN is_bird_offering(id,label) THEN 'live' WHEN id IS NULL AND label ILIKE '%egg%' THEN 'eggs' ELSE id END AS kind FROM lines
 )
 SELECT coalesce(sum(qty) FILTER(WHERE kind='live'),0),
 coalesce(sum(qty) FILTER(WHERE kind='dressed'),0),
 coalesce(sum(qty * CASE opt WHEN 'dozen' THEN 12 WHEN 'half_crate' THEN 15 WHEN 'crate' THEN 30 END) FILTER(WHERE kind='eggs'),0)
 FROM classified
$$;

CREATE VIEW public.inventory_sales AS
 SELECT batch_id, status::text AS state, payment_status::text='approved' AS paid,
 items::jsonb AS items, prepared_birds_used FROM public.orders
 UNION ALL
 SELECT batch_id, delivery_status::text, amount_paid>0,
 jsonb_build_array(jsonb_build_object('productId',product_id,'optionId',option_id,'product',product,'qty',quantity)),
 prepared_birds_used FROM public.preorders;

CREATE VIEW public.inventory_batch_balances AS
 WITH sales AS (
 SELECT batch_id,
 sum(live) FILTER(WHERE dispatched) AS live_out,
 sum(dressed) FILTER(WHERE dispatched) AS dressed_out,
 sum(eggs) FILTER(WHERE dispatched) AS eggs_out,
 sum(prepared_birds_used) FILTER(WHERE dispatched) AS prepared_out,
 sum(live) FILTER(WHERE NOT dispatched) AS live_held,
 sum(dressed) FILTER(WHERE NOT dispatched) AS dressed_held,
 sum(eggs) FILTER(WHERE NOT dispatched) AS eggs_held
 FROM (SELECT *,state IN ('out_for_delivery','delivered') AS dispatched FROM inventory_sales
 WHERE state IN ('out_for_delivery','delivered') OR (paid AND state <> 'cancelled')) s
 CROSS JOIN LATERAL inventory_demand(s.items) d GROUP BY batch_id
 ), activities AS (
 SELECT batch_id,sum(mortality_count) AS deaths,sum(eggs_collected) AS eggs,sum(feed_consumed_kg) AS feed
 FROM farm_activities WHERE approval_status='approved' GROUP BY batch_id
 ), financials AS (
 SELECT batch_id,sum(birds_sold) FILTER(WHERE type='income') AS sold,
 sum(feed_bags*coalesce(nullif(feed_kg_per_bag,0),25)) FILTER(WHERE type='expense' AND category ILIKE '%feed%') AS feed
 FROM farm_financials WHERE approval_status='approved' GROUP BY batch_id
 ), contacts AS (
 SELECT batch_id,sum(quantity) AS sold FROM contact_transactions WHERE NOT sync_to_farm
 AND transaction_type='sale_to_contact' AND approval_status='approved'
 AND is_bird_offering(NULL,coalesce(unit,'')||' '||item_description) GROUP BY batch_id
 ), moves AS (
 SELECT batch_id,sum(quantity) FILTER(WHERE item='dressed') AS dressed, sum(quantity) FILTER(WHERE item='dressed loss') AS dressed_loss,
 sum(quantity) FILTER(WHERE item='eggs') AS eggs,sum(quantity) FILTER(WHERE item='feed') AS feed
 FROM inventory_movements GROUP BY batch_id
 ), balances AS (
 SELECT b.id AS batch_id,b.batch_name,b.batch_type,b.status,b.start_date,coalesce(a.deaths,0)::bigint AS mortality,
 coalesce(adj.qty,0)::bigint AS adjustments,
 coalesce(f.sold,0)+coalesce(c.sold,0)+coalesce(s.live_out,0)+coalesce(s.dressed_out,0) AS sold,
 b.initial_headcount+coalesce(adj.qty,0)-coalesce(a.deaths,0)-coalesce(f.sold,0)-coalesce(c.sold,0)
 -coalesce(s.live_out,0)-coalesce(s.dressed_out,0)+coalesce(s.prepared_out,0)-coalesce(m.dressed,0) AS live,
 coalesce(m.dressed,0)+coalesce(m.dressed_loss,0)-coalesce(s.prepared_out,0) AS dressed,
 coalesce(a.eggs,0)+coalesce(m.eggs,0)-coalesce(s.eggs_out,0) AS eggs,
 coalesce(f.feed,0)+coalesce(m.feed,0)-coalesce(a.feed,0) AS feed,
 coalesce(s.live_held,0) AS live_orders,coalesce(s.dressed_held,0) AS dressed_orders,coalesce(s.eggs_held,0) AS eggs_reserved
 FROM farm_batches b LEFT JOIN sales s ON s.batch_id=b.id LEFT JOIN activities a ON a.batch_id=b.id
 LEFT JOIN financials f ON f.batch_id=b.id LEFT JOIN contacts c ON c.batch_id=b.id LEFT JOIN moves m ON m.batch_id=b.id
 LEFT JOIN (SELECT batch_id,sum(quantity) AS qty FROM batch_stock_adjustments GROUP BY batch_id) adj ON adj.batch_id=b.id
 )
 SELECT *,live_orders+greatest(0,dressed_orders-dressed) AS live_reserved,
 least(dressed,dressed_orders) AS dressed_reserved FROM balances;

REVOKE ALL ON public.inventory_batch_balances,public.inventory_sales FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.inventory_batch_balances TO service_role;

CREATE OR REPLACE FUNCTION public.batch_stock_summary(batch_ids uuid[])
RETURNS TABLE(batch_id uuid,total_mortality bigint,total_birds_sold numeric,total_adjustments bigint,live_birds numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT batch_id,mortality,sold,adjustments,live FROM inventory_batch_balances WHERE batch_id=ANY(batch_ids)
$$;

CREATE FUNCTION public.inventory_allocate() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE lines jsonb; state text; paid boolean; demand record; balance record; previous_used integer:=0; previous_demand numeric:=0; old_row jsonb;
BEGIN
 IF TG_TABLE_NAME='orders' THEN
   lines:=NEW.items; state:=NEW.status::text; paid:=NEW.payment_status::text='approved';
 ELSE
   lines:=jsonb_build_array(jsonb_build_object('productId',NEW.product_id,'optionId',NEW.option_id,'product',NEW.product,'qty',NEW.quantity));
   state:=NEW.delivery_status::text; paid:=NEW.amount_paid>0;
 END IF;
 NEW.prepared_birds_used:=0;
 SELECT * INTO demand FROM inventory_demand(lines);
 IF state='cancelled' THEN RETURN NEW; END IF;
 IF state NOT IN ('out_for_delivery','delivered') AND NOT paid THEN
   IF TG_OP='INSERT' AND demand.live+demand.dressed+demand.eggs>0 AND NOT EXISTS (
     SELECT FROM inventory_batch_balances WHERE status='active' AND (NEW.batch_id IS NULL OR batch_id=NEW.batch_id)
     AND (demand.live+demand.dressed=0 OR batch_type ILIKE '%broiler%')
     AND live-live_reserved>=demand.live AND live-live_reserved+dressed-dressed_reserved>=demand.live+demand.dressed
     AND eggs-eggs_reserved>=demand.eggs
   ) THEN RAISE EXCEPTION 'Insufficient available inventory for this basket'; END IF;
   RETURN NEW;
 END IF;
 IF demand.live+demand.dressed+demand.eggs=0 THEN RETURN NEW; END IF;
 IF NEW.batch_id IS NULL THEN
   IF TG_OP='UPDATE' AND OLD.batch_id IS NOT NULL THEN
     RAISE EXCEPTION 'Assign bird % to a batch before fulfillment',TG_TABLE_NAME;
   END IF;
   -- Lock candidates in a fixed order, then read the latest committed balances.
   PERFORM id FROM farm_batches WHERE status='active' ORDER BY id FOR UPDATE;
   SELECT batch_id INTO NEW.batch_id FROM inventory_batch_balances
   WHERE status='active' AND (demand.live+demand.dressed=0 OR batch_type ILIKE '%broiler%') AND live-live_reserved >= demand.live
   AND live-live_reserved+dressed-dressed_reserved >= demand.live+demand.dressed
   AND eggs-eggs_reserved >= demand.eggs ORDER BY start_date,batch_id LIMIT 1;
   IF NEW.batch_id IS NULL THEN RAISE EXCEPTION 'Insufficient inventory in a single active batch for this order'; END IF;
 END IF;
 PERFORM id FROM farm_batches WHERE id=NEW.batch_id FOR UPDATE;
 IF TG_OP='INSERT' OR OLD.batch_id IS DISTINCT FROM NEW.batch_id OR
   (TG_OP='UPDATE' AND coalesce(to_jsonb(OLD)->>'status',to_jsonb(OLD)->>'delivery_status') NOT IN ('delivered','out_for_delivery')) THEN
   IF NOT EXISTS(SELECT FROM farm_batches WHERE id=NEW.batch_id AND status='active'
     AND (demand.live+demand.dressed=0 OR batch_type ILIKE '%broiler%')) THEN
     RAISE EXCEPTION 'Choose an active batch suitable for these products';
   END IF;
 END IF;
 IF state IN ('out_for_delivery','delivered') AND demand.dressed>0 THEN
   IF TG_OP='UPDATE' AND OLD.batch_id=NEW.batch_id THEN
     old_row:=to_jsonb(OLD);
     IF coalesce(old_row->>'status',old_row->>'delivery_status') IN ('out_for_delivery','delivered') THEN
       previous_used:=OLD.prepared_birds_used;
       SELECT dressed INTO previous_demand FROM inventory_demand(coalesce(old_row->'items',
         jsonb_build_array(jsonb_build_object('productId',old_row->>'product_id','product',old_row->>'product','qty',old_row->>'quantity'))));
     END IF;
   END IF;
   SELECT dressed INTO balance FROM inventory_batch_balances WHERE batch_id=NEW.batch_id;
   NEW.prepared_birds_used:=least(demand.dressed,previous_used)+least(greatest(demand.dressed-previous_demand,0),balance.dressed);
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER allocate_inventory BEFORE INSERT OR UPDATE OF batch_id, items, status, payment_status, prepared_birds_used ON public.orders FOR EACH ROW EXECUTE FUNCTION inventory_allocate();
CREATE TRIGGER allocate_inventory BEFORE INSERT OR UPDATE OF batch_id, product_id, option_id, product, quantity, delivery_status, amount_paid, prepared_birds_used ON public.preorders FOR EACH ROW EXECUTE FUNCTION inventory_allocate();

CREATE OR REPLACE FUNCTION public.validate_physical_stock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE old_batch uuid; new_batch uuid;
BEGIN
 IF TG_OP<>'INSERT' THEN old_batch:=OLD.batch_id; END IF;
 IF TG_OP<>'DELETE' THEN new_batch:=NEW.batch_id; END IF;
 IF EXISTS(SELECT FROM inventory_batch_balances WHERE batch_id IN(old_batch,new_batch)
 AND (live<live_reserved OR dressed<0)) THEN
   RAISE EXCEPTION 'Insufficient physical birds for this movement or reservation';
 END IF;
 IF EXISTS(SELECT FROM inventory_batch_balances WHERE batch_id IN(old_batch,new_batch) AND eggs<eggs_reserved) THEN
   RAISE EXCEPTION 'Insufficient eggs for this movement or reservation';
 END IF;
 -- Older farm screens also read the stored headcount.
 UPDATE farm_batches b SET current_headcount=s.live
 FROM inventory_batch_balances s WHERE b.id=s.batch_id AND b.id IN(old_batch,new_batch)
 AND b.current_headcount IS DISTINCT FROM s.live;
 RETURN coalesce(NEW,OLD);
END $$;

DROP TRIGGER validate_batch_stock ON public.orders;
CREATE TRIGGER validate_batch_stock AFTER INSERT OR DELETE OR UPDATE OF batch_id, items, status, payment_status, prepared_birds_used ON public.orders
 FOR EACH ROW EXECUTE FUNCTION validate_physical_stock();

DROP TRIGGER validate_batch_stock ON public.preorders;
CREATE TRIGGER validate_batch_stock AFTER INSERT OR DELETE OR UPDATE OF batch_id, product_id, option_id, product, quantity, delivery_status, amount_paid, prepared_birds_used ON public.preorders
 FOR EACH ROW EXECUTE FUNCTION validate_physical_stock();

CREATE TRIGGER lock_batch_stock BEFORE INSERT ON public.inventory_movements FOR EACH ROW EXECUTE FUNCTION lock_operational_batch();
CREATE TRIGGER validate_batch_stock AFTER INSERT ON public.inventory_movements FOR EACH ROW EXECUTE FUNCTION validate_physical_stock();

CREATE FUNCTION public.inventory_validate_movement() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF EXISTS(SELECT FROM inventory_movements WHERE batch_id=NEW.batch_id AND item=NEW.item AND unit<>NEW.unit) THEN
   RAISE EXCEPTION 'Use the existing unit for this supply';
 END IF;
 IF NEW.item='feed' AND NEW.quantity<0 AND (SELECT feed FROM inventory_batch_balances WHERE batch_id=NEW.batch_id)<0 THEN
   RAISE EXCEPTION 'Insufficient feed for this movement';
 END IF;
 IF NEW.item NOT IN ('feed','eggs','dressed','dressed loss') AND (SELECT sum(quantity) FROM inventory_movements WHERE batch_id=NEW.batch_id AND item=NEW.item)<0 THEN
   RAISE EXCEPTION 'Insufficient supply for this movement';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_movement AFTER INSERT ON public.inventory_movements FOR EACH ROW EXECUTE FUNCTION inventory_validate_movement();
REVOKE ALL ON FUNCTION inventory_allocate(),inventory_validate_movement(),inventory_demand(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION inventory_demand(jsonb) TO service_role;

CREATE FUNCTION public.inventory_batch_change() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE b record;
BEGIN
 SELECT * INTO b FROM inventory_batch_balances WHERE batch_id=NEW.id;
 IF b.live<b.live_reserved OR (NEW.status<>'active' AND (b.live_reserved+b.dressed+b.eggs_reserved)>0) THEN
   RAISE EXCEPTION 'Reconcile reserved orders and prepared birds before changing this batch';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER inventory_batch_change AFTER UPDATE OF initial_headcount,status ON public.farm_batches
 FOR EACH ROW WHEN (OLD.initial_headcount<>NEW.initial_headcount OR OLD.status<>NEW.status) EXECUTE FUNCTION inventory_batch_change();

CREATE FUNCTION public.catalog_inventory() RETURNS TABLE(live numeric,dressed numeric,eggs numeric)
LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT greatest(max(live-live_reserved) FILTER(WHERE batch_type ILIKE '%broiler%'),0),greatest(max(live-live_reserved+dressed-dressed_reserved) FILTER(WHERE batch_type ILIKE '%broiler%'),0),
 greatest(max(eggs-eggs_reserved),0) FROM inventory_batch_balances WHERE status='active'
$$;

CREATE TABLE public.inventory_thresholds (
 batch_id uuid REFERENCES public.farm_batches(id) ON DELETE CASCADE,
 item text NOT NULL, minimum numeric NOT NULL CHECK(minimum>=0),
 PRIMARY KEY(batch_id,item)
);
ALTER TABLE public.inventory_thresholds ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inventory_thresholds FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.inventory_thresholds TO service_role;

CREATE FUNCTION public.inventory_dashboard() RETURNS jsonb LANGUAGE sql STABLE SET search_path=public AS $$
 SELECT jsonb_build_object(
 'batches',coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY start_date DESC,batch_id) FROM inventory_batch_balances b),'[]'),
 'thresholds',coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM inventory_thresholds t),'[]'),
 'supplies',coalesce((SELECT jsonb_agg(to_jsonb(s) ORDER BY item) FROM (
 SELECT batch_id,item,unit,sum(quantity) AS available FROM inventory_movements
 WHERE item NOT IN ('eggs','dressed','dressed loss','feed') GROUP BY batch_id,item,unit) s),'[]'),
 'movements',coalesce((SELECT jsonb_agg(to_jsonb(m) ORDER BY created_at DESC) FROM
 (SELECT batch_id,item,quantity,unit,reason,actor,created_at FROM (
 SELECT batch_id,item,quantity,unit,reason,actor,created_at FROM inventory_movements
 UNION ALL SELECT batch_id,'live',quantity,'birds',reason,recorded_by,created_at FROM batch_stock_adjustments
 UNION ALL SELECT batch_id,'live',-mortality_count,'birds','Mortality',coalesce(recorded_by,'Farm activity'),created_at
 FROM farm_activities WHERE approval_status='approved' AND mortality_count>0
 UNION ALL SELECT batch_id,'eggs',eggs_collected,'eggs','Egg collection',coalesce(recorded_by,'Farm activity'),created_at
 FROM farm_activities WHERE approval_status='approved' AND eggs_collected>0
 UNION ALL SELECT batch_id,'feed',-feed_consumed_kg,'kg','Feed used',coalesce(recorded_by,'Farm activity'),created_at
 FROM farm_activities WHERE approval_status='approved' AND feed_consumed_kg>0
 UNION ALL SELECT batch_id,'feed',feed_bags*coalesce(nullif(feed_kg_per_bag,0),25),'kg','Feed purchase','Farm record',created_at
 FROM farm_financials WHERE approval_status='approved' AND type='expense' AND category ILIKE '%feed%' AND feed_bags>0
 UNION ALL SELECT batch_id,'live',-birds_sold,'birds','Bird sale','Farm record',created_at
 FROM farm_financials WHERE approval_status='approved' AND type='income' AND birds_sold>0
 UNION ALL SELECT s.batch_id,l.item,-l.qty,l.unit,CASE WHEN s.state IN ('delivered','out_for_delivery') THEN 'Dispatched' ELSE 'Reserved' END,
 s.reference,s.updated FROM (
 SELECT batch_id,items,status::text AS state,payment_status::text='approved' AS paid,order_code AS reference, updated_at AS updated FROM orders
 UNION ALL SELECT batch_id,jsonb_build_array(jsonb_build_object('productId',product_id,'product',product,'optionId',option_id,'qty',quantity)),
 delivery_status::text,amount_paid>0,preorder_code,updated_at FROM preorders) s
 CROSS JOIN LATERAL inventory_demand(s.items) d
 CROSS JOIN LATERAL (VALUES ('live',d.live,'birds'),('dressed',d.dressed,'birds'),('eggs',d.eggs,'eggs')) l(item,qty,unit)
 WHERE s.state<>'cancelled' AND (s.state IN ('delivered','out_for_delivery') OR s.paid) AND l.qty>0
 ) events ORDER BY created_at DESC LIMIT 100) m),'[]'),
 'unassigned', (SELECT count(*) FROM inventory_sales s CROSS JOIN LATERAL inventory_demand(s.items) d
 WHERE batch_id IS NULL AND (paid OR state IN ('delivered','out_for_delivery')) AND state<>'cancelled' AND d.live+d.dressed+d.eggs>0)
 )
$$;

CREATE FUNCTION public.record_inventory_movement(movement_id uuid,batch uuid,stock_item text,stock_unit text,
 delta numeric,note text,username text) RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
DECLARE existing inventory_movements; previous_adjustment batch_stock_adjustments;
BEGIN
 PERFORM id FROM farm_batches WHERE id=batch AND status='active' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Choose an active batch'; END IF;
 IF stock_item='live' THEN
   IF delta<>trunc(delta) OR delta=0 OR stock_unit<>'birds' THEN RAISE EXCEPTION 'Enter a whole bird count'; END IF;
   INSERT INTO batch_stock_adjustments(id,batch_id,quantity,reason,recorded_by)
   VALUES(movement_id,batch,delta,note,username) ON CONFLICT(id) DO NOTHING;
   SELECT * INTO previous_adjustment FROM batch_stock_adjustments WHERE id=movement_id;
   IF (previous_adjustment.batch_id,previous_adjustment.quantity,previous_adjustment.reason,previous_adjustment.recorded_by)
     IS DISTINCT FROM (batch,delta,note,username) THEN RAISE EXCEPTION 'Movement reference already used'; END IF;
   RETURN;
 END IF;
 SELECT * INTO existing FROM inventory_movements WHERE id=movement_id;
 IF FOUND THEN
   IF (existing.batch_id,existing.item,existing.unit,existing.quantity,existing.reason,existing.actor)
   IS DISTINCT FROM (batch,stock_item,stock_unit,delta,note,username) THEN RAISE EXCEPTION 'Movement reference already used'; END IF;
   RETURN;
 END IF;
 INSERT INTO inventory_movements(id,batch_id,item,unit,quantity,reason,actor)
 VALUES(movement_id,batch,stock_item,stock_unit,delta,note,username);
END $$;
REVOKE ALL ON FUNCTION inventory_batch_change(),catalog_inventory(),inventory_dashboard(),record_inventory_movement(uuid,uuid,text,text,numeric,text,text)
 FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION catalog_inventory(),inventory_dashboard(),record_inventory_movement(uuid,uuid,text,text,numeric,text,text) TO service_role;

-- Normalize writes from older clients that still send a calculated headcount.
CREATE FUNCTION public.inventory_headcount() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 SELECT b.live + NEW.initial_headcount - OLD.initial_headcount INTO NEW.current_headcount
 FROM inventory_batch_balances b WHERE b.batch_id=NEW.id;
 RETURN NEW;
END $$;
CREATE TRIGGER inventory_headcount BEFORE UPDATE OF current_headcount,initial_headcount ON public.farm_batches
 FOR EACH ROW EXECUTE FUNCTION inventory_headcount();
REVOKE ALL ON FUNCTION inventory_headcount() FROM PUBLIC,anon,authenticated;
