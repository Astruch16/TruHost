-- Supply alert bodies are Title Case ("Marked Empty", "25% Left (Restocked at 25%)"). New ones are written that way;
-- this brings the ones already stored into line. Data only, no schema change.
UPDATE "Notification"
SET body = regexp_replace(body, ' · marked empty$', ' · Marked Empty')
WHERE kind = 'SUPPLY_OUT' AND body LIKE '% · marked empty';

UPDATE "Notification"
SET body = regexp_replace(body, ' · (\d+)% left \(restocked at (\d+)%\)$', ' · \1% Left (Restocked at \2%)')
WHERE kind = 'SUPPLY_LOW' AND body LIKE '% left (restocked at %';
