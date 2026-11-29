/* SMART KBU shared backend. Publishable keys are designed for browser use; RLS protects data. */
(function (g) {
  "use strict";
  var cfg = g.SMARTKBU_SUPABASE_CONFIG;
  if (!cfg || !g.supabase || !g.supabase.createClient) {
    console.error("[SMART KBU] Supabase client library/config is unavailable.");
    return;
  }
  g.SMARTKBUSupa = g.supabase.createClient(cfg.url, cfg.publishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    realtime: { params: { eventsPerSecond: 10 } }
  });
})(window);
