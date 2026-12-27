-- Groups, members and eras become one catalog shared by every account.
-- Duplicates are merged into the oldest entry. Everything runs in one
-- transaction: any failed check leaves the database as it was.
BEGIN;

-- Two names are the same when they differ only by capitals or spacing.
CREATE FUNCTION catalog_key(name text) RETURNS text LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT lower(btrim(regexp_replace(normalize(name, NFC), '\s+', ' ', 'g')))
$$;

-- The audit record of what was merged and which rows were moved.
CREATE TABLE "CatalogMerge" (
  "oldId" uuid PRIMARY KEY,
  kind text NOT NULL,
  "canonicalId" uuid NOT NULL,
  "oldName" text NOT NULL,
  "oldGroupId" uuid,
  "oldCreatedById" uuid,
  "oldMbid" uuid,
  "mergedAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE TABLE "CatalogMergeRef" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tableName" text NOT NULL,
  "rowId" uuid NOT NULL,
  "oldGroupId" uuid NOT NULL,
  "oldMemberId" uuid,
  "oldEraId" uuid,
  "mergedAt" timestamptz(3) NOT NULL DEFAULT now()
);

-- Who added an entry. Only that account may rename or delete it.
ALTER TABLE "Group" DROP CONSTRAINT "Group_userId_fkey";
DROP INDEX "Group_userId_name_key";
ALTER TABLE "Group" RENAME COLUMN "userId" TO "createdById";
ALTER TABLE "Group" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "Member" ADD COLUMN "createdById" uuid;
ALTER TABLE "Era" ADD COLUMN "createdById" uuid;
UPDATE "Member" m SET "createdById" = g."createdById" FROM "Group" g WHERE g.id = m."groupId";
UPDATE "Era" e SET "createdById" = g."createdById" FROM "Group" g WHERE g.id = e."groupId";
DROP INDEX "Member_groupId_name_key";
DROP INDEX "Era_groupId_name_key";

-- Nothing is removed along with something else any more.
ALTER TABLE "Member" DROP CONSTRAINT "Member_groupId_fkey",
  ADD CONSTRAINT "Member_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE "Era" DROP CONSTRAINT "Era_groupId_fkey",
  ADD CONSTRAINT "Era_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE "Era" DROP CONSTRAINT "Era_memberId_fkey",
  ADD CONSTRAINT "Era_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"(id) ON UPDATE CASCADE ON DELETE RESTRICT;

-- An item's group no longer has to be its owner's. Member and era must still fit.
CREATE OR REPLACE FUNCTION check_group_match() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."memberId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Member" WHERE id = NEW."memberId" AND "groupId" = NEW."groupId") THEN
    RAISE EXCEPTION 'member does not belong to group' USING ERRCODE = 'check_violation';
  END IF;
  IF TG_TABLE_NAME = 'CollectionItem' THEN
    IF NEW."eraId" IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM "Era" WHERE id = NEW."eraId" AND "groupId" = NEW."groupId") THEN
      RAISE EXCEPTION 'era does not belong to group' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- What every personal record points at, by name, to compare afterwards.
CREATE TEMP TABLE before_refs ON COMMIT DROP AS
  SELECT 'CollectionItem' AS "tableName", i.id, i."userId", catalog_key(g.name) AS grp,
    catalog_key(m.name) AS member, catalog_key(e.name) AS era
  FROM "CollectionItem" i JOIN "Group" g ON g.id = i."groupId"
  LEFT JOIN "Member" m ON m.id = i."memberId" LEFT JOIN "Era" e ON e.id = i."eraId"
  UNION ALL
  SELECT 'WishlistItem', w.id, w."userId", catalog_key(g.name), catalog_key(m.name), NULL
  FROM "WishlistItem" w JOIN "Group" g ON g.id = w."groupId" LEFT JOIN "Member" m ON m.id = w."memberId";

-- Groups: the oldest of each name stays.
CREATE TEMP TABLE group_map ON COMMIT DROP AS
  SELECT id AS old, first_value(id) OVER (PARTITION BY catalog_key(name) ORDER BY "createdAt", id) AS new
  FROM "Group";

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "Group" GROUP BY catalog_key(name) HAVING count(DISTINCT mbid) > 1) THEN
    RAISE EXCEPTION 'Two groups share a name but are different artists. Rename one first.';
  END IF;
