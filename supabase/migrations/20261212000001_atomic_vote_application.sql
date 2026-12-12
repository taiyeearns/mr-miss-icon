-- Task 28: Atomic, idempotent Paystack vote verification & stale abandonment helpers

create or replace function public.apply_verified_vote_transaction(
  p_reference text,
  p_paystack_status text,
  p_channel text,
  p_paid_at timestamptz,
  p_webhook_received_at timestamptz,
  p_paid_amount_kobo integer,
  p_gateway_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tx public.vote_transactions%rowtype;
  v_now timestamptz := now();
begin
  select *
    into v_tx
    from public.vote_transactions
   where reference = p_reference
   for update;

  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  -- Idempotency check: if already applied, do nothing and succeed cleanly
  if v_tx.votes_applied_at is not null or v_tx.status = 'success' then
    return jsonb_build_object(
      'ok', true,
      'alreadyApplied', true,
      'status', v_tx.status,
      'quantity', v_tx.quantity
    );
  end if;

  if v_tx.status = 'refunded' then
    return jsonb_build_object('ok', false, 'reason', 'refunded');
  end if;

  if p_paid_amount_kobo is null or p_paid_amount_kobo < v_tx.amount_kobo then
    return jsonb_build_object('ok', false, 'reason', 'amount_mismatch');
  end if;

  update public.vote_transactions
     set status = 'success',
         paystack_reference = coalesce(paystack_reference, p_reference),
         paystack_status = coalesce(p_paystack_status, 'success'),
         channel = coalesce(nullif(trim(p_channel), ''), channel),
         paid_at = coalesce(paid_at, p_paid_at, v_now),
         webhook_received_at = coalesce(webhook_received_at, p_webhook_received_at),
         votes_applied_at = v_now,
         metadata = coalesce(metadata, '{}'::jsonb) || coalesce(p_gateway_metadata, '{}'::jsonb)
   where id = v_tx.id;

  if v_tx.target_type = 'contestant' and v_tx.contestant_id is not null then
    update public.contestants
       set cached_votes = cached_votes + v_tx.quantity
     where id = v_tx.contestant_id;
  elsif v_tx.target_type = 'award_nominee' and v_tx.nominee_id is not null then
    update public.award_nominees
       set cached_votes = cached_votes + v_tx.quantity
     where id = v_tx.nominee_id;
  end if;

  return jsonb_build_object(
    'ok', true,
    'alreadyApplied', false,
    'status', 'success',
    'quantity', v_tx.quantity
  );
end;
$$;

create or replace function public.mark_stale_pending_votes_abandoned()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count integer;
begin
  update public.vote_transactions
     set status = 'abandoned'
   where status = 'pending'
     and votes_applied_at is null
     and created_at < (now() - interval '24 hours');

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.apply_verified_vote_transaction(text, text, text, timestamptz, timestamptz, integer, jsonb) from public, anon, authenticated;
grant execute on function public.apply_verified_vote_transaction(text, text, text, timestamptz, timestamptz, integer, jsonb) to service_role;

revoke all on function public.mark_stale_pending_votes_abandoned() from public, anon, authenticated;
grant execute on function public.mark_stale_pending_votes_abandoned() to service_role;
