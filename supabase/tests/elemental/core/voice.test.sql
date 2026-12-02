-- Elemental core: each live team's voice room (20261202170000_elemental_team_voice.sql).
\ir helpers.psql
SELECT pg_temp.setup();

CREATE TEMP TABLE t (name text PRIMARY KEY, id uuid);

-- set_voice: only after the text channel, never another team's room, the creation record kept.
DO $$
DECLARE
  a uuid := (pg_temp.team('Voice Lab', 'water', 1, 2) ->> 'team_id')::uuid;
  b uuid := (pg_temp.team('Other Lab', 'fire', 3, 4) ->> 'team_id')::uuid;
  r jsonb;
BEGIN
  INSERT INTO t VALUES ('a', a), ('b', b);
  r := public.elemental_bot_team_get(pg_temp.g_real(), a);
  ASSERT r ? 'voice_channel_id' AND r -> 'voice_channel_id' = 'null'::jsonb, 'no room yet: ' || r::text;
  ASSERT NOT (r ->> 'voice_created')::boolean, 'no creation record yet';

  -- channel_pending (no text channel yet): refused.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_real(), a, pg_temp.chan(101)), 'team_not_found');
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), a, pg_temp.chan(1), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), b, pg_temp.chan(2));

  r := public.elemental_bot_team_set_voice(pg_temp.g_real(), a, pg_temp.chan(101), true);
  ASSERT r ->> 'voice_channel_id' = pg_temp.chan(101) AND (r ->> 'voice_created')::boolean, 'stored and created: ' || r::text;
  -- Again, same room, not created this time: changes nothing, keeps the record.
  r := public.elemental_bot_team_set_voice(pg_temp.g_real(), a, pg_temp.chan(101));
  ASSERT r ->> 'voice_channel_id' = pg_temp.chan(101) AND (r ->> 'voice_created')::boolean, 'idempotent: ' || r::text;
  ASSERT r ->> 'channel_id' = pg_temp.chan(1) AND (r ->> 'channel_created')::boolean, 'the text channel untouched';

  -- A room reused by name: stored, no creation record.
  r := public.elemental_bot_team_set_voice(pg_temp.g_real(), b, pg_temp.chan(102));
  ASSERT r ->> 'voice_channel_id' = pg_temp.chan(102) AND NOT (r ->> 'voice_created')::boolean, 'adopted: ' || r::text;

  -- Never another team's room, nor any team's text channel, nor its own.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_real(), b, pg_temp.chan(101)), 'channel_in_use');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_real(), b, pg_temp.chan(1)), 'channel_in_use');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_real(), b, pg_temp.chan(2)), 'channel_in_use');
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_real(), b, 'not-an-id'), 'bad_channel');
  -- Another guild's edition never sees the team.
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_dry(), a, pg_temp.chan(103)), 'team_not_found');

  -- team_get finds a team by either room; the text channel wins.
  ASSERT public.elemental_bot_team_get(pg_temp.g_real(), p_channel_id => pg_temp.chan(101)) ->> 'team_id' = a::text, 'by voice room';
  ASSERT public.elemental_bot_team_get(pg_temp.g_real(), p_channel_id => pg_temp.chan(1)) ->> 'team_id' = a::text, 'by text channel';
  ASSERT public.elemental_bot_team_get(pg_temp.g_dry(), p_channel_id => pg_temp.chan(101)) IS NULL, 'not from the rehearsal guild';
END $$;

-- The audit's list carries the voice room (NULL until made); the old list is unchanged.
DO $$
DECLARE
  a uuid := (SELECT id FROM t WHERE name = 'a');
  c uuid := (pg_temp.team('No Voice Lab', 'earth', 5, 6) ->> 'team_id')::uuid;
  w uuid := (pg_temp.team('Waiting Lab', 'air', 7, 8) ->> 'team_id')::uuid;
