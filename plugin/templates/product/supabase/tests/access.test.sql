-- Who can see what: run with `supabase test db` (pgTAP, local database only). /founder:verify runs it; CI can too.
-- 1. Every table in `public` has row-level security on.
-- 2. Signed-out visitors see no rows in any table, except those listed in `public_tables` below.
-- 3. Two users never see each other's rows, for every table listed in `owned_tables` below.
-- /founder:build adds each new table to one of the two lists when it writes its migration, and seeds rows for both demo users.

begin;
create extension if not exists pgtap with schema extensions;

-- Tables anyone may read (a public pricing list, say). Usually none.
create temp table public_tables (name text primary key) on commit drop;
-- insert into public_tables values ('plans');

-- Tables whose rows belong to one user, and the column that says which.
create temp table owned_tables (name text primary key, owner_column text not null) on commit drop;
-- insert into owned_tables values ('notes', 'user_id');
-- 'feedback' is in neither list: only the server reads it, so test 2 checks no visitor can.

grant select on public_tables, owned_tables to anon, authenticated;

select plan(3);

select is_empty(
  $$ select tablename::text from pg_tables where schemaname = 'public' and not rowsecurity $$,
  'every public table has row-level security on'
);

-- Signed out: count the rows the anon role can see in each private table.
create function pg_temp.visible_to_anon() returns setof text language plpgsql as $$
declare t text; n bigint;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename not in (select name from public_tables) loop
    -- A table visitors have no permission on at all is locked: nothing to see, not an error that stops the whole test.
    begin
      execute 'set local role anon';
      execute format('select count(*) from public.%I', t) into n;
    exception when insufficient_privilege then n := 0;
    end;
    execute 'reset role';
    if n > 0 then return next format('%s (%s rows)', t, n); end if;
  end loop;
end $$;
select is_empty($$ select * from pg_temp.visible_to_anon() $$, 'signed-out visitors see no private rows');

-- Two users: as each owner found in the seed data, no row with a different owner is visible.
create function pg_temp.cross_user_leaks() returns setof text language plpgsql as $$
declare t record; u uuid; n bigint;
begin
  for t in select * from owned_tables loop
    for u in execute format('select distinct %I from public.%I where %I is not null limit 2', t.owner_column, t.name, t.owner_column) loop
      perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
      begin
        execute 'set local role authenticated';
        execute format('select count(*) from public.%I where %I is distinct from %L', t.name, t.owner_column, u) into n;
      exception when insufficient_privilege then n := 0;
      end;
      execute 'reset role';
      if n > 0 then return next format('%s: user %s sees %s rows of others', t.name, u, n); end if;
    end loop;
  end loop;
end $$;
select is_empty($$ select * from pg_temp.cross_user_leaks() $$, 'no user sees another user''s rows');

select * from finish();
rollback;
