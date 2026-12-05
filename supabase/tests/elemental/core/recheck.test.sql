-- Re-check fixes (PR #456): the roster version that keeps a first channel
-- creation from missing a change, the bot's channel creation record that
-- /el dryrun-cleanup checks, the reconcile flag the bot's audit sets, the
-- one-time island conflict claim, and the Paid role removal records.
-- Every id and name here is made up.
\ir helpers.psql
SELECT pg_temp.setup();

CREATE FUNCTION pg_temp.version(p_team uuid) RETURNS integer LANGUAGE sql AS $$
  SELECT roster_version FROM public.elemental_teams WHERE id = p_team;
$$;
CREATE FUNCTION pg_temp.swept(p_team uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (SELECT 1 FROM public.elemental_bot_teams_channel_pending(pg_temp.g_real()) p WHERE p.team_id = p_team);
$$;

-- Roster version: a change while the bot makes the first channel keeps the team flagged.
DO $$
DECLARE
  v jsonb := pg_temp.team('Roster Lab', 'fire', 1, 2);
  t uuid := (v ->> 'team_id')::uuid;
  v_read integer;
  v_seen timestamptz;
  r jsonb;
  p uuid;
BEGIN
  ASSERT v ->> 'status' = 'channel_pending', 'channel_pending: ' || v::text;
  v_read := (public.elemental_bot_team_get(pg_temp.g_real(), t) ->> 'roster_version')::integer;
  ASSERT v_read = pg_temp.version(t) AND v_read > 0, 'the bot reads the version with the members';

  -- Person 3 lands on the team after the bot read it, before it set the channel.
  PERFORM pg_temp.claimed(3);
  UPDATE public.elemental_members SET team_id = t WHERE edition = 'elemental-2026' AND discord_user_id = pg_temp.uid(3);
  ASSERT pg_temp.version(t) = v_read + 1, 'the members trigger bumps a live team';

  r := public.elemental_bot_team_set_channel(pg_temp.g_real(), t, pg_temp.chan(81), NULL, v_read, true);
  ASSERT r ->> 'status' = 'active' AND (r ->> 'channel_created')::boolean, 'active, with the creation record: ' || r::text;
  ASSERT (SELECT applied_roster_version FROM public.elemental_teams WHERE id = t) = v_read, 'applied what it read';
  v_seen := (SELECT reconcile_at FROM public.elemental_teams WHERE id = t);
  ASSERT v_seen IS NOT NULL, 'the change during creation keeps the team flagged';
  ASSERT pg_temp.swept(t), 'the sweep runs it again';

  -- The sweep's sync read the flag and the new version: cleared, nothing left.
  r := public.elemental_bot_team_set_channel(pg_temp.g_real(), t, pg_temp.chan(81), v_seen, pg_temp.version(t), false);
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = t) IS NULL, 'cleared by the sync that saw both';
  ASSERT (r ->> 'channel_created')::boolean, 'a later sync keeps the creation record';
  ASSERT NOT pg_temp.swept(t), 'nothing left to sweep';

  -- A sync that read an older version never clears a flag, even with the right read time.
  UPDATE public.elemental_members SET team_id = NULL WHERE edition = 'elemental-2026' AND discord_user_id = pg_temp.uid(3);
  v_seen := (SELECT reconcile_at FROM public.elemental_teams WHERE id = t);
  ASSERT v_seen IS NOT NULL, 'removing a member flags the active team';
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), t, pg_temp.chan(81), v_seen, pg_temp.version(t) - 1, false);
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = t) IS NOT NULL, 'an older roster keeps the flag';
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), t, pg_temp.chan(81), v_seen, pg_temp.version(t), false);
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = t) IS NULL, 'the current roster clears it';

  -- A version newer than the one applied is swept even without reconcile_at.
  UPDATE public.elemental_teams SET roster_version = roster_version + 1 WHERE id = t;
  ASSERT pg_temp.swept(t), 'applied < roster_version is swept';
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), t, pg_temp.chan(81), NULL, pg_temp.version(t), false);
  ASSERT NOT pg_temp.swept(t), 'applied again';

  -- The old three-argument call still works and changes no flag.
  r := public.elemental_bot_team_set_channel(pg_temp.g_real(), t, pg_temp.chan(81));
  ASSERT r ->> 'status' = 'active', 'old call';

  -- A pending team (no slot yet) counts its roster too; an archived one does not.
  INSERT INTO public.elemental_teams (edition, project_name, element, status) VALUES ('elemental-2026', 'Pending Lab', 'air', 'pending')
  RETURNING id INTO p;
  PERFORM pg_temp.claimed(4);
  UPDATE public.elemental_members SET team_id = p WHERE edition = 'elemental-2026' AND discord_user_id = pg_temp.uid(4);
  ASSERT pg_temp.version(p) = 1, 'pending team bumped';
  UPDATE public.elemental_teams SET status = 'archived' WHERE id = p;
  UPDATE public.elemental_members SET team_id = NULL WHERE edition = 'elemental-2026' AND discord_user_id = pg_temp.uid(4);
  ASSERT pg_temp.version(p) = 1, 'archived team not bumped';
