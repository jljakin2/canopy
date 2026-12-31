-- A write whose answer was lost can be sent again: the same write returns what
-- the first one made, and a different one under the same id is refused (PT412).
-- The functions that gain an argument are dropped first, or the API could not
-- tell the two versions apart.

-- People can be put in order, as journeys and steps can.
alter table public.people add column position integer not null default 0;
grant update (position) on public.people to authenticated;

-- A principle that no belief and no decision points at can be deleted, and its
-- history goes with it. Beliefs and decisions still hold a principle in place.
alter table public.principle_changes
  drop constraint principle_changes_workspace_id_principle_id_fkey,
  add constraint principle_changes_workspace_id_principle_id_fkey
    foreign key (workspace_id, principle_id) references public.principles (workspace_id, id) on delete cascade;

-- What a person came to believe is answered once.
create trigger beliefs_keep_answer before update on public.beliefs
  for each row when (
    old.now_text is not null
    and (old.now_text, old.effect, old.principle_id) is distinct from (new.now_text, new.effect, new.principle_id)
  )
  execute function private.refuse_change('An answered belief');

create or replace function private.change_principle(
  p_principle uuid, p_seen text, p_statement text, p_why text, p_belief uuid, p_decision uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target public.principles;
  latest public.principle_changes;
  change_id uuid;
begin
  select * into target from public.principles p
  where p.id = p_principle and private.is_member(p.workspace_id)
  for update;
  if not found then
    raise exception 'There is no such principle' using errcode = 'PT404';
  end if;
  if target.statement is distinct from p_seen then
    select * into latest from public.principle_changes c
    where c.workspace_id = target.workspace_id and c.principle_id = target.id
    order by c.created_at desc limit 1;
    -- The same change sent again.
    if (latest.statement_before, latest.statement_after, latest.why, latest.belief_id, latest.decision_id, latest.author_id)
      is not distinct from (p_seen, p_statement, p_why, p_belief, p_decision, (select auth.uid()))
      and target.statement = p_statement
    then
      return latest.id;
    end if;
    raise exception 'The principle has changed since it was read' using errcode = 'PT409';
  end if;
  if target.statement = p_statement then
    raise exception 'The wording is the same' using errcode = 'check_violation';
  end if;
  if p_belief is not null and p_decision is not null then
    raise exception 'A change has one cause' using errcode = 'check_violation';
  end if;
  if p_belief is not null and not exists (
    select 1 from public.beliefs b
    where b.id = p_belief and b.workspace_id = target.workspace_id and b.principle_id = target.id
  ) then
    raise exception 'That belief is not about this principle' using errcode = 'check_violation';
  end if;
  if p_decision is not null and not exists (
    select 1 from public.decision_principles d
    where d.decision_id = p_decision and d.workspace_id = target.workspace_id and d.principle_id = target.id
  ) then
    raise exception 'That decision did not rely on this principle' using errcode = 'check_violation';
  end if;

  update public.principles set statement = p_statement where id = target.id;
  insert into public.principle_changes
    (workspace_id, principle_id, statement_before, statement_after, why, cause, belief_id, decision_id, author_id)
  values (
    target.workspace_id, target.id, target.statement, p_statement, p_why,
    case when p_belief is not null then 'belief' when p_decision is not null then 'decision' else 'reworded' end,
    p_belief, p_decision, (select auth.uid())
  )
  returning id into change_id;
  return change_id;
end;
$$;

create or replace function private.resolve_request(
  p_piece uuid, p_title text, p_really text, p_shown_by text, p_happened_on date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  request public.pieces;
  earlier public.pieces;
  new_source uuid;
  new_piece uuid;
begin
  select * into request from public.pieces p
  where p.id = p_piece and private.is_member(p.workspace_id)
  for update;
  if not found then
    raise exception 'There is no such piece' using errcode = 'PT404';
  end if;
  if request.what is distinct from 'request' then
    raise exception 'Only a request has something behind it' using errcode = 'check_violation';
  end if;
  if p_shown_by is null then
    raise exception 'Say what showed it' using errcode = 'check_violation';
  end if;

  select * into earlier from public.pieces p
  where p.workspace_id = request.workspace_id and p.resolves_piece_id = request.id;
  if found then
    if (earlier.text, earlier.shown_by) is not distinct from (p_really, p_shown_by) then
      return earlier.id;
    end if;
    raise exception 'This request is already explained' using errcode = 'PT412';
  end if;

  insert into public.sources (workspace_id, kind, title, account_id, happened_on, body)
  select request.workspace_id, 'observation', p_title, s.account_id, coalesce(p_happened_on, current_date), p_really
  from public.sources s where s.id = request.source_id
  returning id into new_source;

  -- The source's own trigger has made the piece.
  update public.pieces set resolves_piece_id = request.id, shown_by = p_shown_by
  where workspace_id = request.workspace_id and source_id = new_source
  returning id into new_piece;
  return new_piece;
end;
$$;

create or replace function public.answer_belief(
  p_belief uuid,
  p_now text,
  p_effect text default null,
  p_principle uuid default null,
  p_statement text default null,
  p_seen text default null,
  p_why text default null,
  p_icp uuid default null,
  p_person uuid default null,
  p_step uuid default null,
  p_hurts_person uuid default null,
  p_hurts_step uuid default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  belief public.beliefs;
  target uuid := p_principle;
  same boolean;
begin
  -- The lock makes a second answer wait for the first, and then see it.
  select * into belief from public.beliefs b where b.id = p_belief for update;
  if not found then
    raise exception 'There is no such belief' using errcode = 'PT404';
  end if;
  if p_now is null then
    raise exception 'Say what you believe now' using errcode = 'check_violation';
  end if;

  if belief.now_text is not null then
    same := (belief.now_text, belief.effect) is not distinct from (p_now, p_effect);
    if p_effect = 'new' then
      -- The wording it was first written with, whatever it says now.
      same := same and p_statement is not distinct from coalesce(
        (select c.statement_before from public.principle_changes c
         where c.workspace_id = belief.workspace_id and c.principle_id = belief.principle_id
         order by c.created_at limit 1),
        (select p.statement from public.principles p where p.id = belief.principle_id)
      );
    else
      same := same and belief.principle_id is not distinct from p_principle
        and (p_statement is null or exists (
          select 1 from public.principle_changes c
          where c.workspace_id = belief.workspace_id and c.belief_id = belief.id and c.statement_after = p_statement
        ));
    end if;
    if same then
      return belief.principle_id;
    end if;
    raise exception 'This is already answered' using errcode = 'PT412';
  end if;

  if p_effect = 'new' then
    insert into public.principles
      (workspace_id, statement, icp_id, person_id, step_id, hurts_person_id, hurts_step_id)
    values (belief.workspace_id, p_statement, p_icp, p_person, p_step, p_hurts_person, p_hurts_step)
    returning id into target;
  end if;

  update public.beliefs set now_text = p_now, effect = p_effect, principle_id = target
  where id = belief.id;

  if p_effect in ('supports', 'contradicts') and p_statement is not null then
    perform public.change_principle(target, p_seen, p_statement, p_why, belief.id, null);
  end if;
  return target;
end;
$$;

drop function public.write_missing_principle(uuid, text, uuid, uuid, uuid, uuid, uuid);
create function public.write_missing_principle(
  p_decision uuid,
  p_statement text,
  p_icp uuid,
  p_person uuid default null,
  p_step uuid default null,
  p_hurts_person uuid default null,
  p_hurts_step uuid default null,
  p_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  workspace uuid;
  new_principle uuid;
begin
  select d.workspace_id into workspace from public.decisions d where d.id = p_decision and d.outcome = 'missed';
  if not found then
    raise exception 'There is no such missed decision' using errcode = 'PT404';
  end if;
  insert into public.principles
    (id, workspace_id, statement, icp_id, person_id, step_id, hurts_person_id, hurts_step_id)
  values (
    coalesce(p_id, gen_random_uuid()), workspace, p_statement, p_icp, p_person, p_step, p_hurts_person, p_hurts_step
  )
  on conflict (id) do nothing
  returning id into new_principle;

  if new_principle is null then
    if exists (
      select 1 from public.principles p
      join public.decision_principles d on d.workspace_id = p.workspace_id and d.principle_id = p.id
      where p.id = p_id and d.decision_id = p_decision and d.was_missing
        and (p.statement, p.icp_id, p.person_id, p.step_id, p.hurts_person_id, p.hurts_step_id)
          is not distinct from (p_statement, p_icp, p_person, p_step, p_hurts_person, p_hurts_step)
    ) then
      return p_id;
    end if;
    raise exception 'This id is already used' using errcode = 'PT412';
  end if;

  insert into public.decision_principles (workspace_id, decision_id, principle_id, was_missing)
  values (workspace, p_decision, new_principle, true);
  return new_principle;
end;
$$;

drop function public.record_decision(uuid, text, text, text, uuid[]);
create function public.record_decision(
  p_workspace uuid, p_title text, p_kind text, p_note text, p_principles uuid[], p_id uuid default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_decision uuid;
begin
  insert into public.decisions (id, workspace_id, title, kind, note)
  values (coalesce(p_id, gen_random_uuid()), p_workspace, p_title, p_kind, p_note)
  on conflict (id) do nothing
  returning id into new_decision;

  if new_decision is null then
    if exists (
      select 1 from public.decisions d
      where d.id = p_id and d.workspace_id = p_workspace and (d.title, d.kind, d.note) = (p_title, p_kind, p_note)
        and array(
          select dp.principle_id from public.decision_principles dp
          where dp.workspace_id = d.workspace_id and dp.decision_id = d.id and not dp.was_missing order by 1
        ) = array(select distinct chosen from unnest(p_principles) as chosen order by 1)
    ) then
      return p_id;
    end if;
    raise exception 'This id is already used' using errcode = 'PT412';
  end if;

  insert into public.decision_principles (workspace_id, decision_id, principle_id)
  select distinct p_workspace, new_decision, chosen from unnest(p_principles) as chosen;
  return new_decision;
end;
$$;

revoke execute on function
  public.write_missing_principle(uuid, text, uuid, uuid, uuid, uuid, uuid, uuid),
  public.record_decision(uuid, text, text, text, uuid[], uuid)
  from public, anon;
grant execute on function
  public.write_missing_principle(uuid, text, uuid, uuid, uuid, uuid, uuid, uuid),
  public.record_decision(uuid, text, text, text, uuid[], uuid)
  to authenticated;

notify pgrst, 'reload schema';
