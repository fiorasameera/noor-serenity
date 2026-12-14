-- Bucket publik untuk file APK OTA Android TV (Firebase Spark memblokir .apk di Hosting)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tv-updates',
  'tv-updates',
  true,
  52428800, -- 50 MB (batas maksimal file pada Supabase Free Tier)
  array['application/vnd.android.package-archive', 'application/octet-stream']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public read access for tv-updates" on storage.objects;
create policy "Public read access for tv-updates"
on storage.objects for select
to public
using ( bucket_id = 'tv-updates' );

-- Kunci hash khusus publisher OTA agar upload APK terautomasi tanpa menyimpan service_role key di lokal
create table if not exists public.ota_upload_keys (
  id text primary key,
  token_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.ota_upload_keys enable row level security;

revoke all on table public.ota_upload_keys from public, anon, authenticated;

drop policy if exists "Service role manage ota_upload_keys" on public.ota_upload_keys;
create policy "Service role manage ota_upload_keys"
on public.ota_upload_keys for all
to service_role
using ( true )
with check ( true );
