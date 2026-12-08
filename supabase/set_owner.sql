-- Run this ONCE, right after Zoheir signs in to the live site for the first time
-- (and before any friend signs in). It makes the first account the site owner.
update public.site
set owner_id = (select id from auth.users order by created_at limit 1)
where id = 1 and owner_id is null;

select owner_id, (select email from auth.users where id = owner_id) as owner_email from public.site;
