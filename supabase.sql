create table if not exists public.mobiledock_objects (
 key text primary key, etag text not null, mime text, payload text not null
);
alter table public.mobiledock_objects enable row level security;
revoke all on public.mobiledock_objects from anon, authenticated, public;
grant select, insert, update, delete on public.mobiledock_objects to service_role;
