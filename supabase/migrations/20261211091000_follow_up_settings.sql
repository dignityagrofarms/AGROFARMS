INSERT INTO public.app_settings(key,value) VALUES
('offering:live:3kg','{"label":"Live Broiler Chicken (weighed at farm) · Large · 3 Kg","price":10500}'),
('crm_default_follow_up',$template$Hi {name}, Greetings from Dignity AGRO Farms.

We’re checking in regarding our *Christmas Broiler Flash Sale!*

We currently have healthy broilers available at *₦12,000 – ₦15,000*, depending on size.

Also, you can earn a FREE whole chicken by referring up to 10 people who make purchases from us!

Do you have any orders to make, or would you like to refer someone? We’ll be happy to serve you.

Thank you for choosing Dignity AGRO Farms!$template$)
ON CONFLICT (key) DO NOTHING;

-- The same action ID may be retried after a lost response.
CREATE FUNCTION public.record_lead_activity(activity_id uuid, target_id uuid, channel text,
 summary text, body text, actor text, mark_contacted boolean)
RETURNS void LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 INSERT INTO crm_lead_activities(id,lead_id,activity_type,message_summary,content,sent_by)
 VALUES(activity_id,target_id,channel,summary,body,actor) ON CONFLICT(id) DO NOTHING;
 IF FOUND AND mark_contacted THEN
   UPDATE crm_leads SET status='Contacted',updated_at=now() WHERE id=target_id AND status='New Lead';
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.record_lead_activity(uuid,uuid,text,text,text,text,boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_lead_activity(uuid,uuid,text,text,text,text,boolean) TO service_role;
