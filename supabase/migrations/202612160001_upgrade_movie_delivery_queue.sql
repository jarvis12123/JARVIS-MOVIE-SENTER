
-- J.A.R.V.I.S. Movie Center
-- Safe upgrade for the existing delivery task queue.
-- Existing tasks are preserved.

begin;

alter table public.jarvis_movie_delivery_tasks
  add column if not exists worker_instance_id text,
  add column if not exists claimed_at timestamptz,
  add column if not exists lease_expires_at timestamptz,
  add column if not exists attempt_count integer not null default 0,
  add column if not exists max_attempts integer not null default 3,
  add column if not exists next_retry_at timestamptz,
  add column if not exists started_at timestamptz,
  add column if not exists completed_at timestamptz;

-- Validate task states.
alter table public.jarvis_movie_delivery_tasks
  drop constraint if exists jarvis_movie_delivery_tasks_status_check;

alter table public.jarvis_movie_delivery_tasks
  add constraint jarvis_movie_delivery_tasks_status_check
  check (status in (
    'queued',
    'processing',
    'sending',
    'sent',
    'failed',
    'cancelled'
  ));

alter table public.jarvis_movie_delivery_tasks
  add constraint jarvis_movie_delivery_attempts_check
  check (
    attempt_count >= 0
    and max_attempts between 1 and 5
  );

create index if not exists
  jarvis_movie_delivery_queue_idx
on public.jarvis_movie_delivery_tasks
  (status, next_retry_at, created_at);

create index if not exists
  jarvis_movie_delivery_lease_idx
on public.jarvis_movie_delivery_tasks
  (lease_expires_at)
where status in ('processing', 'sending');

-- Claim exactly one eligible task atomically.
create or replace function public.claim_next_jarvis_movie_delivery_task(
  p_worker_id text
)
returns setof public.jarvis_movie_delivery_tasks
language plpgsql
security definer
set search_path = public
as $function$
begin
  if p_worker_id is null
     or length(trim(p_worker_id)) < 3
     or length(p_worker_id) > 100 then
    raise exception 'Invalid worker ID';
  end if;

  return query
  with candidate as (
    select task_id
    from public.jarvis_movie_delivery_tasks
    where (
      status = 'queued'
      or (
        status = 'failed'
        and attempt_count < max_attempts
        and next_retry_at <= now()
      )
    )
    and (next_retry_at is null or next_retry_at <= now())
    order by created_at
    for update skip locked
    limit 1
  )
  update public.jarvis_movie_delivery_tasks t
  set
    status = 'processing',
    worker_instance_id = p_worker_id,
    claimed_at = now(),
    lease_expires_at = now() + interval '5 minutes',
    started_at = coalesce(started_at, now()),
    attempt_count = attempt_count + 1,
    updated_at = now(),
    error_message = null
  from candidate
  where t.task_id = candidate.task_id
  returning t.*;
end;
$function$;

-- Update task state only by the worker that owns its lease.
create or replace function public.update_jarvis_movie_delivery_task(
  p_task_id uuid,
  p_worker_id text,
  p_status text,
  p_error text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $function$
declare
  affected integer;
begin
  if p_status not in (
    'processing',
    'sending',
    'sent',
    'failed'
  ) then
    raise exception 'Invalid task status';
  end if;

  update public.jarvis_movie_delivery_tasks
  set
    status = p_status,
    error_message = case
      when p_status = 'failed'
        then left(coalesce(p_error, 'Delivery failed'), 500)
      else null
    end,
    completed_at = case
      when p_status in ('sent', 'failed') then now()
      else completed_at
    end,
    lease_expires_at = case
      when p_status in ('sent', 'failed') then null
      else now() + interval '5 minutes'
    end,
    updated_at = now()
  where task_id = p_task_id
    and worker_instance_id = p_worker_id
    and status in ('processing', 'sending');

  get diagnostics affected = row_count;
  return affected = 1;
end;
$function$;

-- Restrict RPC execution to the trusted service role.
revoke all on function
  public.claim_next_jarvis_movie_delivery_task(text)
from public, anon, authenticated;

revoke all on function
  public.update_jarvis_movie_delivery_task(uuid, text, text, text)
from public, anon, authenticated;

grant execute on function
  public.claim_next_jarvis_movie_delivery_task(text)
to service_role;

grant execute on function
  public.update_jarvis_movie_delivery_task(uuid, text, text, text)
to service_role;

commit;