BEGIN
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_real(), c, pg_temp.chan(3));
  ASSERT (SELECT voice_channel_id FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()) WHERE team_id = a) = pg_temp.chan(101), 'its room';
  ASSERT (SELECT voice_channel_id FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()) WHERE team_id = c) IS NULL, 'no room yet';
  ASSERT (SELECT member_ids FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()) WHERE team_id = a)
    = ARRAY[pg_temp.uid(1), pg_temp.uid(2)], 'its members';
  ASSERT (SELECT channel_id FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()) WHERE team_id = a) = pg_temp.chan(1), 'its channel';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()) WHERE team_id = w), 'no text channel: not listed';
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_with_rooms(pg_temp.g_dry())), 'another guild lists nothing of this edition';
  ASSERT (SELECT count(*) FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()))
    = (SELECT count(*) FROM public.elemental_bot_teams_with_channel(pg_temp.g_real())), 'the same teams as the old list';
  -- Flagged: the sweep has it, so the audit skips it, as before.
  PERFORM public.elemental_bot_team_flag_reconcile(pg_temp.g_real(), a);
  ASSERT NOT EXISTS (SELECT 1 FROM public.elemental_bot_teams_with_rooms(pg_temp.g_real()) WHERE team_id = a), 'flagged: not audited again';
END $$;

-- Archived: no new room is stored.
DO $$
DECLARE
  b uuid := (SELECT id FROM t WHERE name = 'b');
BEGIN
  PERFORM public.elemental_bot_team_archive(pg_temp.g_real(), pg_temp.staff(), (SELECT slot FROM public.elemental_teams WHERE id = b));
  PERFORM pg_temp.expect_error(format('SELECT public.elemental_bot_team_set_voice(%L, %L, %L)', pg_temp.g_real(), b, pg_temp.chan(104)), 'team_archived');
  ASSERT (SELECT discord_voice_channel_id FROM public.elemental_teams WHERE id = b) = pg_temp.chan(102), 'kept as it was';
END $$;

-- /el dryrun-cleanup lists each team's voice room with its own creation record.
DO $$
DECLARE
  made uuid := (pg_temp.team('Made Voice', 'fire', 11, 12, NULL, pg_temp.g_dry()) ->> 'team_id')::uuid;
  adopted uuid := (pg_temp.team('Adopted Voice', 'earth', 13, 14, NULL, pg_temp.g_dry()) ->> 'team_id')::uuid;
  r jsonb;
  x jsonb;
BEGIN
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_dry(), made, pg_temp.chan(91), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_voice(pg_temp.g_dry(), made, pg_temp.chan(191), true);
  PERFORM public.elemental_bot_team_set_channel(pg_temp.g_dry(), adopted, pg_temp.chan(92), NULL, NULL, true);
  PERFORM public.elemental_bot_team_set_voice(pg_temp.g_dry(), adopted, pg_temp.chan(192));
  r := public.elemental_bot_dryrun_cleanup(pg_temp.g_dry(), pg_temp.staff(), 'elemental-dryrun');
  SELECT e INTO x FROM jsonb_array_elements(r -> 'teams') e WHERE e ->> 'channel_id' = pg_temp.chan(91);
  ASSERT x ->> 'voice_channel_id' = pg_temp.chan(191) AND (x ->> 'voice_created')::boolean AND (x ->> 'created')::boolean, 'made: ' || x::text;
  SELECT e INTO x FROM jsonb_array_elements(r -> 'teams') e WHERE e ->> 'channel_id' = pg_temp.chan(92);
  ASSERT x ->> 'voice_channel_id' = pg_temp.chan(192) AND NOT (x ->> 'voice_created')::boolean AND (x ->> 'created')::boolean, 'adopted: ' || x::text;
END $$;

-- Grants: the bot and service_role may call the bot functions; nobody else.
DO $$
BEGIN
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_team_set_voice(text,uuid,text,boolean)', 'EXECUTE'), 'bot sets';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_teams_with_rooms(text)', 'EXECUTE'), 'bot lists';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_team_get(text,uuid,integer,text)', 'EXECUTE'), 'bot gets';
  ASSERT has_function_privilege('elemental_bot', 'public.elemental_bot_dryrun_cleanup(text,text,text)', 'EXECUTE'), 'bot cleans up';
  ASSERT NOT has_function_privilege('anon', 'public.elemental_bot_team_set_voice(text,uuid,text,boolean)', 'EXECUTE'), 'not anon';
  ASSERT NOT has_function_privilege('authenticated', 'public.elemental_bot_teams_with_rooms(text)', 'EXECUTE'), 'not authenticated';
  ASSERT NOT has_function_privilege('elemental_bot', 'public.elemental__team_json(uuid)', 'EXECUTE'), 'helper not for the bot';
  ASSERT NOT has_function_privilege('service_role', 'public.elemental__team_json(uuid)', 'EXECUTE'), 'helper not for service_role';
END $$;
