-- Preserve existing tasks. Store source URL privately for worker resolution.
begin;

alter table public.jarvis_movie_delivery_tasks
  add column if not exists source_url text;

-- Worker resolution must only access tasks through trusted server-side code.
-- Do not grant browser roles access to this column.

create index if not exists
  jarvis_movie_delivery_worker_task_idx
on public.jarvis_movie_delivery_tasks
  (task_id, worker_instance_id, status);

-- Fix failed-task retry eligibility and recover expired worker leases.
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
    select t.task_id
    from public.jarvis_movie_delivery_tasks t
    where
      (
        t.status = 'queued'
        or (
          t.status = 'failed'
          and t.attempt_count < t.max_attempts
          and (
            t.next_retry_at is null
            or t.next_retry_at <= now()
          )
        )
        or (
          t.status in ('processing', 'sending')
          and t.lease_expires_at < now()
          and t.attempt_count < t.max_attempts
        )
      )
    order by t.created_at
    for update skip locked
    limit 1
  )
  update public.jarvis_movie_delivery_tasks t
  set
    status = 'processing',
    worker_instance_id = p_worker_id,
    claimed_at = now(),
    lease_expires_at = now() + interval '5 minutes',
    started_at = coalesce(t.started_at, now()),
    attempt_count = t.attempt_count + 1,
    next_retry_at = null,
    completed_at = null,
    updated_at = now(),
    error_message = null
  from candidate
  where t.task_id = candidate.task_id
  returning t.*;
end;
$function$;

revoke all on function
  public.claim_next_jarvis_movie_delivery_task(text)
from public, anon, authenticated;

grant execute on function
  public.claim_next_jarvis_movie_delivery_task(text)
to service_role;

commit;