END $$;

-- Members: one per name in each surviving group, preferring one already in it.
CREATE TEMP TABLE member_map ON COMMIT DROP AS
  SELECT m.id AS old, gm.new AS "groupId",
    first_value(m.id) OVER (PARTITION BY gm.new, catalog_key(m.name) ORDER BY (m."groupId" = gm.new) DESC, m.id) AS new
  FROM "Member" m JOIN group_map gm ON gm.old = m."groupId";

CREATE TEMP TABLE era_map ON COMMIT DROP AS
  SELECT e.id AS old, gm.new AS "groupId",
    first_value(e.id) OVER (PARTITION BY gm.new, catalog_key(e.name) ORDER BY (e."groupId" = gm.new) DESC, e.id) AS new
  FROM "Era" e JOIN group_map gm ON gm.old = e."groupId";

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM member_map mm JOIN "Member" m ON m.id = mm.old
             GROUP BY mm.new HAVING count(DISTINCT m.mbid) > 1) THEN
    RAISE EXCEPTION 'Two members share a name but are different artists. Rename one first.';
  END IF;
  IF EXISTS (SELECT 1 FROM era_map em JOIN "Era" e ON e.id = em.old
             LEFT JOIN member_map mm ON mm.old = e."memberId"
             GROUP BY em.new HAVING count(DISTINCT coalesce(mm.new::text, '')) > 1) THEN
    RAISE EXCEPTION 'Two eras share a title but belong to different members. Rename one first.';
  END IF;
END $$;

INSERT INTO "CatalogMerge" (kind, "oldId", "canonicalId", "oldName", "oldGroupId", "oldCreatedById", "oldMbid")
  SELECT 'group', g.id, gm.new, g.name, NULL, g."createdById", g.mbid
  FROM group_map gm JOIN "Group" g ON g.id = gm.old WHERE gm.old <> gm.new
  UNION ALL
  SELECT 'member', m.id, mm.new, m.name, m."groupId", m."createdById", m.mbid
  FROM member_map mm JOIN "Member" m ON m.id = mm.old WHERE mm.old <> mm.new
  UNION ALL
  SELECT 'era', e.id, em.new, e.name, e."groupId", e."createdById", NULL
  FROM era_map em JOIN "Era" e ON e.id = em.old WHERE em.old <> em.new;

-- A directory match on a duplicate is kept, with the directory's spelling.
UPDATE "Member" k SET mbid = d.mbid, name = d.name
  FROM member_map mm JOIN "Member" d ON d.id = mm.old
  WHERE k.id = mm.new AND k.mbid IS NULL AND d.mbid IS NOT NULL;
UPDATE "Group" k SET mbid = d.mbid, name = d.name
  FROM group_map gm JOIN "Group" d ON d.id = gm.old
  WHERE k.id = gm.new AND k.mbid IS NULL AND d.mbid IS NOT NULL;
UPDATE "Group" k SET "isSoloist" = true
  FROM group_map gm JOIN "Group" d ON d.id = gm.old WHERE k.id = gm.new AND d."isSoloist";

-- Move members, then eras, then the records that point at them.
INSERT INTO "CatalogMergeRef" ("tableName", "rowId", "oldGroupId")
  SELECT 'Member', m.id, m."groupId" FROM member_map mm JOIN "Member" m ON m.id = mm.old
  WHERE mm.old = mm.new AND m."groupId" <> mm."groupId";
UPDATE "Member" m SET "groupId" = mm."groupId" FROM member_map mm
  WHERE m.id = mm.old AND mm.old = mm.new AND m."groupId" <> mm."groupId";

INSERT INTO "CatalogMergeRef" ("tableName", "rowId", "oldGroupId", "oldMemberId")
  SELECT 'Era', e.id, e."groupId", e."memberId" FROM era_map em JOIN "Era" e ON e.id = em.old
  WHERE em.old = em.new AND (e."groupId" <> em."groupId"
    OR e."memberId" IN (SELECT old FROM member_map WHERE old <> new));
UPDATE "Era" e SET "groupId" = em."groupId",
    "memberId" = (SELECT new FROM member_map WHERE old = e."memberId")
  FROM era_map em WHERE e.id = em.old AND em.old = em.new;

