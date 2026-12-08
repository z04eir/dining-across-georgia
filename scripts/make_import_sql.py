"""Turns the reviews exported from the old Claude artifact into SQL for Supabase.
Usage: python3 scripts/make_import_sql.py > supabase/import_reviews.sql
Photos live in the repo at migrated/<photo id>.jpg and are served with the site."""
import json, pathlib

src = pathlib.Path(__file__).with_name("reviews-from-artifact.json")
visits = json.loads(src.read_text())

def q(s):
    return "'" + str(s or "").replace("'", "''") + "'"

def arr(xs):
    return "array[" + ",".join(q(f"migrated/{x}.jpg") for x in xs) + "]::text[]" if xs else "'{}'::text[]"

rows = []
for key, v in sorted(visits.items()):
    date = q(v["date"]) + "::date" if v.get("date") else "null"
    rows.append(f"  (public.site_owner(), {q(key)}, {q(v['cid'])}, {date}, {int(v['rating'])}, "
                f"{q(v.get('text'))}, {q(v.get('fav'))}, {q(v.get('also'))}, {arr(v.get('photos', []))})")

print("-- Imports Zoheir's reviews from the old artifact. Run AFTER set_owner.sql. Safe to re-run.")
print("do $$ begin if public.site_owner() is null then raise exception 'Run set_owner.sql first'; end if; end $$;")
print("insert into public.visits (user_id, spot_key, cid, visit_date, rating, review, fav, also, photos) values")
print(",\n".join(rows))
print("on conflict (user_id, spot_key) do update set cid = excluded.cid, visit_date = excluded.visit_date,")
print("  rating = excluded.rating, review = excluded.review, fav = excluded.fav, also = excluded.also, photos = excluded.photos;")
print(f"-- {len(rows)} visits")
