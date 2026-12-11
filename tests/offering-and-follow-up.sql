\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE
 batch uuid;
 lead uuid;
 opened uuid := gen_random_uuid();
 sent uuid := gen_random_uuid();
 stock numeric;
BEGIN
 INSERT INTO farm_batches(batch_name,batch_type,initial_headcount,current_headcount,start_date)
 VALUES('Test promo inventory','Broiler',10,10,current_date) RETURNING id INTO batch;

 INSERT INTO orders(order_code,customer_name,phone,address,delivery_zone,items,subtotal,delivery_fee,total,status,batch_id)
 VALUES('TEST-OFFER','Test','08000000000','Test','owerri',
 '[{"productId":"live","optionId":"3kg","product":"Easter","qty":2,"unitPrice":15000},
   {"productId":"consult","optionId":"session","product":"Broiler","qty":1,"unitPrice":25000},
   {"product":"Legacy live broiler","qty":1,"unitPrice":10000}]',65000,0,65000,'delivered',batch);
 INSERT INTO preorders(preorder_code,customer_name,phone,address,product_id,option_id,product,quantity,unit_price,total_amount,reservation_type,delivery_status,batch_id)
 VALUES('TEST-PRE','Test','08000000000','Test','live','3kg','Flash Sale',1,15000,15000,'free_reservation','delivered',batch);
 SELECT live_birds INTO STRICT stock FROM batch_stock_summary(ARRAY[batch]);
 IF stock <> 6 THEN RAISE EXCEPTION 'Expected 6 birds remaining, got %',stock; END IF;
 SELECT sum(birds) INTO stock FROM partner_batch_sales(batch);
 IF stock IS DISTINCT FROM 4 THEN RAISE EXCEPTION 'Expected 4 birds sold, got %',stock; END IF;
 BEGIN
   UPDATE preorders SET batch_id=NULL WHERE preorder_code='TEST-PRE';
   RAISE EXCEPTION 'Missing batch accepted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM NOT LIKE 'Assign bird preorders%' THEN RAISE; END IF;
 END;
 BEGIN
   UPDATE preorders SET quantity=15 WHERE preorder_code='TEST-PRE';
   RAISE EXCEPTION 'Overselling accepted';
 EXCEPTION WHEN raise_exception THEN
   IF SQLERRM NOT LIKE 'Insufficient physical birds%' THEN RAISE; END IF;
 END;

 INSERT INTO crm_leads(full_name,phone) VALUES('Test Lead','08000000000') RETURNING id INTO lead;
 PERFORM record_lead_activity(opened,lead,'WhatsApp Message','Opened WhatsApp','test','staff',false);
 IF (SELECT status FROM crm_leads WHERE id=lead) <> 'New Lead' THEN RAISE EXCEPTION 'Launch marked contacted'; END IF;
 PERFORM record_lead_activity(sent,lead,'WhatsApp Message','Marked sent by staff','test','staff',true);
 PERFORM record_lead_activity(sent,lead,'WhatsApp Message','Marked sent by staff','test','staff',true);
 IF (SELECT count(*) FROM crm_lead_activities WHERE lead_id=lead) <> 2 OR
    (SELECT status FROM crm_leads WHERE id=lead) <> 'Contacted' THEN RAISE EXCEPTION 'Confirmation failed'; END IF;
END $$;
ROLLBACK;
