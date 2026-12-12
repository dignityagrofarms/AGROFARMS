\set ON_ERROR_STOP on
BEGIN;
DO $$
DECLARE b uuid; o uuid; p uuid; movement uuid:=gen_random_uuid(); stock inventory_batch_balances;
BEGIN
 INSERT INTO farm_batches(batch_name,batch_type,initial_headcount,current_headcount,start_date)
 VALUES('Inventory test','Broiler',12,12,'1990-01-01') RETURNING id INTO b;
 INSERT INTO farm_activities(batch_id,activity_type,eggs_collected,approval_status)
 VALUES(b,'Egg Collection',30,'approved');
 PERFORM record_inventory_movement(movement,b,'dressed','birds',3,'Processed','owner');
 PERFORM record_inventory_movement(movement,b,'dressed','birds',3,'Processed','owner');
 INSERT INTO orders(order_code,customer_name,phone,address,delivery_zone,items,subtotal,delivery_fee,total)
 VALUES('INV-TEST','Test','08000000000','Test','owerri',
 '[{"productId":"dressed","qty":5},{"productId":"eggs","optionId":"dozen","qty":2}]',50000,0,50000) RETURNING id INTO o;
 SELECT * INTO stock FROM inventory_batch_balances WHERE batch_id=b;
 ASSERT (stock.live,stock.dressed,stock.eggs,stock.live_reserved)=(9,3,30,0);
 UPDATE orders SET payment_status='approved' WHERE id=o;
 SELECT * INTO stock FROM inventory_batch_balances WHERE batch_id=b;
 ASSERT (stock.live,stock.live_reserved,stock.dressed_reserved,stock.eggs_reserved)=(9,2,3,24);
 UPDATE orders SET status='cancelled' WHERE id=o;
 ASSERT (SELECT eggs_reserved=0 AND live_reserved=0 FROM inventory_batch_balances WHERE batch_id=b);
 UPDATE orders SET status='out_for_delivery' WHERE id=o;
 SELECT * INTO stock FROM inventory_batch_balances WHERE batch_id=b;
 ASSERT (stock.live,stock.dressed,stock.eggs,stock.live_reserved)=(7,0,6,0);
 PERFORM record_inventory_movement(gen_random_uuid(),b,'dressed','birds',1,'Processed another bird','owner');
 UPDATE orders SET status='delivered' WHERE id=o;
 SELECT * INTO stock FROM inventory_batch_balances WHERE batch_id=b;
 ASSERT (stock.live,stock.dressed,stock.eggs)=(6,1,6);
 INSERT INTO preorders(preorder_code,customer_name,phone,address,product_id,option_id,product,quantity,unit_price,total_amount,reservation_type)
 VALUES('INV-PRE','Test','08000000000','Test','live','3kg','Flash Sale',5,15000,75000,'slot_reserved') RETURNING id INTO p;
 ASSERT (SELECT batch_id IS NULL FROM preorders WHERE id=p);
 INSERT INTO preorder_payments(preorder_id,payment_reference,amount,confirmed_by_admin) VALUES(p,'INV-DEPOSIT',5000,true);
 ASSERT (SELECT batch_id=b AND payment_status::text='partially_paid' FROM preorders WHERE id=p);
 ASSERT (SELECT live=6 AND live_reserved=5 FROM inventory_batch_balances WHERE batch_id=b);
 BEGIN
   PERFORM record_inventory_movement(gen_random_uuid(),b,'dressed','birds',2,'Overcommitted','owner');
   RAISE EXCEPTION 'Oversold';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Insufficient physical birds%' THEN RAISE; END IF;
 END;
 DELETE FROM preorder_payments WHERE preorder_id=p;
 ASSERT (SELECT live_reserved=0 FROM inventory_batch_balances WHERE batch_id=b);
 PERFORM record_inventory_movement(gen_random_uuid(),b,'dressed loss','birds',-1,'Spoilage','owner');
 PERFORM record_inventory_movement(gen_random_uuid(),b,'cartons','boxes',10,'Receipt','owner');
 PERFORM record_inventory_movement(gen_random_uuid(),b,'cartons','boxes',-3,'Packing','owner');
 PERFORM record_inventory_movement(gen_random_uuid(),b,'feed','kg',15,'Opening count','owner');
 INSERT INTO farm_activities(batch_id,activity_type,feed_consumed_kg,approval_status) VALUES(b,'Feeding',3,'approved');
 ASSERT (SELECT feed=12 AND dressed=0 AND live=6 FROM inventory_batch_balances WHERE batch_id=b);
 ASSERT (SELECT sum(quantity)=7 FROM inventory_movements WHERE batch_id=b AND item='cartons');
 BEGIN
   PERFORM record_inventory_movement(gen_random_uuid(),b,'cartons','boxes',-8,'Too many','owner');
   RAISE EXCEPTION 'Negative supply accepted';
 EXCEPTION WHEN raise_exception THEN IF SQLERRM NOT LIKE 'Insufficient supply%' THEN RAISE; END IF;
 END;
 ASSERT NOT has_function_privilege('anon','inventory_dashboard()','EXECUTE');
 ASSERT NOT has_table_privilege('authenticated','inventory_movements','INSERT');
END $$;
SET LOCAL ROLE service_role;
SELECT jsonb_typeof(inventory_dashboard()->'movements'),count(*) FROM catalog_inventory();
ROLLBACK;
