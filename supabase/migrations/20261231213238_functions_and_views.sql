-- Writes that touch several tables at once, and the two readings of the data
-- every screen must agree on.
--
-- change_principle and resolve_request write what people are not granted
-- directly, so they run as their owner, live in the private schema and check
-- membership themselves. The API reaches them through the plain functions of
-- the same name in public.

grant usage on schema private to authenticated;

create function private.is_member(workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = workspace and m.user_id = (select auth.uid())
  );
$$;

-- Rewords a principle and writes its history in the same breath. p_seen is the
-- wording the person was looking at: if it has moved since, nothing is written.
create function private.change_principle(
  p_principle uuid, p_seen text, p_statement text, p_why text, p_belief uuid, p_decision uuid
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  target public.principles;
  change_id uuid;
begin
  select * into target from public.principles p
  where p.id = p_principle and private.is_member(p.workspace_id)
  for update;
  if not found then
    raise exception 'There is no such principle' using errcode = 'PT404';
  end if;
  if target.statement is distinct from p_seen then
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

create function public.change_principle(
  p_principle uuid, p_seen text, p_statement text, p_why text,
  p_belief uuid default null, p_decision uuid default null
) returns uuid
language sql security invoker set search_path = '' as $$
  select private.change_principle(p_principle, p_seen, p_statement, p_why, p_belief, p_decision);
$$;

-- What was really behind a request, and what showed it: a new observation,
-- linked to the request, which then goes through the questions itself. It is
-- about the same customer company. The request is not touched.
create function private.resolve_request(
  p_piece uuid, p_title text, p_really text, p_shown_by text, p_happened_on date
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  request public.pieces;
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

create function public.resolve_request(
  p_piece uuid, p_title text, p_really text, p_shown_by text, p_happened_on date default null
) returns uuid
language sql security invoker set search_path = '' as $$
  select private.resolve_request(p_piece, p_title, p_really, p_shown_by, p_happened_on);
$$;

-- The second half of the third question. 'new' writes the principle there was
-- none for, on p_icp. 'supports' and 'contradicts' point at p_principle, and
-- with p_statement also reword it. No effect is an answer too. Returns the principle.
create function public.answer_belief(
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
begin
  select * into belief from public.beliefs b where b.id = p_belief for update;
  if not found then
    raise exception 'There is no such belief' using errcode = 'PT404';
  end if;
  if p_now is null then
    raise exception 'Say what you believe now' using errcode = 'check_violation';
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

-- A principle nobody had, written because a decision missed.
create function public.write_missing_principle(
  p_decision uuid,
  p_statement text,
  p_icp uuid,
  p_person uuid default null,
  p_step uuid default null,
  p_hurts_person uuid default null,
  p_hurts_step uuid default null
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
    (workspace_id, statement, icp_id, person_id, step_id, hurts_person_id, hurts_step_id)
  values (workspace, p_statement, p_icp, p_person, p_step, p_hurts_person, p_hurts_step)
  returning id into new_principle;
  insert into public.decision_principles (workspace_id, decision_id, principle_id, was_missing)
  values (workspace, p_decision, new_principle, true);
  return new_principle;
end;
$$;

-- A decision and the principles it relied on, together or not at all.
create function public.record_decision(
  p_workspace uuid, p_title text, p_kind text, p_note text, p_principles uuid[]
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_decision uuid;
begin
  insert into public.decisions (workspace_id, title, kind, note)
  values (p_workspace, p_title, p_kind, p_note)
  returning id into new_decision;
  insert into public.decision_principles (workspace_id, decision_id, principle_id)
  select distinct p_workspace, new_decision, chosen from unnest(p_principles) as chosen;
  return new_decision;
end;
$$;

-- Puts a journey's steps in the order given.
create function public.order_steps(p_journey uuid, p_steps uuid[]) returns void
language sql security invoker set search_path = '' as $$
  update public.steps s set position = o.place
  from unnest(p_steps) with ordinality as o (id, place)
  where s.id = o.id and s.journey_id = p_journey;
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function
  private.is_member(uuid),
  private.change_principle(uuid, text, text, text, uuid, uuid),
  private.resolve_request(uuid, text, text, text, date)
  to authenticated;

revoke execute on function
  public.change_principle(uuid, text, text, text, uuid, uuid),
  public.resolve_request(uuid, text, text, text, date),
  public.answer_belief(uuid, text, text, uuid, text, text, text, uuid, uuid, uuid, uuid, uuid),
  public.write_missing_principle(uuid, text, uuid, uuid, uuid, uuid, uuid),
  public.record_decision(uuid, text, text, text, uuid[]),
  public.order_steps(uuid, uuid[])
  from public, anon;
grant execute on function
  public.change_principle(uuid, text, text, text, uuid, uuid),
  public.resolve_request(uuid, text, text, text, date),
  public.answer_belief(uuid, text, text, uuid, text, text, text, uuid, uuid, uuid, uuid, uuid),
  public.write_missing_principle(uuid, text, uuid, uuid, uuid, uuid, uuid),
  public.record_decision(uuid, text, text, text, uuid[]),
  public.order_steps(uuid, uuid[])
  to authenticated;

-- Which question a piece is waiting on:
--   what, whose, behind (a request nobody has explained yet), belief,
--   ask (parked: a question for the next conversation), done.
create view public.review_pieces with (security_invoker = true) as
select
  p.id, p.workspace_id, p.source_id, p.kind, p.text, p.speaker, p.what,
  p.icp_id, p.person_id, p.step_id, p.ask_next, p.resolves_piece_id, p.shown_by, p.created_at,
  s.kind as source_kind, s.title as source_title, s.happened_on, s.account_id, a.name as account_name,
  case
    when p.what is null then 'what'
    when p.what = 'request' and exists (
      select 1 from public.pieces r where r.workspace_id = p.workspace_id and r.resolves_piece_id = p.id
    ) then 'done'
    when p.what <> 'request' and exists (
      select 1 from public.beliefs b
      where b.workspace_id = p.workspace_id and b.piece_id = p.id and b.now_text is not null
    ) then 'done'
    when p.icp_id is null and p.ask_next is null then 'whose'
    when p.icp_id is null then 'ask'
    when p.what = 'request' then 'behind'
    else 'belief'
  end as stage
from public.pieces p
join public.sources s on s.workspace_id = p.workspace_id and s.id = p.source_id
left join public.accounts a on a.workspace_id = s.workspace_id and a.id = s.account_id;

-- What each principle rests on. All three counts at zero is a bet. Strength is
-- `accounts`, distinct customer companies, never the number of quotes.
create view public.principle_basis with (security_invoker = true) as
select
  pr.id, pr.workspace_id, pr.statement, pr.icp_id, pr.person_id, pr.step_id,
  pr.hurts_person_id, pr.hurts_step_id, pr.created_at,
  (count(*) filter (where b.effect <> 'contradicts' and p.kind = 'quote'))::integer as quotes,
  (count(*) filter (where b.effect <> 'contradicts' and p.kind = 'usage'))::integer as usage_facts,
  (count(*) filter (where b.effect <> 'contradicts' and p.kind = 'observation'))::integer as observations,
  (count(distinct s.account_id) filter (where b.effect <> 'contradicts'))::integer as accounts,
  max(s.happened_on) filter (where b.effect <> 'contradicts') as last_on,
  (count(*) filter (where b.effect = 'contradicts'))::integer as contradictions
from public.principles pr
left join public.beliefs b on b.workspace_id = pr.workspace_id and b.principle_id = pr.id
left join public.pieces p on p.workspace_id = b.workspace_id and p.id = b.piece_id
left join public.sources s on s.workspace_id = p.workspace_id and s.id = p.source_id
group by pr.id;

revoke all on public.review_pieces, public.principle_basis from anon, authenticated;
grant select on public.review_pieces, public.principle_basis to authenticated, service_role;
