-- Deterministic synthetic learner data. Password hashes are unused placeholders;
-- the dev-session endpoint is local-only and intentionally has no real login flow.
INSERT INTO app_users(id,email,password_hash,role,display_name) VALUES
('00000000-0000-4000-8000-000000000001','dispatch@example.test','not-a-login-hash','dispatcher','Demo Dispatcher'),
('00000000-0000-4000-8000-000000000002','driver@example.test','not-a-login-hash','driver','Demo Driver'),
('00000000-0000-4000-8000-000000000003','warehouse@example.test','not-a-login-hash','warehouse_operator','Demo Warehouse'),
('00000000-0000-4000-8000-000000000004','customer@example.test','not-a-login-hash','customer','Demo Customer'),
('00000000-0000-4000-8000-000000000005','fleet@example.test','not-a-login-hash','fleet_admin','Demo Fleet Admin')
ON CONFLICT (id) DO NOTHING;
INSERT INTO vehicles(id,registration,capacity_kg) VALUES
('10000000-0000-4000-8000-000000000001','KA-01-DEMO-01',1200),
('10000000-0000-4000-8000-000000000002','KA-01-DEMO-02',800)
ON CONFLICT (id) DO NOTHING;
INSERT INTO routes(id,vehicle_id,driver_id,service_date,status) VALUES
('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',CURRENT_DATE,'active'),
('30000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002',CURRENT_DATE + 1,'planned')
ON CONFLICT (id) DO NOTHING;
INSERT INTO route_stops(id,route_id,shipment_id,sequence) VALUES
('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',1),
('40000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003',1)
ON CONFLICT (id) DO NOTHING;
INSERT INTO shipment_events(shipment_id,event_key,status,occurred_at,idempotency_key,source) VALUES
('20000000-0000-4000-8000-000000000001','seed-event-1','in_transit',now()-interval '35 minutes','seed-event-1','seed'),
('20000000-0000-4000-8000-000000000002','seed-event-2','delivered',now()-interval '2 hours','seed-event-2','seed'),
('20000000-0000-4000-8000-000000000003','seed-event-3','assigned',now()-interval '15 minutes','seed-event-3','seed')
ON CONFLICT (idempotency_key) DO NOTHING;
INSERT INTO shipments(id,tracking_code,customer_id,status,origin,destination,weight_kg,delivery_before) VALUES
('20000000-0000-4000-8000-000000000001','RS-DEMO-1001','00000000-0000-4000-8000-000000000004','in_transit','{"label":"Indiranagar Hub","latitude":12.9784,"longitude":77.6408}','{"label":"Whitefield","latitude":12.9698,"longitude":77.7500}',45,now()+interval '4 hours'),
('20000000-0000-4000-8000-000000000002','RS-DEMO-1002','00000000-0000-4000-8000-000000000004','delivered','{"label":"Peenya Depot","latitude":13.0285,"longitude":77.5197}','{"label":"Malleshwaram","latitude":13.0031,"longitude":77.5643}',18,now()+interval '1 day'),
('20000000-0000-4000-8000-000000000003','RS-DEMO-1003','00000000-0000-4000-8000-000000000004','assigned','{"label":"Electronic City","latitude":12.8452,"longitude":77.6602}','{"label":"HSR Layout","latitude":12.9116,"longitude":77.6389}',27,now()+interval '5 hours')
ON CONFLICT (id) DO NOTHING;
