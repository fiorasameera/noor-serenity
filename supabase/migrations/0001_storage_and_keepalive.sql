-- 1. Bucket penyimpanan media masjid (Public Read untuk CDN caching, Write hanya via Service Role di Edge Function)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'mosque-media',
  'mosque-media',
  true,
  15728640, -- 15 MB (batas video .mp4; batas gambar 300 KB ditegakkan di Edge Function)
  array['image/webp', 'video/mp4']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Public read access for mosque-media"
on storage.objects for select
to public
using ( bucket_id = 'mosque-media' );

-- 2. Tabel Keep-Alive untuk mencegah Inactivity Pause 7 hari pada Supabase Free Tier (K-12)
create table if not exists public.keepalive (
  id int primary key,
  note text not null default 'masjid-signage-keepalive'
);

insert into public.keepalive (id, note) values (1, 'active') on conflict (id) do nothing;

alter table public.keepalive enable row level security;

grant select on table public.keepalive to anon;

create policy "Allow anon read keepalive"
on public.keepalive for select
to anon
using ( true );
