begin;

create function public.count_customers_with_balance(p_business uuid) returns integer
language sql stable security invoker set search_path = '' as $$
  select count(distinct d.client_id)::integer
  from public.debt_balances d
  where d.business_id = p_business and d.pending_amount > 0;
$$;
revoke all on function public.count_customers_with_balance(uuid) from public, anon, authenticated, service_role;
grant execute on function public.count_customers_with_balance(uuid) to authenticated;

commit;
