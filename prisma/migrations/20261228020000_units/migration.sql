-- Sub-units become children of a group, with members taken from that group.
-- Typed unit names are turned into units. One transaction: a failed check
-- leaves the database as it was.
BEGIN;

CREATE TABLE "Unit" (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "groupId" uuid NOT NULL REFERENCES "Group"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  name text NOT NULL,
  mbid uuid,
  "createdById" uuid REFERENCES "User"(id) ON UPDATE CASCADE ON DELETE SET NULL,
  "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX "Unit_id_groupId_key" ON "Unit" (id, "groupId");
CREATE UNIQUE INDEX catalog_unit_name ON "Unit" ("groupId", catalog_key(name));

CREATE TABLE "UnitMember" (
  "unitId" uuid NOT NULL REFERENCES "Unit"(id) ON UPDATE CASCADE ON DELETE CASCADE,
  "memberId" uuid NOT NULL REFERENCES "Member"(id) ON UPDATE CASCADE ON DELETE RESTRICT,
  PRIMARY KEY ("unitId", "memberId")
);

ALTER TABLE "CollectionItem" ADD COLUMN "unitId" uuid
  REFERENCES "Unit"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE "WishlistItem" ADD COLUMN "unitId" uuid
  REFERENCES "Unit"(id) ON UPDATE CASCADE ON DELETE RESTRICT;
ALTER TABLE "Era" ADD COLUMN "unitId" uuid
  REFERENCES "Unit"(id) ON UPDATE CASCADE ON DELETE RESTRICT;

INSERT INTO "Unit" ("groupId", name, "createdById")
  SELECT DISTINCT ON ("groupId", catalog_key("unitName")) "groupId", btrim("unitName"), "userId"
  FROM "CollectionItem" WHERE btrim("unitName") <> ''
  ORDER BY "groupId", catalog_key("unitName"), "createdAt";
UPDATE "CollectionItem" i SET "unitId" = u.id FROM "Unit" u
  WHERE u."groupId" = i."groupId" AND catalog_key(u.name) = catalog_key(i."unitName");

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM "CollectionItem" WHERE btrim("unitName") <> '' AND "unitId" IS NULL) THEN
    RAISE EXCEPTION 'a unit name was not carried over';
  END IF;
END $$;
ALTER TABLE "CollectionItem" DROP COLUMN "unitName";

-- A unit's members, and anything filed under a unit, stay inside its group.
CREATE FUNCTION check_unit_member() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "Unit" u JOIN "Member" m ON m."groupId" = u."groupId"
    WHERE u.id = NEW."unitId" AND m.id = NEW."memberId") THEN
    RAISE EXCEPTION 'member does not belong to group' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER unit_member_match BEFORE INSERT OR UPDATE ON "UnitMember"
  FOR EACH ROW EXECUTE FUNCTION check_unit_member();

CREATE FUNCTION check_unit_group() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW."unitId" IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM "Unit" WHERE id = NEW."unitId" AND "groupId" = NEW."groupId") THEN
    RAISE EXCEPTION 'unit does not belong to group' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER item_unit_match BEFORE INSERT OR UPDATE ON "CollectionItem"
  FOR EACH ROW EXECUTE FUNCTION check_unit_group();
CREATE TRIGGER wishlist_unit_match BEFORE INSERT OR UPDATE ON "WishlistItem"
  FOR EACH ROW EXECUTE FUNCTION check_unit_group();
CREATE TRIGGER era_unit_match BEFORE INSERT OR UPDATE ON "Era"
  FOR EACH ROW EXECUTE FUNCTION check_unit_group();

COMMIT;
