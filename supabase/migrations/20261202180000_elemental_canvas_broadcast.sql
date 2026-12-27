-- Elemental: live refresh of bot-written notes on open whiteboards.
--
-- The bot writes and tombstones sticky notes through elemental_bot_canvas_write
-- and elemental_bot_canvas_tombstone (20261201230100). Those save through
-- whiteboard_merge_elements, but no browser hears about it, so an open board
-- only shows the note after a reload. After a write lands, the bot now calls
-- elemental_bot_canvas_broadcast, which tells every open copy of the board, the
-- same way an editor's browser does after its own save:
--
--   'scene' {elements}  the note's elements exactly as saved (the versions the
--                       merge kept), so they match what a reload would load;
--   'saved' {ids}       the save is through. Notes on a SHIFT project canvas
--                       are never shown from a live edit: browsers hold them and
--                       fetch the saved copy (canvas-guard.ts), and this notice
--                       makes them fetch now instead of after 6 seconds.
--
-- Sent with realtime.send(payload, event, topic, private => true) on the
-- board's private channel 'whiteboard:<id>'. RLS on realtime.messages already
-- lets only the board's members receive it; viewers still may not send scene
-- events (20261023120000). This server-side send is SECURITY DEFINER and skips
-- that send policy on purpose: what it sends is the saved copy, nothing new.
--
-- A separate call, not part of the write: the note write has committed before
-- the broadcast starts, so a failed broadcast can never roll it back. The
-- function also never raises for the send itself (realtime.send only warns;
-- the exception block covers a missing realtime schema), and it returns no
-- note text to the bot.
--
-- Additive and idempotent: one CREATE OR REPLACE FUNCTION and its grants. No
-- table, whiteboard_* object or RLS policy changes.

/**
 * Broadcasts a note's saved elements to every open copy of each board that
 * holds them: the team's linked canvas and the edition's boards (the same
 * boards elemental_bot_canvas_tombstone looks at). Deleted copies are sent
 * too, so a tombstone disappears live.
 *
 * Reply: {ok, boards, failed}: boards sent to, and boards whose send failed.
 * Raises only unknown_guild and entry_not_found.
 */
CREATE OR REPLACE FUNCTION public.elemental_bot_canvas_broadcast(p_guild_id text, p_entry_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_settings public.elemental_settings := public.elemental__settings(p_guild_id);
  r record;
  v_ids text[] := public.elemental__note_ids(p_entry_id);
  v_board record;
  v_topic text;
  v_sent integer := 0;
  v_failed integer := 0;
BEGIN
  SELECT * INTO r FROM public.elemental__note_ref(v_settings.edition, p_entry_id);

  FOR v_board IN
    SELECT w.id,
           (SELECT jsonb_agg(x.el ORDER BY x.ord)
            FROM jsonb_array_elements(w.elements) WITH ORDINALITY AS x(el, ord)
            WHERE x.el ->> 'id' = ANY (v_ids)) AS elements
    FROM public.whiteboards w
    WHERE w.id IN (SELECT board_id FROM public.elemental_canvas_links WHERE team_id = r.team_id)
       OR w.id IN (SELECT board_id FROM public.elemental_boards WHERE edition = v_settings.edition)
    ORDER BY w.id
  LOOP
    CONTINUE WHEN v_board.elements IS NULL;
    v_topic := 'whiteboard:' || v_board.id::text;
    BEGIN
      PERFORM realtime.send(jsonb_build_object('elements', v_board.elements), 'scene', v_topic, true);
      PERFORM realtime.send(
        jsonb_build_object('ids', (SELECT jsonb_agg(e ->> 'id') FROM jsonb_array_elements(v_board.elements) AS e)),
        'saved', v_topic, true);
      v_sent := v_sent + 1;
    EXCEPTION WHEN others THEN
      v_failed := v_failed + 1;
    END;
  END LOOP;

  RETURN jsonb_build_object('ok', v_failed = 0, 'boards', v_sent, 'failed', v_failed);
END;
$$;

-- Same grants as every other elemental_bot_* function (20261201230100's loop):
-- nothing for PUBLIC, anon or authenticated; service_role and elemental_bot.
REVOKE ALL ON FUNCTION public.elemental_bot_canvas_broadcast(text, uuid) FROM PUBLIC, anon, authenticated, elemental_bot;
GRANT EXECUTE ON FUNCTION public.elemental_bot_canvas_broadcast(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.elemental_bot_canvas_broadcast(text, uuid) TO elemental_bot;
