-- VY CERTIFY — Row Level Security (RLS) hardening for Supabase public schema
-- Run this after `npm run db:push` (or in Supabase SQL Editor)

ALTER TABLE IF EXISTS public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.certificate_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.website_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.job_applications ENABLE ROW LEVEL SECURITY;

-- Note: With RLS enabled and no permissive anon/authenticated policies,
-- direct PostgREST Data API access is blocked by default while the Express
-- backend (using Postgres DATABASE_URL) retains controlled, rate-limited access.
