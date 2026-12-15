
-- ============ preferences ============
CREATE TABLE public.notification_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  assignments boolean NOT NULL DEFAULT true,
  deadlines boolean NOT NULL DEFAULT true,
  submissions boolean NOT NULL DEFAULT true,
  grading boolean NOT NULL DEFAULT true,
  community boolean NOT NULL DEFAULT true,
  announcements boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
CREATE POLICY notification_preferences_select ON public.notification_preferences
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notification_preferences_insert ON public.notification_preferences
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY notification_preferences_update ON public.notification_preferences
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER update_notification_preferences_updated_at BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ notifications ============
CREATE TYPE public.notification_category AS ENUM
  ('assignments', 'deadlines', 'submissions', 'grading', 'community', 'announcements');

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category public.notification_category NOT NULL,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  entity_id uuid,
  dedupe_key text UNIQUE,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
CREATE POLICY notifications_select_own ON public.notifications
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY notifications_update_own ON public.notifications
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_delete_own ON public.notifications
  FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE INDEX notifications_user_created_idx ON public.notifications (user_id, created_at DESC);
CREATE INDEX notifications_user_unread_idx ON public.notifications (user_id) WHERE read_at IS NULL;

-- ============ background jobs ============
CREATE TABLE public.background_jobs (
  key text PRIMARY KEY,
  locked_until timestamptz,
  paused boolean NOT NULL DEFAULT false,
  pause_reason text,
  last_run_at timestamptz,
  last_error text,
  runs integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.background_jobs TO service_role;
ALTER TABLE public.background_jobs ENABLE ROW LEVEL SECURITY;
INSERT INTO public.background_jobs (key) VALUES ('deadline-reminders');

-- ============ emit helper ============
CREATE OR REPLACE FUNCTION public.emit_notification(
  _user_id uuid,
  _category public.notification_category,
  _type text,
  _title text,
  _body text,
  _link text,
  _entity_id uuid,
  _dedupe_key text
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  allowed boolean := true;
BEGIN
  IF _user_id IS NULL THEN RETURN; END IF;

  SELECT CASE _category
    WHEN 'assignments' THEN p.assignments
    WHEN 'deadlines' THEN p.deadlines
    WHEN 'submissions' THEN p.submissions
    WHEN 'grading' THEN p.grading
    WHEN 'community' THEN p.community
    ELSE p.announcements
  END INTO allowed
  FROM public.notification_preferences p WHERE p.user_id = _user_id;

  IF allowed IS NULL THEN allowed := true; END IF;
  IF NOT allowed THEN RETURN; END IF;

  INSERT INTO public.notifications (user_id, category, type, title, body, link, entity_id, dedupe_key)
  VALUES (_user_id, _category, _type, _title, _body, _link, _entity_id, _dedupe_key)
  ON CONFLICT (dedupe_key) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.emit_notification(uuid, public.notification_category, text, text, text, text, uuid, text) FROM PUBLIC, anon, authenticated;

-- ============ assignment published ============
CREATE OR REPLACE FUNCTION public.notify_assignment_published()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  student record;
BEGIN
  IF NEW.status = 'published' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'published') THEN
    FOR student IN SELECT user_id FROM public.user_roles WHERE role = 'student' LOOP
      PERFORM public.emit_notification(
        student.user_id, 'assignments', 'assignment_published',
        'New assignment: ' || NEW.title,
        COALESCE(NULLIF(NEW.subject, ''), 'Coursework') || ' • ' ||
        CASE WHEN NEW.deadline IS NULL THEN 'No deadline'
             ELSE 'Due ' || to_char(NEW.deadline AT TIME ZONE 'UTC', 'DD Mon YYYY HH24:MI') || ' UTC' END,
        '/app/assignments', NEW.id,
        'assignment_published:' || NEW.id || ':' || student.user_id
      );
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_assignment_published_trg
  AFTER INSERT OR UPDATE OF status ON public.assignments
  FOR EACH ROW EXECUTE FUNCTION public.notify_assignment_published();

-- ============ submission received ============
CREATE OR REPLACE FUNCTION public.notify_submission_received()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a record;
  student_name text;
BEGIN
  SELECT id, title, teacher_id INTO a FROM public.assignments WHERE id = NEW.assignment_id;
  IF a IS NULL THEN RETURN NEW; END IF;
  SELECT COALESCE(NULLIF(full_name, ''), split_part(email, '@', 1)) INTO student_name
    FROM public.profiles WHERE id = NEW.student_id;

  PERFORM public.emit_notification(
    a.teacher_id, 'submissions', 'submission_received',
    'New submission for ' || a.title,
    COALESCE(student_name, 'A student') || ' submitted their work.',
    '/app/submissions', NEW.id,
    'submission_received:' || NEW.id || ':' || NEW.submitted_at
  );
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_submission_received_trg
  AFTER INSERT ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.notify_submission_received();

-- ============ graded / feedback ============
CREATE OR REPLACE FUNCTION public.notify_submission_graded()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  a record;
BEGIN
  SELECT title, total_marks INTO a FROM public.assignments WHERE id = NEW.assignment_id;

  IF NEW.grade IS NOT NULL AND NEW.grade IS DISTINCT FROM OLD.grade THEN
    PERFORM public.emit_notification(
      NEW.student_id, 'grading', 'submission_graded',
      'Your work was graded: ' || COALESCE(a.title, 'Assignment'),
      'You scored ' || NEW.grade || ' out of ' || COALESCE(a.total_marks, 100) || '.',
      '/app/submissions', NEW.id,
      'submission_graded:' || NEW.id || ':' || NEW.grade
    );
  END IF;

  IF COALESCE(NEW.feedback, '') <> '' AND NEW.feedback IS DISTINCT FROM OLD.feedback THEN
    PERFORM public.emit_notification(
      NEW.student_id, 'grading', 'submission_feedback',
      'New feedback on ' || COALESCE(a.title, 'your submission'),
      left(NEW.feedback, 160),
      '/app/submissions', NEW.id,
      'submission_feedback:' || NEW.id || ':' || md5(NEW.feedback)
    );
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_submission_graded_trg
  AFTER UPDATE ON public.submissions
  FOR EACH ROW EXECUTE FUNCTION public.notify_submission_graded();

-- ============ doubt reply ============
CREATE OR REPLACE FUNCTION public.notify_doubt_reply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d record;
  author_name text;
  parent_author uuid;
BEGIN
  SELECT id, title, author_id INTO d FROM public.doubts WHERE id = NEW.doubt_id;
  IF d IS NULL THEN RETURN NEW; END IF;
  SELECT COALESCE(NULLIF(full_name, ''), split_part(email, '@', 1)) INTO author_name
    FROM public.profiles WHERE id = NEW.author_id;

  IF d.author_id <> NEW.author_id THEN
    PERFORM public.emit_notification(
      d.author_id, 'community', 'doubt_reply',
      'New reply on "' || d.title || '"',
      COALESCE(author_name, 'Someone') || ': ' || left(NEW.body, 140),
      '/app/doubts', NEW.doubt_id,
      'doubt_reply:' || NEW.id
    );
  END IF;

  IF NEW.parent_id IS NOT NULL THEN
    SELECT author_id INTO parent_author FROM public.doubt_replies WHERE id = NEW.parent_id;
    IF parent_author IS NOT NULL AND parent_author <> NEW.author_id AND parent_author <> d.author_id THEN
      PERFORM public.emit_notification(
        parent_author, 'community', 'doubt_reply_thread',
        'Someone replied to your answer',
        COALESCE(author_name, 'Someone') || ': ' || left(NEW.body, 140),
        '/app/doubts', NEW.doubt_id,
        'doubt_reply_thread:' || NEW.id
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_doubt_reply_trg
  AFTER INSERT ON public.doubt_replies
  FOR EACH ROW EXECUTE FUNCTION public.notify_doubt_reply();

-- ============ accepted answer ============
CREATE OR REPLACE FUNCTION public.notify_answer_accepted()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  reply_author uuid;
BEGIN
  IF NEW.accepted_reply_id IS NOT NULL AND NEW.accepted_reply_id IS DISTINCT FROM OLD.accepted_reply_id THEN
    SELECT author_id INTO reply_author FROM public.doubt_replies WHERE id = NEW.accepted_reply_id;
    IF reply_author IS NOT NULL AND reply_author <> NEW.author_id THEN
      PERFORM public.emit_notification(
        reply_author, 'community', 'answer_accepted',
        'Your answer was accepted',
        'Your reply on "' || NEW.title || '" was marked as the accepted answer.',
        '/app/doubts', NEW.id,
        'answer_accepted:' || NEW.accepted_reply_id
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER notify_answer_accepted_trg
  AFTER UPDATE OF accepted_reply_id ON public.doubts
  FOR EACH ROW EXECUTE FUNCTION public.notify_answer_accepted();

-- ============ deadline reminder sweep (bounded, idempotent) ============
CREATE OR REPLACE FUNCTION public.run_deadline_reminders(_limit integer DEFAULT 200)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  job record;
  a record;
  student record;
  created integer := 0;
  scanned integer := 0;
  hours numeric;
BEGIN
  SELECT * INTO job FROM public.background_jobs WHERE key = 'deadline-reminders' FOR UPDATE SKIP LOCKED;
  IF job IS NULL THEN
    RETURN jsonb_build_object('status', 'busy');
  END IF;
  IF job.paused THEN
    RETURN jsonb_build_object('status', 'paused', 'reason', job.pause_reason);
  END IF;
  IF job.locked_until IS NOT NULL AND job.locked_until > now() THEN
    RETURN jsonb_build_object('status', 'locked');
  END IF;

  UPDATE public.background_jobs
     SET locked_until = now() + interval '5 minutes', updated_at = now()
   WHERE key = 'deadline-reminders';

  FOR a IN
    SELECT id, title, subject, deadline
      FROM public.assignments
     WHERE status = 'published'
       AND deadline IS NOT NULL
       AND deadline > now()
       AND deadline <= now() + interval '48 hours'
     ORDER BY deadline
     LIMIT _limit
  LOOP
    scanned := scanned + 1;
    hours := EXTRACT(EPOCH FROM (a.deadline - now())) / 3600;

    FOR student IN
      SELECT ur.user_id
        FROM public.user_roles ur
       WHERE ur.role = 'student'
         AND NOT EXISTS (
           SELECT 1 FROM public.submissions s
            WHERE s.assignment_id = a.id AND s.student_id = ur.user_id
         )
    LOOP
      PERFORM public.emit_notification(
        student.user_id, 'deadlines', 'deadline_reminder',
        'Deadline soon: ' || a.title,
        'Due in about ' || GREATEST(1, round(hours))::text || ' hour(s). You have not submitted yet.',
        '/app/assignments', a.id,
        'deadline_reminder:' || a.id || ':' || student.user_id || ':' ||
          CASE WHEN hours <= 24 THEN '24h' ELSE '48h' END
      );
      created := created + 1;
    END LOOP;
  END LOOP;

  UPDATE public.background_jobs
     SET locked_until = NULL, last_run_at = now(), runs = runs + 1, last_error = NULL, updated_at = now()
   WHERE key = 'deadline-reminders';

  RETURN jsonb_build_object('status', 'ok', 'assignments', scanned, 'notified', created);
END;
$$;
REVOKE ALL ON FUNCTION public.run_deadline_reminders(integer) FROM PUBLIC, anon, authenticated;
