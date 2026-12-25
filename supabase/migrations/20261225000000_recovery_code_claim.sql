-- 복구 코드 확인과 소비를 한 번에: 맞는 코드를 확인하는 그 순간 새 코드로 바꿉니다.
-- 확인(verify_recovery_code)과 교체(replace_recovery_code)가 따로라, 교체 전에 같은 코드로 온 요청이 둘 다 통과하던 것을 막습니다.

-- 아이디와 코드 해시가 맞으면 코드를 새 해시로 바꾸고 회원 id를 돌려줍니다. 5번 틀리면 15분 잠급니다.
create function public.claim_recovery_code(p_username text, p_code_hash text, p_new_code_hash text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_row private.recovery_codes%rowtype;
begin
  -- 행을 잠가, 같은 코드로 동시에 온 요청은 앞 요청이 코드를 바꾼 뒤에 비교하게 합니다.
  select * into v_row from private.recovery_codes where username = p_username for update;
  if not found then
    return null;
  end if;
  if v_row.locked_until is not null and v_row.locked_until > now() then
    raise exception 'Recovery locked';
  end if;
  if v_row.code_hash <> p_code_hash then
    update private.recovery_codes
      set failed_attempts = case when v_row.failed_attempts + 1 >= 5 then 0 else v_row.failed_attempts + 1 end,
          locked_until = case when v_row.failed_attempts + 1 >= 5 then now() + interval '15 minutes' else null end
      where user_id = v_row.user_id;
    return null;
  end if;
  update private.recovery_codes
    set code_hash = p_new_code_hash, failed_attempts = 0, updated_at = now()
    where user_id = v_row.user_id;
  return v_row.user_id;
end;
$$;

revoke all on function public.claim_recovery_code(text, text, text) from public, anon, authenticated;
grant execute on function public.claim_recovery_code(text, text, text) to service_role;
