create type public.app_role as enum ('admin','moderator','user');
create table public.user_roles (id uuid primary key default gen_random_uuid(), user_id text not null, role public.app_role not null, unique(user_id, role));
grant select on public.user_roles to authenticated; grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create or replace function public.has_role(_user_id text, _role public.app_role) returns boolean language sql stable security definer set search_path=public as $$ select exists(select 1 from public.user_roles where user_id=_user_id and role=_role) $$;
create policy "Users read own roles" on public.user_roles for select to authenticated using (user_id=auth.uid()::text or public.has_role(auth.uid()::text,'admin'));

create table public.profiles (id uuid primary key default gen_random_uuid(), user_id text not null unique, display_name text, email text, is_active boolean not null default true, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
grant select, insert on public.profiles to authenticated; grant update (display_name, updated_at) on public.profiles to authenticated; grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Users read own profile or admins all" on public.profiles for select to authenticated using (user_id=auth.uid()::text or public.has_role(auth.uid()::text,'admin'));
create policy "Users insert own profile" on public.profiles for insert to authenticated with check (user_id=auth.uid()::text and is_active=true);
create policy "Users update own profile" on public.profiles for update to authenticated using (user_id=auth.uid()::text) with check (user_id=auth.uid()::text);

create sequence public.complaint_number_seq;
create table public.complaints (
 id uuid primary key default gen_random_uuid(),
 complaint_id text not null unique default ('CIV-' || to_char(now(),'YYYY') || '-' || lpad(nextval('public.complaint_number_seq')::text,5,'0')),
 user_id text not null, title text not null check (char_length(title) between 5 and 120), description text not null check (char_length(description) between 20 and 3000),
 category text not null check (category in ('Road and Potholes','Garbage and Waste','Water Leakage','Drainage and Sewage','Streetlights','Footpath Damage','Public Property Damage','Other')),
 image_file_id text, resolution_file_id text, latitude double precision not null check (latitude between -90 and 90), longitude double precision not null check (longitude between -180 and 180),
 location_name text not null check (char_length(location_name) between 2 and 200), additional_info text check (char_length(additional_info) <= 1000),
 status text not null default 'Submitted' check (status in ('Submitted','Under Review','In Progress','Resolved','Rejected')),
 upvote_count integer not null default 0, assigned_team text, admin_remarks text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(), resolved_at timestamptz);
create index complaints_user_idx on public.complaints(user_id); create index complaints_status_idx on public.complaints(status, created_at desc); create index complaints_category_idx on public.complaints(category);
grant select on public.complaints to anon, authenticated; grant insert (user_id,title,description,category,image_file_id,latitude,longitude,location_name,additional_info) on public.complaints to authenticated; grant all on public.complaints to service_role;
alter table public.complaints enable row level security;
create policy "Public sees non rejected reports" on public.complaints for select to anon using (status <> 'Rejected');
create policy "Signed in users see public own or all as admin" on public.complaints for select to authenticated using (status <> 'Rejected' or user_id=auth.uid()::text or public.has_role(auth.uid()::text,'admin'));
create policy "Active citizens create own reports" on public.complaints for insert to authenticated with check (user_id=auth.uid()::text and exists(select 1 from public.profiles p where p.user_id=auth.uid()::text and p.is_active));

create table public.complaint_history (id uuid primary key default gen_random_uuid(), complaint_id uuid not null references public.complaints(id) on delete cascade, previous_status text, new_status text not null, updated_by text, remarks text not null default '', created_at timestamptz not null default now());
create index complaint_history_complaint_idx on public.complaint_history(complaint_id, created_at);
grant select on public.complaint_history to anon, authenticated; grant all on public.complaint_history to service_role;
alter table public.complaint_history enable row level security;
create policy "History follows public report visibility" on public.complaint_history for select to anon using (exists(select 1 from public.complaints c where c.id=complaint_history.complaint_id and c.status<>'Rejected'));
create policy "History follows signed in visibility" on public.complaint_history for select to authenticated using (exists(select 1 from public.complaints c where c.id=complaint_history.complaint_id and (c.status<>'Rejected' or c.user_id=auth.uid()::text or public.has_role(auth.uid()::text,'admin'))));

create table public.votes (complaint_id uuid not null references public.complaints(id) on delete cascade, user_id text not null, created_at timestamptz not null default now(), primary key (complaint_id,user_id));
create index votes_user_idx on public.votes(user_id);
grant select on public.votes to authenticated; grant all on public.votes to service_role;
alter table public.votes enable row level security;
create policy "Users see own votes" on public.votes for select to authenticated using (user_id=auth.uid()::text);

create table public.notifications (id uuid primary key default gen_random_uuid(), user_id text not null, complaint_id uuid references public.complaints(id) on delete cascade, title text not null, message text not null, is_read boolean not null default false, created_at timestamptz not null default now());
create index notifications_user_idx on public.notifications(user_id, created_at desc); create index notifications_complaint_idx on public.notifications(complaint_id);
grant select on public.notifications to authenticated; grant update (is_read) on public.notifications to authenticated; grant all on public.notifications to service_role;
alter table public.notifications enable row level security;
create policy "Users read own notifications" on public.notifications for select to authenticated using (user_id=auth.uid()::text);
create policy "Users mark own notifications" on public.notifications for update to authenticated using (user_id=auth.uid()::text) with check (user_id=auth.uid()::text);

create or replace function public.after_complaint_created() returns trigger language plpgsql security definer set search_path=public as $$ begin
 insert into public.complaint_history(complaint_id,previous_status,new_status,updated_by,remarks) values (new.id,null,'Submitted',new.user_id,'Report submitted by citizen.');
 insert into public.notifications(user_id,complaint_id,title,message) values (new.user_id,new.id,'Report submitted','Your report '||new.complaint_id||' was submitted successfully.');
 return new; end $$;
create trigger complaints_after_insert after insert on public.complaints for each row execute function public.after_complaint_created();

create or replace function public.toggle_vote(_complaint_id text) returns json language plpgsql security definer set search_path=public as $$ declare c public.complaints; voted boolean; uid text := auth.uid()::text; begin
 if uid is null then raise exception 'Please sign in to support reports.'; end if;
 if not exists(select 1 from public.profiles where user_id=uid and is_active) then raise exception 'Your account is not active.'; end if;
 select * into c from public.complaints where complaint_id=_complaint_id and status<>'Rejected' for update; if not found then raise exception 'Report not found.'; end if;
 delete from public.votes where complaint_id=c.id and user_id=uid; voted := not found;
 if voted then insert into public.votes(complaint_id,user_id) values(c.id,uid); end if;
 update public.complaints set upvote_count=greatest(0,upvote_count + case when voted then 1 else -1 end) where id=c.id returning upvote_count into c.upvote_count;
 return json_build_object('voted',voted,'count',c.upvote_count); end $$;

create or replace function public.admin_update_complaint(_complaint_id text,_status text,_remarks text,_team text,_resolution_file_id text default null) returns void language plpgsql security definer set search_path=public as $$ declare c public.complaints; uid text := auth.uid()::text; begin
 if not public.has_role(uid,'admin') then raise exception 'You do not have permission to manage reports.'; end if;
 if _status not in ('Submitted','Under Review','In Progress','Resolved','Rejected') then raise exception 'Invalid status.'; end if;
 select * into c from public.complaints where complaint_id=_complaint_id for update; if not found then raise exception 'Report not found.'; end if;
 update public.complaints set status=_status, admin_remarks=coalesce(nullif(trim(_remarks),''),admin_remarks), assigned_team=nullif(trim(coalesce(_team,'')),''), resolution_file_id=coalesce(_resolution_file_id,resolution_file_id), updated_at=now(), resolved_at=case when _status='Resolved' then coalesce(resolved_at,now()) else null end where id=c.id;
 if c.status <> _status or coalesce(trim(_remarks),'')<>'' or _resolution_file_id is not null then
  insert into public.complaint_history(complaint_id,previous_status,new_status,updated_by,remarks) values(c.id,c.status,_status,uid,coalesce(trim(_remarks),''));
  insert into public.notifications(user_id,complaint_id,title,message) values(c.user_id,c.id,case when c.status<>_status then 'Report status updated' else 'Administrator update' end,'Your report '||c.complaint_id||' is now '||_status||case when coalesce(trim(_remarks),'')<>'' then '. '||trim(_remarks) else '.' end);
 end if; end $$;

create or replace function public.admin_set_user_active(_user_id text,_active boolean) returns void language plpgsql security definer set search_path=public as $$ begin
 if not public.has_role(auth.uid()::text,'admin') then raise exception 'You do not have permission to manage users.'; end if;
 if _user_id=auth.uid()::text then raise exception 'You cannot suspend your own account.'; end if;
 update public.profiles set is_active=_active, updated_at=now() where user_id=_user_id; end $$;

revoke execute on function public.has_role(text, public.app_role) from public, anon; grant execute on function public.has_role(text, public.app_role) to authenticated, service_role;
revoke execute on function public.toggle_vote(text), public.admin_update_complaint(text,text,text,text,text), public.admin_set_user_active(text,boolean), public.after_complaint_created() from public, anon;
grant execute on function public.toggle_vote(text), public.admin_update_complaint(text,text,text,text,text), public.admin_set_user_active(text,boolean) to authenticated, service_role;