-- =====================================================================
-- db/your_part.sql
--
-- Feature 2: Answer normalization trigger
--
-- Whenever a row is inserted into `answers` (or its answer_text changes),
-- store a normalized copy of answer_text in normalized_text:
--   * lowercase
--   * punctuation removed
--   * runs of spaces / tabs / newlines collapsed to one space
--   * no leading or trailing spaces
-- MCQ answers have answer_text = NULL, so normalized_text stays NULL.
--
-- Example:  '  ACID means   Atomicity, Consistency!! '
--     -->   'acid means atomicity consistency'
--
-- Run this file in the Supabase SQL Editor after db/schema.sql.
-- It is safe to run again (create or replace / drop if exists).
-- =====================================================================

create or replace function normalize_answer()
returns trigger
language plpgsql
as $$
begin
  if new.answer_text is null then
    new.normalized_text := null;
  else
    new.normalized_text :=
      btrim(                                   -- 4. trim both ends
        regexp_replace(                        -- 3. many spaces -> one space
          regexp_replace(                      -- 2. remove punctuation
            lower(new.answer_text),            -- 1. lowercase
            '[[:punct:]]', '', 'g'),
          '\s+', ' ', 'g'));

    -- an answer that was only spaces / punctuation counts as empty
    if new.normalized_text = '' then
      new.normalized_text := null;
    end if;
  end if;

  return new;  -- BEFORE trigger: the changed NEW row is what gets saved
end;
$$;

drop trigger if exists answers_normalize on answers;

create trigger answers_normalize
  before insert or update of answer_text on answers
  for each row
  execute function normalize_answer();
