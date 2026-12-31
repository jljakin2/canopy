-- The spine (ICP, journey, step), the raw input, the three questions,
-- principles and decisions. See docs/product.md.
--
-- Every reference between these tables carries workspace_id, so a row can
-- never point into another workspace. "on delete set null (column)" names the
-- column, or Postgres would null workspace_id too.

create table public.icps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (name ~ '\S' and char_length(name) <= 200),
  description text not null default '' check (char_length(description) <= 10000),
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  icp_id uuid not null,
  name text not null check (name ~ '\S' and char_length(name) <= 200),
  description text not null default '' check (char_length(description) <= 10000),
  created_at timestamptz not null default now(),
  unique (workspace_id, icp_id, id),
  foreign key (workspace_id, icp_id) references public.icps (workspace_id, id) on delete cascade
);

create table public.journeys (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  icp_id uuid not null,
  name text not null check (name ~ '\S' and char_length(name) <= 200),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (workspace_id, icp_id, id),
  foreign key (workspace_id, icp_id) references public.icps (workspace_id, id) on delete cascade
);

-- A step repeats its journey's ICP, so that a piece or a principle about one
-- ICP can only ever sit on that ICP's steps.
create table public.steps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  icp_id uuid not null,
  journey_id uuid not null,
  name text not null check (name ~ '\S' and char_length(name) <= 200),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  unique (workspace_id, icp_id, id),
  foreign key (workspace_id, icp_id, journey_id)
    references public.journeys (workspace_id, icp_id, id) on delete cascade
);
create index steps_journey_idx on public.steps (workspace_id, icp_id, journey_id);

-- A customer company.
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  name text not null check (name ~ '\S' and char_length(name) <= 200),
  icp_id uuid,
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, icp_id) references public.icps (workspace_id, id) on delete set null (icp_id)
);
create index accounts_icp_idx on public.accounts (workspace_id, icp_id);

-- Raw input. Lines end in \n alone, so that every way of counting characters agrees.
create table public.sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  kind text not null check (kind in ('transcript', 'observation', 'usage')),
  title text not null check (title ~ '\S' and char_length(title) <= 300),
  account_id uuid,
  happened_on date not null default current_date,
  body text not null check (body ~ '\S' and char_length(body) <= 500000 and strpos(body, E'\r') = 0),
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, account_id) references public.accounts (workspace_id, id) on delete set null (account_id)
);
create index sources_account_idx on public.sources (workspace_id, account_id);

-- One thing kept from a source. start_at and end_at count code points, as
-- Postgres does and JavaScript does not (src/lib/code-points.ts converts).
create table public.pieces (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  source_id uuid not null,
  kind text not null check (kind in ('quote', 'observation', 'usage')),
  start_at integer not null check (start_at >= 0),
  end_at integer not null,
  text text not null check (text ~ '\S'),
  speaker text check (speaker ~ '\S' and char_length(speaker) <= 200),
  -- The first question.
  what text check (what in ('happened', 'request', 'opinion', 'compliment')),
  -- The second: a place in a customer's life, or what to ask next time.
  icp_id uuid,
  person_id uuid,
  step_id uuid,
  ask_next text check (ask_next ~ '\S' and char_length(ask_next) <= 2000),
  -- Set only by resolve_request: the request this explains, and what showed it.
  resolves_piece_id uuid,
  shown_by text check (shown_by ~ '\S' and char_length(shown_by) <= 10000),
  created_at timestamptz not null default now(),
  check (end_at > start_at),
  check (icp_id is not null or (person_id is null and step_id is null)),
  check (resolves_piece_id is null or shown_by is not null),
  unique (workspace_id, id),
  unique (workspace_id, source_id, start_at, end_at),
  unique (workspace_id, resolves_piece_id),
  foreign key (workspace_id, source_id) references public.sources (workspace_id, id) on delete cascade,
  foreign key (workspace_id, icp_id) references public.icps (workspace_id, id) on delete set null (icp_id),
  foreign key (workspace_id, icp_id, person_id)
    references public.people (workspace_id, icp_id, id) on delete set null (person_id),
  foreign key (workspace_id, icp_id, step_id)
    references public.steps (workspace_id, icp_id, id) on delete set null (step_id),
  foreign key (workspace_id, resolves_piece_id)
    references public.pieces (workspace_id, id) on delete set null (resolves_piece_id)
);
create index pieces_person_idx on public.pieces (workspace_id, icp_id, person_id);
create index pieces_step_idx on public.pieces (workspace_id, icp_id, step_id);

