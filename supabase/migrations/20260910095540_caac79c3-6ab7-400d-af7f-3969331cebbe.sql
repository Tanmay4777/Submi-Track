CREATE TYPE public.doubt_status AS ENUM ('open', 'resolved', 'closed');

CREATE TABLE public.doubts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT '',
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  status public.doubt_status NOT NULL DEFAULT 'open',
  accepted_reply_id uuid,
  is_pinned boolean NOT NULL DEFAULT false,
  is_hidden boolean NOT NULL DEFAULT false,
  hidden_reason text,
  view_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.doubts TO authenticated;
GRANT ALL ON public.doubts TO service_role;
ALTER TABLE public.doubts ENABLE ROW LEVEL SECURITY;

CREATE POLICY doubts_select ON public.doubts FOR SELECT TO authenticated
USING (is_hidden = false OR author_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY doubts_insert ON public.doubts FOR INSERT TO authenticated
WITH CHECK (author_id = auth.uid());

CREATE POLICY doubts_update ON public.doubts FOR UPDATE TO authenticated
USING (author_id = auth.uid() OR public.has_role(auth.uid(), 'teacher') OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (author_id = auth.uid() OR public.has_role(auth.uid(), 'teacher') OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY doubts_delete ON public.doubts FOR DELETE TO authenticated
USING (author_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.doubt_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  doubt_id uuid NOT NULL REFERENCES public.doubts(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.doubt_replies(id) ON DELETE CASCADE,
  author_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_hidden boolean NOT NULL DEFAULT false,
  hidden_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.doubt_replies TO authenticated;
GRANT ALL ON public.doubt_replies TO service_role;
ALTER TABLE public.doubt_replies ENABLE ROW LEVEL SECURITY;

CREATE POLICY doubt_replies_select ON public.doubt_replies FOR SELECT TO authenticated
USING (is_hidden = false OR author_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY doubt_replies_insert ON public.doubt_replies FOR INSERT TO authenticated
WITH CHECK (author_id = auth.uid());

CREATE POLICY doubt_replies_update ON public.doubt_replies FOR UPDATE TO authenticated
USING (author_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
WITH CHECK (author_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE POLICY doubt_replies_delete ON public.doubt_replies FOR DELETE TO authenticated
USING (author_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

ALTER TABLE public.doubts
  ADD CONSTRAINT doubts_accepted_reply_id_fkey
  FOREIGN KEY (accepted_reply_id) REFERENCES public.doubt_replies(id) ON DELETE SET NULL;

CREATE TABLE public.doubt_reply_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reply_id uuid NOT NULL REFERENCES public.doubt_replies(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reply_id, user_id)
);

GRANT SELECT, INSERT, DELETE ON public.doubt_reply_votes TO authenticated;
GRANT ALL ON public.doubt_reply_votes TO service_role;
ALTER TABLE public.doubt_reply_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY doubt_votes_select ON public.doubt_reply_votes FOR SELECT TO authenticated USING (true);
CREATE POLICY doubt_votes_insert ON public.doubt_reply_votes FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY doubt_votes_delete ON public.doubt_reply_votes FOR DELETE TO authenticated USING (user_id = auth.uid());

CREATE INDEX idx_doubts_created_at ON public.doubts (created_at DESC);
CREATE INDEX idx_doubts_subject ON public.doubts (subject);
CREATE INDEX idx_doubts_status ON public.doubts (status);
CREATE INDEX idx_doubt_replies_doubt ON public.doubt_replies (doubt_id, created_at);
CREATE INDEX idx_doubt_votes_reply ON public.doubt_reply_votes (reply_id);

CREATE TRIGGER update_doubts_updated_at BEFORE UPDATE ON public.doubts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_doubt_replies_updated_at BEFORE UPDATE ON public.doubt_replies
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();