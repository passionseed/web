-- Elemental certificate in English (Angpao, 2026-12-14): the student types
-- their name in Latin letters before downloading the English certificate.
-- Like certificate_name, it goes only on that student's own certificate.
-- Additive and idempotent: one nullable column and its length check.

alter table public.hackathon_event_feedback add column if not exists certificate_name_en text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'hackathon_event_feedback_name_en_length') then
    alter table public.hackathon_event_feedback
      add constraint hackathon_event_feedback_name_en_length
      check (certificate_name_en is null or char_length(certificate_name_en) between 2 and 60);
  end if;
end;
$$;

comment on column public.hackathon_event_feedback.certificate_name_en is
  'The student''s name in Latin letters, for the English certificate. Null until they type it.';