-- hurts_person and hurts_step are where the problem is felt, when that is not where it starts.
create table public.principles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  statement text not null check (statement ~ '\S' and char_length(statement) <= 1000),
  icp_id uuid not null,
  person_id uuid,
  step_id uuid,
  hurts_person_id uuid,
  hurts_step_id uuid,
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  -- An ICP with principles is not deleted from under them.
  foreign key (workspace_id, icp_id) references public.icps (workspace_id, id),
  foreign key (workspace_id, icp_id, person_id)
    references public.people (workspace_id, icp_id, id) on delete set null (person_id),
  foreign key (workspace_id, icp_id, step_id)
    references public.steps (workspace_id, icp_id, id) on delete set null (step_id),
  foreign key (workspace_id, icp_id, hurts_person_id)
    references public.people (workspace_id, icp_id, id) on delete set null (hurts_person_id),
  foreign key (workspace_id, icp_id, hurts_step_id)
    references public.steps (workspace_id, icp_id, id) on delete set null (hurts_step_id)
);
create index principles_person_idx on public.principles (workspace_id, icp_id, person_id);
create index principles_step_idx on public.principles (workspace_id, icp_id, step_id);
create index principles_hurts_person_idx on public.principles (workspace_id, icp_id, hurts_person_id);
create index principles_hurts_step_idx on public.principles (workspace_id, icp_id, hurts_step_id);

-- The third question. A row starts with before_text alone: people are not
-- granted the other columns on insert, so what they believed always comes first.
create table public.beliefs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  piece_id uuid not null,
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  before_text text not null check (before_text ~ '\S' and char_length(before_text) <= 10000),
  now_text text check (now_text ~ '\S' and char_length(now_text) <= 10000),
  effect text check (effect in ('supports', 'contradicts', 'new')),
  principle_id uuid,
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  check (effect is null or now_text is not null),
  check ((effect is null) = (principle_id is null)),
  unique (workspace_id, id),
  unique (workspace_id, piece_id, author_id),
  foreign key (workspace_id, piece_id) references public.pieces (workspace_id, id) on delete cascade,
  -- A principle something rests on is not deleted.
  foreign key (workspace_id, principle_id) references public.principles (workspace_id, id)
);
create index beliefs_principle_idx on public.beliefs (workspace_id, principle_id);
create index beliefs_author_idx on public.beliefs (author_id);

create table public.decisions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (title ~ '\S' and char_length(title) <= 300),
  kind text not null check (kind in ('product', 'marketing')),
  note text not null default '' check (char_length(note) <= 10000),
  outcome text not null default 'open' check (outcome in ('open', 'held', 'missed')),
  what_happened text not null default '' check (char_length(what_happened) <= 10000),
  created_at timestamptz not null default now(),
  unique (workspace_id, id)
);

-- The principles a decision relied on. was_missing marks one it did not rely
-- on, written after the miss because nobody had it.
create table public.decision_principles (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  decision_id uuid not null,
  principle_id uuid not null,
  was_wrong boolean not null default false,
  was_missing boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (workspace_id, decision_id, principle_id),
  check (not (was_wrong and was_missing)),
  foreign key (workspace_id, decision_id) references public.decisions (workspace_id, id) on delete cascade,
  foreign key (workspace_id, principle_id) references public.principles (workspace_id, id)
);
create index decision_principles_principle_idx on public.decision_principles (workspace_id, principle_id);

