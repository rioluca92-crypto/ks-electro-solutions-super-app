// Public browser configuration for the NEW KS Electro Solutions Supabase project.
// Publishable keys are intended for client-side use. Protect data with RLS and server-side validation.
window.KS_SUPABASE_URL = "https://xlodacpvvbyqrfgaalbm.supabase.co";
window.KS_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_Z9t9AQWfSkUmjpQmV0DMAQ_DfcT9jPX";

if (window.supabase?.createClient) {
  window.ksSupabase = window.supabase.createClient(
    window.KS_SUPABASE_URL,
    window.KS_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }
  );
} else {
  console.error("Supabase JS failed to load. Check the network connection and CDN availability.");
}
