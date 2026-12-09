-- A resolved damage report can be deleted from the app too (by an admin). As for an unsent one, the row and its photos
-- stay: it is marked discarded and left out of every list. A report that is sent but not yet resolved can't be.
ALTER TABLE "DamageReport" DROP CONSTRAINT damage_report_discarded_only_draft;
ALTER TABLE "DamageReport" ADD CONSTRAINT damage_report_discarded_draft_or_resolved
  CHECK ("discardedAt" IS NULL OR "status" IN ('DRAFT', 'RESOLVED'));
