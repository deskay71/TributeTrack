-- 0003: the deceased's date of birth and date of death are no longer
-- collected. Drop the columns from databases where 0001_init.sql already
-- created them (idempotent for fresh installs).
alter table public.memorials drop column if exists date_of_birth;
alter table public.memorials drop column if exists date_of_death;
