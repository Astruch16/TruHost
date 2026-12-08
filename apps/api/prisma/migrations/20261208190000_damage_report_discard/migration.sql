-- An unsent damage report can be deleted from the app. The row stays (a report is never deleted, and neither are its
-- photos): it is marked discarded and left out of every list.
ALTER TABLE "DamageReport" ADD COLUMN     "discardedAt" TIMESTAMPTZ;

-- Only a draft can be discarded. A discarded one can't be sent either, since sending moves the status on.
ALTER TABLE "DamageReport" ADD CONSTRAINT damage_report_discarded_only_draft
  CHECK ("discardedAt" IS NULL OR "status" = 'DRAFT');

-- The guard as before, and: once discarded, a report stays discarded.
CREATE OR REPLACE FUNCTION damage_report_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'DamageReport % cannot be deleted', OLD.id USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW."propertyId" <> OLD."propertyId" OR NEW."reportedById" <> OLD."reportedById"
     OR NEW."cleanId" IS DISTINCT FROM OLD."cleanId" THEN
    RAISE EXCEPTION 'DamageReport % property, reporter and clean are fixed', OLD.id USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW."status" < OLD."status" THEN
    RAISE EXCEPTION 'DamageReport % status only moves forward', OLD.id USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD."discardedAt" IS NOT NULL AND NEW."discardedAt" IS DISTINCT FROM OLD."discardedAt" THEN
    RAISE EXCEPTION 'DamageReport % stays discarded', OLD.id USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD."status" <> 'DRAFT' AND (
       NEW.title IS DISTINCT FROM OLD.title
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.severity IS DISTINCT FROM OLD.severity
    OR NEW."discoveredOn" IS DISTINCT FROM OLD."discoveredOn"
    OR NEW."bookingId" IS DISTINCT FROM OLD."bookingId"
    OR NEW."roomId" IS DISTINCT FROM OLD."roomId"
    OR NEW."submittedAt" IS DISTINCT FROM OLD."submittedAt"
  ) THEN
    RAISE EXCEPTION 'DamageReport % details are locked once submitted', OLD.id USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
