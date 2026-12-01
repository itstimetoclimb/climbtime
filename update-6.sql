-- Climb Time update 6: friend requests, blocking, direct messages, notification settings, phone (push) alerts.
-- Run update-5.sql first. Paste this into Supabase > SQL Editor > New query, then Run.

-- ---------- Friends become mutual, added by request ----------
insert into public.friendships (user_id, friend_id)
  select friend_id, user_id from public.friendships on conflict do nothing;

create table if not exists public.friend_requests (
  from_id uuid not null references public.profiles on delete cascade,
  to_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_id, to_id),
  check (from_id <> to_id)
);
create table if not exists public.blocks (
  user_id uuid not null references public.profiles on delete cascade,
  blocked_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id),
  check (user_id <> blocked_id)
);

create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from blocks where (user_id = a and blocked_id = b) or (user_id = b and blocked_id = a))
$$;
create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friendships where user_id = a and friend_id = b)
$$;

alter table public.friend_requests enable row level security;
alter table public.blocks enable row level security;
grant select, insert, delete on public.friend_requests to authenticated;
grant select, insert, delete on public.blocks to authenticated;
create policy "see my requests" on public.friend_requests for select to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "send request" on public.friend_requests for insert to authenticated
  with check (from_id = auth.uid() and not public.is_blocked(from_id, to_id) and not public.are_friends(from_id, to_id));
create policy "cancel or decline request" on public.friend_requests for delete to authenticated using (from_id = auth.uid() or to_id = auth.uid());
create policy "see my blocks" on public.blocks for select to authenticated using (user_id = auth.uid());
create policy "unblock" on public.blocks for delete to authenticated using (user_id = auth.uid());

-- Friends can no longer be added directly; it happens when a request is accepted.
drop policy if exists "add friend" on public.friendships;

create or replace function public.accept_friend(other uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from friend_requests where from_id = other and to_id = auth.uid()) then
    raise exception 'That friend request is gone.';
  end if;
  delete from friend_requests where (from_id = other and to_id = auth.uid()) or (from_id = auth.uid() and to_id = other);
  insert into friendships (user_id, friend_id) values (auth.uid(), other), (other, auth.uid()) on conflict do nothing;
  insert into notifications (user_id, actor_id, kind) values (other, auth.uid(), 'accept');
end $$;

create or replace function public.remove_friend(other uuid) returns void
language sql security definer set search_path = public as $$
  delete from friendships where (user_id = auth.uid() and friend_id = other) or (user_id = other and friend_id = auth.uid());
$$;

create or replace function public.block_user(other uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into blocks (user_id, blocked_id) values (auth.uid(), other) on conflict do nothing;
  delete from friendships where (user_id = auth.uid() and friend_id = other) or (user_id = other and friend_id = auth.uid());
  delete from friend_requests where (from_id = auth.uid() and to_id = other) or (from_id = other and to_id = auth.uid());
end $$;
grant execute on function public.accept_friend(uuid), public.remove_friend(uuid), public.block_user(uuid) to authenticated;

-- ---------- Direct messages (stored in messages with community 'dm:<id>:<id>') ----------
create or replace function public.dm_member(room text) returns boolean
language sql stable as $$
  select room like 'dm:%' and (split_part(room, ':', 2) = auth.uid()::text or split_part(room, ':', 3) = auth.uid()::text)
$$;
create or replace function public.dm_allowed(room text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare a uuid; b uuid; other uuid;
begin
  if room not like 'dm:%' then return false; end if;
  a := split_part(room, ':', 2)::uuid; b := split_part(room, ':', 3)::uuid;
  if auth.uid() = a then other := b; elsif auth.uid() = b then other := a; else return false; end if;
  return are_friends(auth.uid(), other) and not is_blocked(auth.uid(), other);
end $$;

drop policy if exists "read chat" on public.messages;
create policy "read chat" on public.messages for select to authenticated
  using (community not like 'dm:%' or public.dm_member(community));
drop policy if exists "send chat" on public.messages;
create policy "send chat" on public.messages for insert to authenticated
  with check (user_id = auth.uid() and ((community not like 'dm:%' and public.can_chat()) or public.dm_allowed(community)));

drop policy if exists "read reactions" on public.message_reactions;
create policy "read reactions" on public.message_reactions for select to authenticated
  using (exists (select 1 from public.messages m where m.id = message_id));
drop policy if exists "add reaction" on public.message_reactions;
create policy "add reaction" on public.message_reactions for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.messages m where m.id = message_id));