-- How a principle's wording moved. Only private.change_principle writes here.
-- `cause` stays when the belief or decision itself is deleted.
create table public.principle_changes (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  principle_id uuid not null,
  statement_before text not null,
  statement_after text not null,
  why text not null check (why ~ '\S' and char_length(why) <= 10000),
  cause text not null check (cause in ('belief', 'decision', 'reworded')),
  belief_id uuid,
  decision_id uuid,
  author_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  check (belief_id is null or cause = 'belief'),
  check (decision_id is null or cause = 'decision'),
  foreign key (workspace_id, principle_id) references public.principles (workspace_id, id),
  foreign key (workspace_id, belief_id) references public.beliefs (workspace_id, id) on delete set null (belief_id),
  foreign key (workspace_id, decision_id) references public.decisions (workspace_id, id) on delete set null (decision_id)
);
create index principle_changes_principle_idx on public.principle_changes (workspace_id, principle_id, created_at);
create index principle_changes_belief_idx on public.principle_changes (workspace_id, belief_id);
create index principle_changes_decision_idx on public.principle_changes (workspace_id, decision_id);
create index principle_changes_author_idx on public.principle_changes (author_id);

-- Words are never changed, by anyone, whatever they are granted.

create function private.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% cannot be changed', tg_argv[0] using errcode = 'check_violation';
end;
$$;

create trigger sources_keep_words before update on public.sources
  for each row when (old.body is distinct from new.body or old.kind is distinct from new.kind)
  execute function private.refuse_change('The words of a source');

create trigger pieces_keep_words before update on public.pieces
  for each row when (
    (old.text, old.start_at, old.end_at, old.source_id, old.kind)
      is distinct from (new.text, new.start_at, new.end_at, new.source_id, new.kind)
  )
  execute function private.refuse_change('The words of a piece');

create trigger beliefs_keep_before before update on public.beliefs
  for each row when (
    (old.before_text, old.piece_id) is distinct from (new.before_text, new.piece_id)
  )
  execute function private.refuse_change('What was believed before');

-- A piece is its source's words, character for character: any range of a
-- transcript for a quote, the whole body for an observation or a usage fact.
create function private.check_piece_words() returns trigger
language plpgsql set search_path = '' as $$
declare
  source_kind text;
  source_body text;
begin
  select s.kind, s.body into source_kind, source_body
  from public.sources s
  where s.workspace_id = new.workspace_id and s.id = new.source_id;

  if not found then
    raise exception 'There is no such source' using errcode = 'foreign_key_violation';
  end if;
  if new.kind = 'quote' then
    if source_kind <> 'transcript' then
      raise exception 'A quote comes from a transcript' using errcode = 'check_violation';
    end if;
  elsif new.kind <> source_kind or new.start_at <> 0 or new.end_at <> char_length(source_body) then
    raise exception 'This piece covers its whole source' using errcode = 'check_violation';
  end if;
  if substring(source_body from new.start_at + 1 for new.end_at - new.start_at) is distinct from new.text then
    raise exception 'The text is not in the source at that place' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger pieces_check_words before insert on public.pieces
  for each row execute function private.check_piece_words();

create function private.keep_whole_source() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.pieces (workspace_id, source_id, kind, start_at, end_at, text)
  values (new.workspace_id, new.id, new.kind, 0, char_length(new.body), new.body);
  return null;
end;
$$;

create trigger sources_keep_whole after insert on public.sources
  for each row when (new.kind <> 'transcript')
  execute function private.keep_whole_source();

-- Deleting an ICP takes a piece's person and step with it, in one update.
create function private.leave_icp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.person_id := null;
  new.step_id := null;
  return new;
end;
$$;

create trigger pieces_leave_icp before update on public.pieces
  for each row when (old.icp_id is not null and new.icp_id is null)
  execute function private.leave_icp();

-- Only something that happened can hold a principle up. Checked from both
-- sides: when a belief is answered, and when a piece is called something else.
create function private.check_belief() returns trigger
language plpgsql set search_path = '' as $$
declare
  piece_what text;