END $$;

-- The audit's list and flag: active teams with a channel, not already flagged; the flag only for those.
DO $$
DECLARE
  t uuid := (SELECT id FROM public.elemental_teams WHERE project_name = 'Roster Lab');
  w jsonb := pg_temp.team('Waiting Lab', 'water', 5, 6);
  waiting uuid := (w ->> 'team_id')::uuid;
BEGIN
  ASSERT (SELECT member_ids FROM public.elemental_bot_teams_with_channel(pg_temp.g_real()) WHERE team_id = t)
    = ARRAY[pg_temp.uid(1), pg_temp.uid(2)], 'listed with its members';
  ASSERT (SELECT channel_id FROM public.elemental_bot_teams_with_channel(pg_temp.g_real()) WHERE team_id = t) = pg_temp.chan(81), 'and its channel';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_with_channel(pg_temp.g_real()) WHERE team_id = waiting), 'no channel: not listed';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_with_channel(pg_temp.g_dry())), 'another guild lists nothing of this edition';

  ASSERT NOT public.elemental_bot_team_flag_reconcile(pg_temp.g_dry(), t), 'never another guild''s team';
  ASSERT NOT public.elemental_bot_team_flag_reconcile(pg_temp.g_real(), waiting), 'never a team without a channel';
  ASSERT public.elemental_bot_team_flag_reconcile(pg_temp.g_real(), t), 'flags an active team';
  ASSERT (SELECT reconcile_at FROM public.elemental_teams WHERE id = t) IS NOT NULL, 'flagged';
  ASSERT pg_temp.swept(t), 'and the sweep picks it up';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_with_channel(pg_temp.g_real()) WHERE team_id = t), 'flagged: not audited again';

  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_team_flag_reconcile(text,uuid)', 'EXECUTE'), 'bot may flag';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_teams_with_channel(text)', 'EXECUTE'), 'bot may list';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_team_flag_reconcile(text,uuid)', 'EXECUTE'), 'anon may not';
END $$;

-- /el dryrun-cleanup reports whether the bot made each team's channel (its creation record).
DO $$
DECLARE
  made uuid := (pg_temp.team('Made Lab', 'fire', 11, 12, NULL, pg_temp.g_dry()) ->> 'team_id')::uuid;
  adopted uuid := (pg_temp.team('Adopted Lab', 'earth', 13, 14, NULL, pg_temp.g_dry()) ->> 'team_id')::uuid;
  r jsonb;
BEGIN
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_dry(), made, pg_temp.chan(91), NULL, NULL, true);
  -- A same-named channel reused by name: no creation record.
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_dry(), adopted, pg_temp.chan(92));
  r := public.elemental_bot_dryrun_cleanup(pg_temp.g_dry(), pg_temp.staff(), 'elemental-dryrun');
  ASSERT (SELECT (x ->> 'created')::boolean FROM jsonb_array_elements(r -> 'teams') x WHERE x ->> 'channel_id' = pg_temp.chan(91)), 'made: ' || r::text;
  ASSERT NOT (SELECT (x ->> 'created')::boolean FROM jsonb_array_elements(r -> 'teams') x WHERE x ->> 'channel_id' = pg_temp.chan(92)), 'adopted: ' || r::text;
END $$;

-- The island conflict ping is claimed once, in one conditional update.
DO $$
DECLARE
  r uuid := pg_temp.reg('elemental-2026', 'paid', 1);
BEGIN
  ASSERT public.elemental_claim_island_conflict(r), 'the first call claims it';
  ASSERT (SELECT discord_error FROM public.hackathon_event_registrations WHERE id = r) = 'island_conflict', 'stored for the page';
  ASSERT NOT public.elemental_claim_island_conflict(r), 'the second does not';
  -- A successful join clears discord_error, so a later conflict pings again.
  UPDATE public.hackathon_event_registrations SET discord_error = NULL WHERE id = r;
  ASSERT public.elemental_claim_island_conflict(r), 'claimed again after it was cleared';
  UPDATE public.hackathon_event_registrations SET discord_error = 'not_in_server' WHERE id = r;
  ASSERT public.elemental_claim_island_conflict(r), 'any other error is replaced';
  ASSERT NOT public.elemental_claim_island_conflict('00000000-0000-4000-8000-000000000000'), 'unknown sign-up';
  ASSERT has_function_privilege('service_role', 'public.elemental_claim_island_conflict(uuid)', 'EXECUTE'), 'service_role';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_claim_island_conflict(uuid)', 'EXECUTE'), 'not the bot';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_claim_island_conflict(uuid)', 'EXECUTE'), 'not anon';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_claim_island_conflict(uuid)', 'EXECUTE'), 'not authenticated';
