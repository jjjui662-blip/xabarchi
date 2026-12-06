-- Supabase > SQL Editor ichida bir marta ishga tushiring
create table profiles(
  id uuid primary key references auth.users on delete cascade,
  username text unique not null check (username ~ '^[a-z0-9_]{3,20}$'),
  full_name text not null default '', bio text default '', avatar_url text,
  last_seen timestamptz default now());
create table messages(
  id bigint generated always as identity primary key,
  sender uuid not null references profiles(id) on delete cascade,
  receiver uuid not null references profiles(id) on delete cascade,
  body text default '', file_url text, file_type text,
  reply_to bigint references messages(id) on delete set null,
  edited boolean default false, read_at timestamptz,
  created_at timestamptz default now());
create table blocks(
  blocker uuid references profiles(id) on delete cascade,
  blocked uuid references profiles(id) on delete cascade,
  primary key(blocker,blocked));
alter table profiles enable row level security;
alter table messages enable row level security;
alter table blocks enable row level security;
create policy p_sel on profiles for select to authenticated using (true);
create policy p_upd on profiles for update to authenticated using (id=auth.uid());
create policy m_sel on messages for select to authenticated using (sender=auth.uid() or receiver=auth.uid());
create policy m_ins on messages for insert to authenticated with check (sender=auth.uid()
  and not exists(select 1 from blocks where blocker=receiver and blocked=sender));
create policy m_upd on messages for update to authenticated using (sender=auth.uid() or receiver=auth.uid());
create policy m_del on messages for delete to authenticated using (sender=auth.uid());
create policy b_all on blocks for all to authenticated using (blocker=auth.uid()) with check (blocker=auth.uid());
create function handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into profiles(id,username,full_name) values(new.id,new.raw_user_meta_data->>'username',coalesce(new.raw_user_meta_data->>'full_name',''));
return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function handle_new_user();
alter publication supabase_realtime add table messages;
insert into storage.buckets(id,name,public) values('files','files',true);
create policy f_ins on storage.objects for insert to authenticated with check (bucket_id='files' and (storage.foldername(name))[1]=auth.uid()::text);
create policy f_sel on storage.objects for select using (bucket_id='files');
