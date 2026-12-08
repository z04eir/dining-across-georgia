// Site settings. The Supabase "anon public" key is meant to be public:
// the database rules (supabase/schema.sql) decide what anyone can read or change.
window.SITE = {
  SUPABASE_URL: "https://osnsojpuzmkicnchzgru.supabase.co",     // e.g. "https://abcdefgh.supabase.co"
  SUPABASE_ANON_KEY: "sb_publishable_8yUG5p2woyAtjPyQqlObjA_1z7rA4Yy",  // Supabase > Project Settings > API Keys > anon public
  GOOGLE_SIGN_IN: false,  // turn on once Google is set up in Supabase > Authentication > Sign In / Providers
  OWNER_NAME: "Zoheir"
};
