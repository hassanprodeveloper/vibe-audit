create or replace function public.deduct_credits(p_user_id uuid, p_amount integer)
returns integer
language plpgsql
security definer
as $$
declare new_balance integer;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'p_amount must be positive';
  end if;
  update public.user_credits set credits_balance = credits_balance - p_amount
   where user_id = p_user_id and credits_balance >= p_amount
   returning credits_balance into new_balance;
  return new_balance;
end;
$$;

create or replace function public.touch_profile(p_user_id uuid)
returns void language sql as $$ update public.profiles set updated_at = now() where id = p_user_id; $$;
