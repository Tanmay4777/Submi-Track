DROP POLICY IF EXISTS doubt_votes_select ON public.doubt_reply_votes;
CREATE POLICY doubt_votes_select ON public.doubt_reply_votes FOR SELECT TO authenticated USING (user_id = auth.uid());