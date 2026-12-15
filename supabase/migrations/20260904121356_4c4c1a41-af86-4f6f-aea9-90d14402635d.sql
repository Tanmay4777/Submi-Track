CREATE OR REPLACE FUNCTION public.can_read_submission_object(_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  parts text[] := string_to_array(_name, '/');
  owner_id uuid;
  assignment uuid;
BEGIN
  IF array_length(parts, 1) < 2 THEN RETURN false; END IF;
  BEGIN
    owner_id := parts[1]::uuid;
    assignment := parts[2]::uuid;
  EXCEPTION WHEN others THEN
    RETURN false;
  END;
  IF owner_id = auth.uid() THEN RETURN true; END IF;
  IF public.has_role(auth.uid(), 'admin') THEN RETURN true; END IF;
  RETURN EXISTS (
    SELECT 1 FROM public.assignments a
    WHERE a.id = assignment AND a.teacher_id = auth.uid()
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION public.can_read_submission_object(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_read_submission_object(text) TO authenticated, service_role;

CREATE POLICY "submissions_files_insert_own"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'submissions' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "submissions_files_update_own"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'submissions' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'submissions' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "submissions_files_delete_own"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'submissions' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "submissions_files_select_allowed"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'submissions' AND public.can_read_submission_object(name));

CREATE TABLE public.submission_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  assignment_id uuid NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt integer NOT NULL DEFAULT 1,
  note text NOT NULL DEFAULT '',
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  was_late boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.submission_history TO authenticated;
GRANT ALL ON public.submission_history TO service_role;

ALTER TABLE public.submission_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "submission_history_insert_own"
ON public.submission_history FOR INSERT TO authenticated
WITH CHECK (student_id = auth.uid());

CREATE POLICY "submission_history_select"
ON public.submission_history FOR SELECT TO authenticated
USING (
  student_id = auth.uid()
  OR public.has_role(auth.uid(), 'admin')
  OR EXISTS (SELECT 1 FROM public.assignments a WHERE a.id = submission_history.assignment_id AND a.teacher_id = auth.uid())
);

CREATE INDEX idx_submission_history_submission ON public.submission_history(submission_id, created_at DESC);
CREATE INDEX idx_submission_history_assignment ON public.submission_history(assignment_id);