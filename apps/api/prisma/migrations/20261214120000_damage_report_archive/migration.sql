-- Admins can archive a sent damage report: it leaves the lists (admins still find it under Archived), can still be
-- opened and moved on, and can be unarchived. The guard (damage_report_guard) leaves archivedAt free to change.
ALTER TABLE "DamageReport" ADD COLUMN     "archivedAt" TIMESTAMPTZ;

-- Only a sent report is archived: a draft is deleted instead.
ALTER TABLE "DamageReport" ADD CONSTRAINT damage_report_archived_only_sent
  CHECK ("archivedAt" IS NULL OR "status" <> 'DRAFT');