create index if not exists messages_dm on public.messages (community, id desc) where community like 'dm:%';

-- ---------- Notification settings ----------
alter table public.profiles add column if not exists notif_prefs jsonb not null default '{}'::jsonb;

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'reply', 'react', 'checkin', 'plan', 'request', 'accept', 'dm'));

-- Drops a notification if the person turned that kind off, or blocked the sender.
create or replace function public.notif_filter() returns trigger
language plpgsql security definer set search_path = public as $$
declare p jsonb; k text;
begin
  select notif_prefs into p from profiles where id = new.user_id;
  k := case new.kind when 'react' then 'reply' when 'accept' then 'request' else new.kind end;
  if coalesce((p ->> k)::boolean, true) = false then return null; end if;
  if exists (select 1 from blocks where user_id = new.user_id and blocked_id = new.actor_id) then return null; end if;
  return new;
end $$;
drop trigger if exists notif_filter on public.notifications;
create trigger notif_filter before insert on public.notifications for each row execute function public.notif_filter();

-- Replies inside a DM are covered by the DM notification, so skip them here.
create or replace function public.notify_reply() returns trigger
language plpgsql security definer set search_path = public as $$
declare other uuid;
begin
  if new.community like 'dm:%' then
    other := case when split_part(new.community, ':', 2) = new.user_id::text then split_part(new.community, ':', 3) else split_part(new.community, ':', 2) end::uuid;
    insert into notifications (user_id, actor_id, kind, message_id, body)
    values (other, new.user_id, 'dm', new.id,
      left(case when new.body <> '' then new.body when new.kind = 'photo' then 'sent a photo' when new.kind = 'video' then 'sent a video' when new.kind = 'climb' then 'shared a climb' else 'shared beta' end, 140));
  elsif new.reply_to is not null then
    insert into notifications (user_id, actor_id, kind, message_id, body)
    select m.user_id, new.user_id, 'reply', new.id,
      left(case when new.body <> '' then new.body when new.kind = 'photo' then 'sent a photo' when new.kind = 'video' then 'sent a video' when new.kind = 'climb' then 'shared a climb' else 'shared beta' end, 140)
    from messages m where m.id = new.reply_to and m.user_id <> new.user_id;
  end if;
  return new;
end $$;

-- A friend checked in at the gym
create or replace function public.notify_checkin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.started_at is distinct from old.started_at then
    insert into notifications (user_id, actor_id, kind)
    select f.user_id, new.user_id, 'checkin' from friendships f where f.friend_id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists on_checkin on public.checkins;
create trigger on_checkin after insert or update on public.checkins for each row execute function public.notify_checkin();

-- A friend is heading in later today
create or replace function public.notify_plan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.at at time zone 'America/New_York')::date = (now() at time zone 'America/New_York')::date
     and (tg_op = 'INSERT' or new.at is distinct from old.at) then
    delete from notifications where kind = 'plan' and actor_id = new.user_id and created_at > now() - interval '18 hours';
    insert into notifications (user_id, actor_id, kind, body)
    select f.user_id, new.user_id, 'plan', to_char(new.at at time zone 'America/New_York', 'FMHH12:MI AM') from friendships f where f.friend_id = new.user_id;
  end if;
  return new;
end $$;
drop trigger if exists on_plan on public.plans;
create trigger on_plan after insert or update on public.plans for each row execute function public.notify_plan();

-- Someone sent you a friend request
create or replace function public.notify_request() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into notifications (user_id, actor_id, kind) values (new.to_id, new.from_id, 'request');
  return new;
end $$;
drop trigger if exists on_request on public.friend_requests;
create trigger on_request after insert on public.friend_requests for each row execute function public.notify_request();

-- ---------- Phone (push) alerts ----------
create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null references public.profiles on delete cascade,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
grant select, insert, update, delete on public.push_subs to authenticated;
create policy "own push subs" on public.push_subs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
