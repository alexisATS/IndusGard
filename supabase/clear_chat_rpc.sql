-- ============================================================================
-- INDUSGARD — RPC de suppression de l'historique du chat (messages précédents ou tout)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.clear_machine_chat_messages(
  p_machine_id   UUID,
  p_before_today BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_deleted INTEGER := 0;
BEGIN
  IF p_machine_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Machine introuvable.');
  END IF;

  IF p_before_today THEN
    DELETE FROM public.messages_ia m
    USING public.conversations_ia c
    WHERE m.conversation_id = c.id
      AND c.machine_id = p_machine_id
      AND m.created_at < date_trunc('day', now());
  ELSE
    DELETE FROM public.messages_ia m
    USING public.conversations_ia c
    WHERE m.conversation_id = c.id
      AND c.machine_id = p_machine_id;
  END IF;

  GET DIAGNOSTICS v_deleted = ROW_COUNT;

  UPDATE public.conversations_ia
  SET updated_at = now()
  WHERE machine_id = p_machine_id;

  RETURN jsonb_build_object('ok', true, 'deleted_count', v_deleted);
END;
$$;

GRANT EXECUTE ON FUNCTION public.clear_machine_chat_messages(UUID, BOOLEAN) TO anon, authenticated;
