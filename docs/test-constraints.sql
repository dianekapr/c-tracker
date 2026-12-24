\set ON_ERROR_STOP off
INSERT INTO "User"(id,email,"passwordHash","updatedAt") VALUES ('00000000-0000-0000-0000-000000000001','t@example.test','x',now());
INSERT INTO "Category"(id,slug,name) VALUES ('00000000-0000-0000-0000-000000000002','photocard','Photocard');
INSERT INTO "Group"(id,"userId",name,"updatedAt") VALUES
 ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-000000000001','Test A',now()),
 ('00000000-0000-0000-0000-0000000000b1','00000000-0000-0000-0000-000000000001','Test B',now());
INSERT INTO "Member"(id,"groupId",name) VALUES ('00000000-0000-0000-0000-0000000000b2','00000000-0000-0000-0000-0000000000b1','M');
\echo 'T1 unit item with no member: expect success'
INSERT INTO "CollectionItem"(id,"userId","catalogNo","categoryId","groupId",name,"updatedAt") VALUES ('00000000-0000-0000-0000-0000000000c1','00000000-0000-0000-0000-000000000001',1,'00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-0000000000a1','unit',now());
\echo 'T2 member of another group: expect error'
UPDATE "CollectionItem" SET "memberId"='00000000-0000-0000-0000-0000000000b2';
INSERT INTO "Purchase"(id,"itemId","purchasedOn","updatedAt") VALUES ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000c1','2026-01-01',now());
\echo 'T3 KRW price at 11.5: expect success'
INSERT INTO "PurchaseCost" VALUES (gen_random_uuid(),'00000000-0000-0000-0000-0000000000d1','ITEM',null,15000,'KRW',11.5,'RATE',172500);
\echo 'T4 wrong conversion: expect error'
INSERT INTO "PurchaseCost" VALUES (gen_random_uuid(),'00000000-0000-0000-0000-0000000000d1','SHIPPING',null,100,'USD',16000,'RATE',5);
\echo 'T5 second ITEM line: expect error'
INSERT INTO "PurchaseCost" VALUES (gen_random_uuid(),'00000000-0000-0000-0000-0000000000d1','ITEM',null,1,'IDR',1,'RATE',1);
\echo 'T6 listing only: expect zero rows'
INSERT INTO "MarketObservation"(id,"itemId",type,status,price,currency,"fxRate","fxBasis","priceIdr","observedOn",source,"updatedAt") VALUES (gen_random_uuid(),'00000000-0000-0000-0000-0000000000c1','LISTING','ACTIVE',900000,'IDR',1,'RATE',900000,'2026-12-01','test',now());
SELECT * FROM item_valuation('00000000-0000-0000-0000-000000000001','2026-12-24');
\echo 'T7 old sale only: expect STALE 100000'
INSERT INTO "MarketObservation"(id,"itemId",type,status,price,currency,"fxRate","fxBasis","priceIdr","observedOn",source,"updatedAt") VALUES (gen_random_uuid(),'00000000-0000-0000-0000-0000000000c1','SALE','SOLD',100000,'IDR',1,'RATE',100000,'2026-08-01','test',now());
SELECT value_idr,confidence,sample_size FROM item_valuation('00000000-0000-0000-0000-000000000001','2026-12-24');
\echo 'T8 two recent sales: expect LOW 250000, old sale ignored'
INSERT INTO "MarketObservation"(id,"itemId",type,status,price,currency,"fxRate","fxBasis","priceIdr","observedOn",source,"updatedAt") SELECT gen_random_uuid(),'00000000-0000-0000-0000-0000000000c1','SALE','SOLD',p,'IDR',1,'RATE',p,'2026-12-10','test',now() FROM unnest(array[200000,300000]) p;
SELECT value_idr,confidence,sample_size FROM item_valuation('00000000-0000-0000-0000-000000000001','2026-12-24');
