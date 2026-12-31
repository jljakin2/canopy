-- Whether a rewording put the principle right: a contradiction or a missed
-- decision caused it. A plain rewording, or one a supporting piece led to, did
-- not. It stays when what caused the change is deleted.
alter table public.principle_changes add column corrects boolean not null default false;

update public.principle_changes c set corrects = true
where c.cause = 'decision' or exists (
  select 1 from public.beliefs b
  where b.workspace_id = c.workspace_id and b.id = c.belief_id and b.effect = 'contradicts'
);

create function private.mark_correction() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.corrects := new.cause = 'decision' or exists (
    select 1 from public.beliefs b
    where b.workspace_id = new.workspace_id and b.id = new.belief_id and b.effect = 'contradicts'
  );
  return new;
end;
$$;
revoke execute on function private.mark_correction() from public, anon, authenticated;

create trigger principle_changes_mark_correction before insert on public.principle_changes
  for each row execute function private.mark_correction();

-- What each answered belief does to its principle as it reads now, decided
-- here and nowhere else:
--   holds        the principle rests on it.
--   contradicts  it says the principle is wrong, and the principle has not been
--                put right since, or has been given the contradicted wording back.
--   earlier      it contradicted `contradicted_wording`, which has been put
--                right since. Counted neither way. The one that led to the new
--                wording holds it up instead, if it is something that happened.
-- `effect` stays what the person answered at the time, which the history tells.
create view public.principle_evidence with (security_invoker = true) as
select
  b.id, b.workspace_id, b.piece_id, b.principle_id, b.author_id,
  b.before_text, b.now_text, b.effect, b.answered_at,
  case
    when b.effect <> 'contradicts' then 'holds'
    when said.wording = pr.statement or not exists (
      select 1 from public.principle_changes c
      where c.workspace_id = b.workspace_id and c.principle_id = b.principle_id
        and c.corrects and c.created_at >= b.answered_at
    ) then 'contradicts'
    when p.what = 'happened' and exists (
      select 1 from public.principle_changes c where c.workspace_id = b.workspace_id and c.belief_id = b.id
    ) then 'holds'
    else 'earlier'
  end as bearing,
  case when b.effect = 'contradicts' then said.wording end as contradicted_wording
from public.beliefs b
join public.pieces p on p.workspace_id = b.workspace_id and p.id = b.piece_id
join public.principles pr on pr.workspace_id = b.workspace_id and pr.id = b.principle_id
-- The wording when it was answered is what the first change from then on replaced.
cross join lateral (
  select coalesce(
    (
      select c.statement_before from public.principle_changes c
      where c.workspace_id = b.workspace_id and c.principle_id = b.principle_id and c.created_at >= b.answered_at
      order by c.created_at limit 1
    ),
    pr.statement
  ) as wording
) said;

-- Whether a piece started a principle. It stays when the piece is deleted.
alter table public.principles add column started_by_piece boolean not null default false;

update public.principles p set started_by_piece = true
where exists (
  select 1 from public.beliefs b
  where b.workspace_id = p.workspace_id and b.principle_id = p.id and b.effect = 'new'
);

-- People are not granted the column, so this runs as its owner.
create function private.mark_started() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.principles set started_by_piece = true
  where workspace_id = new.workspace_id and id = new.principle_id;
  return null;
end;
$$;
revoke execute on function private.mark_started() from public, anon, authenticated;

create trigger beliefs_mark_started after insert or update on public.beliefs
  for each row when (new.effect = 'new')
  execute function private.mark_started();

create or replace view public.principle_basis with (security_invoker = true) as
select
  pr.id, pr.workspace_id, pr.statement, pr.icp_id, pr.person_id, pr.step_id,
  pr.hurts_person_id, pr.hurts_step_id, pr.created_at,
  (count(*) filter (where e.bearing = 'holds' and p.kind = 'quote'))::integer as quotes,
  (count(*) filter (where e.bearing = 'holds' and p.kind = 'usage'))::integer as usage_facts,
  (count(*) filter (where e.bearing = 'holds' and p.kind = 'observation'))::integer as observations,
  (count(distinct s.account_id) filter (where e.bearing = 'holds'))::integer as accounts,
  max(s.happened_on) filter (where e.bearing = 'holds') as last_on,
  (count(*) filter (where e.bearing = 'contradicts'))::integer as contradictions,
  pr.started_by_piece
from public.principles pr
left join public.principle_evidence e on e.workspace_id = pr.workspace_id and e.principle_id = pr.id
left join public.pieces p on p.workspace_id = e.workspace_id and p.id = e.piece_id
left join public.sources s on s.workspace_id = p.workspace_id and s.id = p.source_id
group by pr.id;

-- Changes a text that is edited where it stands, only if it still says what
-- the person started from. Returns what is stored afterwards: their text, also
-- when the same edit is sent again, or the one that got there first.
create function public.edit_text(p_table text, p_column text, p_id uuid, p_seen text, p_text text) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  stored text;
begin
  if (p_table || '.' || p_column) not in (
    'icps.name', 'icps.description', 'people.name', 'people.description',
    'journeys.name', 'steps.name', 'decisions.what_happened'
  ) then
    raise exception 'That is not edited in place' using errcode = 'check_violation';
  end if;
  execute format('select %I from public.%I where id = $1 for update', p_column, p_table) into stored using p_id;
  if stored is null then
    raise exception 'There is no such text' using errcode = 'PT404';
  end if;
  if stored <> p_seen then
    return stored;
  end if;
  execute format('update public.%I set %I = $1 where id = $2', p_table, p_column) using p_text, p_id;
  return p_text;
end;
$$;

revoke all on public.principle_evidence from anon, authenticated;
grant select on public.principle_evidence to authenticated, service_role;
revoke execute on function public.edit_text(text, text, uuid, text, text) from public, anon;
grant execute on function public.edit_text(text, text, uuid, text, text) to authenticated;

notify pgrst, 'reload schema';