INSERT INTO "CatalogMergeRef" ("tableName", "rowId", "oldGroupId", "oldMemberId", "oldEraId")
  SELECT 'CollectionItem', i.id, i."groupId", i."memberId", i."eraId" FROM "CollectionItem" i
  WHERE i."groupId" IN (SELECT old FROM group_map WHERE old <> new)
    OR i."memberId" IN (SELECT old FROM member_map WHERE old <> new)
    OR i."eraId" IN (SELECT old FROM era_map WHERE old <> new)
  UNION ALL
  SELECT 'WishlistItem', w.id, w."groupId", w."memberId", NULL FROM "WishlistItem" w
  WHERE w."groupId" IN (SELECT old FROM group_map WHERE old <> new)
    OR w."memberId" IN (SELECT old FROM member_map WHERE old <> new);

UPDATE "CollectionItem" i SET
    "groupId" = (SELECT new FROM group_map WHERE old = i."groupId"),
    "memberId" = (SELECT new FROM member_map WHERE old = i."memberId"),
    "eraId" = (SELECT new FROM era_map WHERE old = i."eraId")
  WHERE i.id IN (SELECT "rowId" FROM "CatalogMergeRef" WHERE "tableName" = 'CollectionItem');
UPDATE "WishlistItem" w SET
    "groupId" = (SELECT new FROM group_map WHERE old = w."groupId"),
    "memberId" = (SELECT new FROM member_map WHERE old = w."memberId")
  WHERE w.id IN (SELECT "rowId" FROM "CatalogMergeRef" WHERE "tableName" = 'WishlistItem');

-- Every record must still name the same group, member and era, for the same owner.
DO $$
DECLARE wrong int;
BEGIN
  SELECT count(*) INTO wrong FROM (
    SELECT * FROM before_refs
    EXCEPT
    (SELECT 'CollectionItem', i.id, i."userId", catalog_key(g.name), catalog_key(m.name), catalog_key(e.name)
     FROM "CollectionItem" i JOIN "Group" g ON g.id = i."groupId"
     LEFT JOIN "Member" m ON m.id = i."memberId" LEFT JOIN "Era" e ON e.id = i."eraId"
     UNION ALL
     SELECT 'WishlistItem', w.id, w."userId", catalog_key(g.name), catalog_key(m.name), NULL
     FROM "WishlistItem" w JOIN "Group" g ON g.id = w."groupId" LEFT JOIN "Member" m ON m.id = w."memberId")
  ) missing;
  IF wrong > 0 THEN RAISE EXCEPTION '% records would change what they point at', wrong; END IF;
END $$;

-- Old entries go last. RESTRICT refuses if anything still points at one.
DELETE FROM "Era" WHERE id IN (SELECT old FROM era_map WHERE old <> new);
DELETE FROM "Member" WHERE id IN (SELECT old FROM member_map WHERE old <> new);
DELETE FROM "Group" WHERE id IN (SELECT old FROM group_map WHERE old <> new);

-- Stored names lose stray spaces, and the database refuses duplicates from now on.
UPDATE "Group" SET name = btrim(regexp_replace(name, '\s+', ' ', 'g')) WHERE name <> btrim(regexp_replace(name, '\s+', ' ', 'g'));
UPDATE "Member" SET name = btrim(regexp_replace(name, '\s+', ' ', 'g')) WHERE name <> btrim(regexp_replace(name, '\s+', ' ', 'g'));
UPDATE "Era" SET name = btrim(regexp_replace(name, '\s+', ' ', 'g')) WHERE name <> btrim(regexp_replace(name, '\s+', ' ', 'g'));
CREATE UNIQUE INDEX catalog_group_name ON "Group" (catalog_key(name));
CREATE UNIQUE INDEX catalog_member_name ON "Member" ("groupId", catalog_key(name));
CREATE UNIQUE INDEX catalog_era_name ON "Era" ("groupId", catalog_key(name));

-- A removed account leaves its entries behind for everyone else.
ALTER TABLE "Group" ADD CONSTRAINT "Group_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE "Member" ADD CONSTRAINT "Member_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE SET NULL;
ALTER TABLE "Era" ADD CONSTRAINT "Era_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE SET NULL;

COMMIT;
