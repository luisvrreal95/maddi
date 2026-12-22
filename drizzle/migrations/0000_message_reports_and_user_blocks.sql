CREATE TABLE public.message_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL DEFAULT auth.uid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (reporter_id, message_id)
);
CREATE INDEX message_reports_message_id_idx ON public.message_reports (message_id);

GRANT SELECT, INSERT ON public.message_reports TO authenticated;
GRANT ALL ON public.message_reports TO service_role;
ALTER TABLE public.message_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users and admins can view message reports"
  ON public.message_reports FOR SELECT TO authenticated
  USING (
    reporter_id = (select auth.uid())
    OR EXISTS (SELECT 1 FROM public.admin_users au WHERE au.user_id = (select auth.uid()))
  );

CREATE POLICY "Participants can report messages in their conversations"
  ON public.message_reports FOR INSERT TO authenticated
  WITH CHECK (
    reporter_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.messages m
      JOIN public.conversations c ON c.id = m.conversation_id
      WHERE m.id = message_reports.message_id
        AND (c.business_id = (select auth.uid()) OR c.owner_id = (select auth.uid()))
    )
  );

CREATE TABLE public.user_blocks (
  blocker_id uuid NOT NULL DEFAULT auth.uid(),
  blocked_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_blocked_id_idx ON public.user_blocks (blocked_id);

GRANT SELECT, INSERT, DELETE ON public.user_blocks TO authenticated;
GRANT ALL ON public.user_blocks TO service_role;
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own blocks"
  ON public.user_blocks FOR SELECT TO authenticated
  USING (blocker_id = (select auth.uid()));

CREATE POLICY "Users can block other users"
  ON public.user_blocks FOR INSERT TO authenticated
  WITH CHECK (blocker_id = (select auth.uid()));

CREATE POLICY "Users can remove their own blocks"
  ON public.user_blocks FOR DELETE TO authenticated
  USING (blocker_id = (select auth.uid()));