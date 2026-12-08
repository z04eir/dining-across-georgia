# the world is my oyster and i am gonna eat it (in georgia)

Zoheir's map of the most authentic international restaurants around metro Atlanta and Athens.
Zoheir's reviews are a public food blog. Friends can sign in (Google or an email link) and keep
their own private food passport against the same restaurant list.

## How it's built

- A plain static website (`index.html`, `styles.css`, `app.js`), no build step. Hosted on Vercel.
- `data.js` is the restaurant list. Only Zoheir changes it, by editing this file in GitHub (or asking Claude to).
- `world.json` is the world map shape.
- Supabase stores sign-ins, visits and photos. `config.js` holds the Supabase address and public key.

## Who can see what

| | Signed out | Friend | Zoheir |
|---|---|---|---|
| Map, restaurants, halal filter | ✓ | ✓ | ✓ |
| Zoheir's reviews and photos | read | read | read and edit |
| A friend's visits and photos | – | only their own | – |

These rules live in the database itself (`supabase/schema.sql`), not just in the page.

## One-time setup

1. In Supabase, open **SQL Editor**, paste `supabase/schema.sql` and click **Run**.
2. Put the Supabase project URL and anon public key in `config.js`.
3. In Supabase > Authentication > URL Configuration, set the Site URL to the Vercel address and add it under Redirect URLs.
4. Zoheir signs in on the live site first, then runs `supabase/set_owner.sql`.
5. Run `supabase/import_reviews.sql`. Photos from the old map live in `migrated/` and are served with the site.

## Restaurant list format (`data.js`)

Each country: `id` (the map's ISO number), `c` name, `reg` region, `dishes`, `spots`, optional `regions` tabs.
Each spot: `n` name, `a` area, `z` zone, `p` price 1–3, `d` what to order, `why`, `s` source, `g` [Google rating, reviews],
`h` 1 = halal, 2 = partly halal. A visit is tied to a spot by country id + the spot's name, so renaming a spot
detaches its reviews.
