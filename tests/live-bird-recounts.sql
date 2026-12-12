\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE batch uuid; request uuid := gen_random_uuid();
BEGIN
  INSERT INTO farm_batches(batch_name,batch_type,initial_headcount,current_headcount,start_date)
  VALUES('Physical count test','Broiler',408,408,current_date) RETURNING id INTO batch;
  PERFORM record_live_bird_recount(request,batch,408,400,'owner');
  PERFORM record_live_bird_recount(request,batch,408,400,'owner');
  ASSERT (SELECT count(*)=1 FROM batch_stock_adjustments WHERE batch_id=batch);
  PERFORM record_live_bird_recount(gen_random_uuid(),batch,400,400,'owner');
  ASSERT (SELECT count(*)=2 FROM live_bird_recounts WHERE batch_id=batch);
  ASSERT (SELECT current_headcount=400 FROM farm_batches WHERE id=batch);
  BEGIN
    PERFORM record_live_bird_recount(gen_random_uuid(),batch,408,396,'owner');
    RAISE EXCEPTION 'Stale recount accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Stock changed%' THEN RAISE; END IF;
  END;
  INSERT INTO orders(order_code,customer_name,phone,address,delivery_zone,items,subtotal,delivery_fee,total,status,payment_status,batch_id)
  VALUES('RECOUNT-TEST','Test','08000000000','Test','owerri','[{"productId":"live","qty":17}]',100,0,100,'received','approved',batch);
  ASSERT (SELECT live-live_reserved=383 FROM inventory_batch_balances WHERE batch_id=batch);
  BEGIN
    PERFORM record_live_bird_recount(gen_random_uuid(),batch,400,0,'owner');
    RAISE EXCEPTION 'Reserved stock overwritten';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'There are 17 live birds reserved%' THEN RAISE; END IF;
  END;
  UPDATE orders SET status='cancelled' WHERE order_code='RECOUNT-TEST';
  PERFORM record_live_bird_recount(gen_random_uuid(),batch,400,0,'owner');
  ASSERT (SELECT live=0 FROM inventory_batch_balances WHERE batch_id=batch);
  ASSERT NOT has_function_privilege('anon','record_live_bird_recount(uuid,uuid,numeric,integer,text)','EXECUTE');
END $$;
ROLLBACK;
