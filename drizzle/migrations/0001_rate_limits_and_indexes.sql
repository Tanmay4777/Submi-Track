CREATE TABLE public.rate_limits (
  user_id uuid NOT NULL,
  bucket text NOT NULL,
  window_start timestamptz NOT NULL,
  hits integer NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, bucket, window_start)
);
GRANT ALL ON public.rate_limits TO service_role;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.check_rate_limit(_bucket text, _max integer, _window_seconds integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _win timestamptz;
  _hits integer;
BEGIN
  IF _uid IS NULL THEN RETURN false; END IF;
  IF _max < 1 OR _window_seconds < 1 OR length(_bucket) > 64 THEN RETURN false; END IF;
  _win := to_timestamp(floor(extract(epoch FROM now()) / _window_seconds) * _window_seconds);
  INSERT INTO public.rate_limits (user_id, bucket, window_start, hits)
  VALUES (_uid, _bucket, _win, 1)
  ON CONFLICT (user_id, bucket, window_start) DO UPDATE SET hits = rate_limits.hits + 1
  RETURNING hits INTO _hits;
  DELETE FROM public.rate_limits WHERE user_id = _uid AND window_start < now() - interval '1 day';
  RETURN _hits <= _max;
END;
$$;
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO authenticated;

CREATE INDEX IF NOT EXISTS assignments_status_deadline_idx ON public.assignments (status, deadline);
CREATE INDEX IF NOT EXISTS assignments_created_idx ON public.assignments (created_at DESC);
CREATE INDEX IF NOT EXISTS submissions_status_idx ON public.submissions (status);
CREATE INDEX IF NOT EXISTS submissions_submitted_idx ON public.submissions (submitted_at DESC);
CREATE INDEX IF NOT EXISTS submissions_student_assignment_idx ON public.submissions (student_id, assignment_id);
CREATE INDEX IF NOT EXISTS user_roles_role_idx ON public.user_roles (role);
CREATE INDEX IF NOT EXISTS doubt_replies_parent_idx ON public.doubt_replies (parent_id);
CREATE INDEX IF NOT EXISTS doubts_search_trgm_idx ON public.doubts USING gin (to_tsvector('english', title));