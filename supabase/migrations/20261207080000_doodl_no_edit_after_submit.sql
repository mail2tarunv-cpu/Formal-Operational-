-- A submitted doodle is final: players can add one doodle per round and can never replace it.
-- Run after 20261207070000_doodl_pause_drawing.sql.
drop policy if exists drawings_update on public.submissions;
revoke update on public.submissions from authenticated;
-- (The unique (round_id, user_id) constraint already blocks a second insert.)
