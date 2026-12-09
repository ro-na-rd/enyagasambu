-- Point every customer-facing contact channel at the single E-Nyagasambu number.
-- Only rows still holding a retired number are rewritten, so re-running is a no-op
-- and a number set deliberately through the admin UI is left alone.

UPDATE site_content
SET content = '+250 781 687 719'
WHERE content_key = 'support.phone'
  AND content IN ('+250 781 987 716', '+250 788 300 003', '0788 300 003');

UPDATE site_content
SET content = '0781687719'
WHERE content_key = 'footer.phone'
  AND content IN ('0781987716', '0788 300 003', '+250 788 300 003');