begin
  if new.effect in ('supports', 'new') then
    -- The lock stops the piece being called something else meanwhile.
    select p.what into piece_what from public.pieces p
    where p.workspace_id = new.workspace_id and p.id = new.piece_id
    for share;
    if piece_what is distinct from 'happened' then
      raise exception 'Only something that happened can hold up a principle' using errcode = 'check_violation';
    end if;
  end if;
  if new.now_text is not null then
    new.answered_at := now();
  end if;
  return new;
end;
$$;

create trigger beliefs_check before insert or update on public.beliefs
  for each row execute function private.check_belief();

create function private.check_what() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.what = 'happened' and exists (
    select 1 from public.beliefs b
    where b.workspace_id = new.workspace_id and b.piece_id = new.id and b.effect in ('supports', 'new')
  ) then
    raise exception 'A principle rests on this as something that happened' using errcode = 'check_violation';
  end if;
  if old.what = 'request' and exists (
    select 1 from public.pieces p
    where p.workspace_id = new.workspace_id and p.resolves_piece_id = new.id
  ) then
    raise exception 'What was behind this request is already written' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger pieces_check_what before update on public.pieces
  for each row when (old.what is distinct from new.what)
  execute function private.check_what();

-- Who can do what. Members of a workspace reach its rows and nobody else does.

do $$
declare
  t text;
  mine constant text := 'workspace_id in (select m.workspace_id from public.workspace_members m where m.user_id = (select auth.uid()))';
begin
  foreach t in array array[
    'icps', 'people', 'journeys', 'steps', 'accounts', 'sources', 'pieces',
    'principles', 'beliefs', 'decisions', 'decision_principles', 'principle_changes'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy "members read" on public.%I for select to authenticated using (%s)', t, mine);
    if t <> 'principle_changes' then
      execute format('create policy "members add" on public.%I for insert to authenticated with check (%s)', t, mine);
    end if;
    if t not in ('principle_changes', 'beliefs') then
      execute format('create policy "members change" on public.%I for update to authenticated using (%s) with check (%s)', t, mine, mine);
    end if;
    if t not in ('principle_changes', 'beliefs', 'pieces') then
      execute format('create policy "members delete" on public.%I for delete to authenticated using (%s)', t, mine);
    end if;
  end loop;
end;
$$;

create policy "authors answer their own" on public.beliefs for update to authenticated
  using (
    author_id = (select auth.uid())
    and workspace_id in (select m.workspace_id from public.workspace_members m where m.user_id = (select auth.uid()))
  )
  with check (
    author_id = (select auth.uid())
    and workspace_id in (select m.workspace_id from public.workspace_members m where m.user_id = (select auth.uid()))
  );

-- An observation or a usage fact goes with its source, never by itself.
create policy "members delete quotes" on public.pieces for delete to authenticated
  using (
    kind = 'quote'
    and workspace_id in (select m.workspace_id from public.workspace_members m where m.user_id = (select auth.uid()))
  );

grant insert, delete on public.icps, public.people, public.journeys, public.steps, public.accounts,
  public.sources, public.decisions, public.decision_principles to authenticated;
grant update (name, description) on public.icps, public.people to authenticated;
grant update (name, position) on public.journeys, public.steps to authenticated;
grant update (name, icp_id) on public.accounts to authenticated;
grant update (title, account_id, happened_on) on public.sources to authenticated;
grant update (title, kind, note, outcome, what_happened) on public.decisions to authenticated;
grant update (was_wrong) on public.decision_principles to authenticated;

grant insert (id, workspace_id, source_id, kind, start_at, end_at, text, speaker) on public.pieces to authenticated;
grant update (speaker, what, icp_id, person_id, step_id, ask_next) on public.pieces to authenticated;
grant delete on public.pieces to authenticated;

-- The wording of a principle changes only through change_principle.
grant insert (id, workspace_id, statement, icp_id, person_id, step_id, hurts_person_id, hurts_step_id)
  on public.principles to authenticated;
grant update (icp_id, person_id, step_id, hurts_person_id, hurts_step_id) on public.principles to authenticated;
grant delete on public.principles to authenticated;

grant insert (id, workspace_id, piece_id, before_text) on public.beliefs to authenticated;
grant update (now_text, effect, principle_id) on public.beliefs to authenticated;