END $$;

-- Paid role removals: who is due, recorded once, due again after a new paid sync.
CREATE FUNCTION pg_temp.linked(p_status text, p_discord text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE
  v uuid := pg_temp.reg('elemental-2026', p_status, 1);
BEGIN
  UPDATE public.hackathon_event_registrations SET discord_user_id = p_discord WHERE id = v;
  RETURN v;
END;
$$;
CREATE FUNCTION pg_temp.due(p_reg uuid) RETURNS boolean LANGUAGE sql AS $$
  SELECT EXISTS (SELECT 1 FROM public.elemental_paid_role_removals_due('elemental-2026') d WHERE d.registration_id = p_reg);
$$;

DO $$
DECLARE
  gone uuid := pg_temp.linked('paid', pg_temp.uid(51));
  dup_cancelled uuid := pg_temp.linked('cancelled', pg_temp.uid(52));
  dup_paid uuid := pg_temp.linked('paid', pg_temp.uid(52));
  staff_cancelled uuid := pg_temp.linked('cancelled', pg_temp.uid(53));
  never_linked uuid := pg_temp.reg('elemental-2026', 'cancelled', 1);
BEGIN
  ASSERT public.elemental_sync_member_from_registration(gone) ->> 'state' = 'new', 'member';
  ASSERT NOT pg_temp.due(gone), 'paid: not due';
  UPDATE public.hackathon_event_registrations SET status = 'cancelled' WHERE id = gone;
  ASSERT public.elemental_sync_member_from_registration(gone) ->> 'state' = 'revoked', 'revoked';
  ASSERT pg_temp.due(gone), 'no longer paid: due';
  ASSERT (SELECT discord_user_id FROM public.elemental_paid_role_removals_due('elemental-2026') WHERE registration_id = gone) = pg_temp.uid(51), 'its Discord id';
  ASSERT NOT pg_temp.due(dup_cancelled), 'the same account holds a paid sign-up: never due';
  INSERT INTO public.elemental_members (edition, discord_user_id, is_staff) VALUES ('elemental-2026', pg_temp.uid(53), true);
  ASSERT NOT pg_temp.due(staff_cancelled), 'a staff account: never due';
  ASSERT NOT pg_temp.due(never_linked), 'no Discord: nothing to take off';

  ASSERT public.elemental_record_paid_role_removed('elemental-2026', gone, pg_temp.uid(51)), 'recorded';
  ASSERT NOT public.elemental_record_paid_role_removed('elemental-2026', gone, pg_temp.uid(51)), 'recorded once';
  ASSERT NOT pg_temp.due(gone), 'done: not due again';
  ASSERT (SELECT count(*) FROM public.elemental_audit WHERE action = 'paid_role_removed' AND target = pg_temp.uid(51)
          AND detail ->> 'registration_id' = gone::text) = 1, 'one audit row: Discord id as target, registration id in detail';

  -- Paid again and synced (a later sync_member), then stopped again: due once more.
  UPDATE public.elemental_audit SET at = at - interval '1 minute' WHERE action = 'paid_role_removed' AND target = pg_temp.uid(51);
  UPDATE public.hackathon_event_registrations SET status = 'paid' WHERE id = gone;
  ASSERT public.elemental_sync_member_from_registration(gone) ->> 'state' = 'new', 'paid again';
  UPDATE public.hackathon_event_registrations SET status = 'cancelled' WHERE id = gone;
  ASSERT pg_temp.due(gone), 'due again after a new paid sync';

  PERFORM pg_temp.expect_error($q$SELECT * FROM public.elemental_paid_role_removals_due('elemental-dryrun')$q$, 'edition_not_event');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_record_paid_role_removed(%L, %L, %L)', 'elemental-2026', gone, 'not-an-id'), 'bad_user');
  ASSERT has_function_privilege('service_role', 'public.elemental_paid_role_removals_due(text)', 'EXECUTE'), 'service_role lists';
  ASSERT has_function_privilege('service_role', 'public.elemental_record_paid_role_removed(text,uuid,text)', 'EXECUTE'), 'service_role records';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental_paid_role_removals_due(text)', 'EXECUTE'), 'not the bot';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_record_paid_role_removed(text,uuid,text)', 'EXECUTE'), 'not anon';
  ASSERT NOT has_function_privilege('service_role', 'public.elemental__paid_role_removed(text,uuid,text)', 'EXECUTE'), 'helper for no one';
END $$;
