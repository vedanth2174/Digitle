begin;

create table if not exists public.digitle_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  play_day date not null,
  guesses jsonb not null check (
    jsonb_typeof(guesses) = 'array' and jsonb_array_length(guesses) between 1 and 10
  ),
  primary key (user_id, play_day)
);

alter table public.digitle_progress enable row level security;
revoke all on public.digitle_progress from anon, authenticated;
grant select on public.digitle_progress to authenticated;

drop policy if exists digitle_read_own on public.digitle_progress;
create policy digitle_read_own on public.digitle_progress for select to authenticated
using ((select auth.uid()) = user_id);

create or replace function public.digitle_save(p_day date, p_guesses jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  player uuid := auth.uid();
  elapsed integer := p_day - date '1970-01-01';
  index_number integer := ((elapsed::bigint * 173 + 947) % 4536 + 4536) % 4536;
  answer text := (1 + index_number / 504)::text;
  available text := replace('0123456789', answer, '');
  group_size integer;
  position_number integer;
  item jsonb;
  guess text;
  verified jsonb := '[]'::jsonb;
  correct_count integer;
  inplace_count integer := 0;
  digit_position integer;
begin
  if player is null or p_day is null or p_day > (now() at time zone 'UTC')::date
     or p_guesses is null or jsonb_typeof(p_guesses) <> 'array' then
    raise exception 'Invalid Digitle progress';
  end if;
  if jsonb_array_length(p_guesses) not between 1 and 10 then
    raise exception 'Invalid guess count';
  end if;

  index_number := index_number % 504;
  foreach group_size in array array[56, 7, 1] loop
    position_number := index_number / group_size + 1;
    answer := answer || substr(available, position_number, 1);
    available := overlay(available placing '' from position_number for 1);
    index_number := index_number % group_size;
  end loop;

  for item in select value from jsonb_array_elements(p_guesses) loop
    guess := item->>'value';
    if inplace_count = 4 or guess is null or guess !~ '^[1-9][0-9]{3}$'
       or (select count(distinct digit) from regexp_split_to_table(guess, '') as digits(digit)) <> 4 then
      raise exception 'Invalid Digitle guess';
    end if;
    correct_count := 0;
    inplace_count := 0;
    for digit_position in 1..4 loop
      if strpos(answer, substr(guess, digit_position, 1)) > 0 then
        correct_count := correct_count + 1;
      end if;
      if substr(answer, digit_position, 1) = substr(guess, digit_position, 1) then
        inplace_count := inplace_count + 1;
      end if;
    end loop;
    verified := verified || jsonb_build_array(jsonb_build_object(
      'value', guess, 'correct', correct_count, 'inPlace', inplace_count
    ));
  end loop;

  insert into public.digitle_progress as existing (user_id, play_day, guesses)
  values (player, p_day, verified)
  on conflict (user_id, play_day) do update set guesses = excluded.guesses
  where existing.guesses->-1->>'inPlace' <> '4'
    and (excluded.guesses->-1->>'inPlace' = '4'
        or jsonb_array_length(excluded.guesses) > jsonb_array_length(existing.guesses));

  return (select guesses from public.digitle_progress where user_id = player and play_day = p_day);
end;
$$;

revoke all on function public.digitle_save(date, jsonb) from public, anon;
grant execute on function public.digitle_save(date, jsonb) to authenticated;
commit;
