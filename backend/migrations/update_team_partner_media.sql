-- Team photos and partner logos are uploaded by admins through object storage.
-- Clear legacy bundled asset paths so public pages fall back to initials
-- instead of requesting files that are no longer shipped with the frontend.
UPDATE team_members
SET photo_url = NULL
WHERE photo_url LIKE '/assets/members/%'
   OR photo_url LIKE '/profiles/%';

UPDATE partners
SET logo_url = NULL
WHERE logo_url LIKE '/partners/%';
