-- 0002_islamic_corpus_and_ai_scheduler.sql
-- Verified Islamic Corpus (Kemenag RI Al-Qur'an + Shahih Bukhari/Muslim)
-- + Encrypted Vault secret reader (service_role only) + Native pg_cron/pg_net weekly AI scheduler

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table if not exists public.islamic_corpus (
  id text primary key,
  kind text not null check (kind in ('QURAN', 'HADITH_SHAHIH')),
  text_id text not null check (char_length(text_id) between 15 and 265),
  source_ref text not null,
  grade text not null,
  themes text[] not null default '{}',
  verified_by text not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_islamic_corpus_active_kind
  on public.islamic_corpus (active, kind);

create index if not exists idx_islamic_corpus_themes_gin
  on public.islamic_corpus using gin (themes);

alter table public.islamic_corpus enable row level security;

revoke all on table public.islamic_corpus from public, anon, authenticated;
grant select on table public.islamic_corpus to service_role;

create policy "Service role read islamic_corpus"
  on public.islamic_corpus
  for select
  to service_role
  using (true);

-- Service-role-only helper for Edge Function runtime secrets stored in Supabase Vault.
create or replace function public.get_quote_curator_secret(p_name text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  if p_name not in ('GEMINI_API_KEY', 'FIREBASE_SERVICE_ACCOUNT_B64', 'QUOTE_CRON_SECRET') then
    return null;
  end if;

  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = p_name
   order by updated_at desc
   limit 1;

  return v_secret;
end;
$$;

revoke all on function public.get_quote_curator_secret(text) from public, anon, authenticated;
grant execute on function public.get_quote_curator_secret(text) to service_role;

-- Weekly scheduler trigger called by pg_cron via pg_net (reads secret directly from Vault).
create or replace function public.invoke_quote_curator_cron()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
  v_request_id bigint;
begin
  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'QUOTE_CRON_SECRET'
   order by updated_at desc
   limit 1;

  if v_secret is null or char_length(v_secret) < 16 then
    raise notice 'QUOTE_CRON_SECRET not configured in Vault; skipping quote-curator cron.';
    return null;
  end if;

  select net.http_post(
    url := 'https://kxyytqbuvfwinwiounce.supabase.co/functions/v1/quote-curator',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Cron-Secret', v_secret
    ),
    body := jsonb_build_object('mode', 'cron', 'force', false),
    timeout_milliseconds := 55000
  ) into v_request_id;

  return v_request_id;
end;
$$;

revoke all on function public.invoke_quote_curator_cron() from public, anon, authenticated;
grant execute on function public.invoke_quote_curator_cron() to service_role;

-- Schedule: Monday 03:00 WIB (Sunday 20:00 UTC) primary weekly refresh
-- + Thursday 03:00 WIB (Wednesday 20:00 UTC) safety check (Edge Function skips Gemini if >= 3 days already scheduled)
do $$
declare
  v_job_id bigint;
begin
  for v_job_id in
    select jobid from cron.job where jobname in ('ai-quote-curator-weekly', 'ai-quote-curator-midweek-check')
  loop
    perform cron.unschedule(v_job_id);
  end loop;

  perform cron.schedule(
    'ai-quote-curator-weekly',
    '0 20 * * 0',
    $cron$select public.invoke_quote_curator_cron();$cron$
  );

  perform cron.schedule(
    'ai-quote-curator-midweek-check',
    '0 20 * * 3',
    $cron$select public.invoke_quote_curator_cron();$cron$
  );
end;
$$;

-- Seed verified corpus (107 rows: 50 Quran + 57 Shahih Hadith)
insert into public.islamic_corpus (id, kind, text_id, source_ref, grade, themes, verified_by, active)
values
  ('qs-2-43', 'QURAN', 'Tegakkanlah salat, tunaikanlah zakat, dan rukuklah beserta orang-orang yang rukuk.', 'QS. Al-Baqarah: 43', 'QURAN_KEMENAG', array['sholat', 'infaq', 'jamaah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-2-45-46', 'QURAN', 'Mohonlah pertolongan (kepada Allah) dengan sabar dan salat. Sesungguhnya (salat) itu benar-benar berat, kecuali bagi orang-orang yang khusyuk, (yaitu) orang-orang yang meyakini bahwa mereka akan menemui Tuhannya dan hanya kepada-Nya mereka kembali.', 'QS. Al-Baqarah: 45-46', 'QURAN_KEMENAG', array['sabar', 'sholat', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-2-152', 'QURAN', 'Maka, ingatlah kepada-Ku, Aku pun akan ingat kepadamu. Bersyukurlah kepada-Ku dan janganlah kamu ingkar kepada-Ku.', 'QS. Al-Baqarah: 152', 'QURAN_KEMENAG', array['dzikir', 'syukur', 'subuh', 'magrib']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-2-153', 'QURAN', 'Wahai orang-orang yang beriman, mohonlah pertolongan (kepada Allah) dengan sabar dan salat. Sesungguhnya Allah beserta orang-orang yang sabar.', 'QS. Al-Baqarah: 153', 'QURAN_KEMENAG', array['sabar', 'sholat', 'asar']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-2-201', 'QURAN', 'Di antara mereka ada juga yang berdoa, “Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat serta lindungilah kami dari azab neraka.”', 'QS. Al-Baqarah: 201', 'QURAN_KEMENAG', array['doa', 'subuh', 'magrib', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-2-238', 'QURAN', 'Peliharalah semua salat (fardu) dan salat Wusṭā. Berdirilah karena Allah (dalam salat) dengan khusyuk.', 'QS. Al-Baqarah: 238', 'QURAN_KEMENAG', array['sholat', 'asar', 'jamaah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-2-263', 'QURAN', 'Perkataan yang baik dan pemberian maaf itu lebih baik daripada sedekah yang diiringi tindakan yang menyakiti. Allah Maha Kaya lagi Maha Penyantun.', 'QS. Al-Baqarah: 263', 'QURAN_KEMENAG', array['infaq', 'akhlak', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-3-92', 'QURAN', 'Kamu sekali-kali tidak akan memperoleh kebajikan (yang sempurna) sebelum kamu menginfakkan sebagian harta yang kamu cintai. Apa pun yang kamu infakkan, sesungguhnya Allah Maha Mengetahui tentangnya.', 'QS. Ali ''Imran: 92', 'QURAN_KEMENAG', array['infaq', 'zuhur', 'jumat']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-3-139', 'QURAN', 'Janganlah kamu (merasa) lemah dan jangan (pula) bersedih hati, padahal kamu paling tinggi (derajatnya) jika kamu orang-orang mukmin.', 'QS. Ali ''Imran: 139', 'QURAN_KEMENAG', array['sabar', 'optimis', 'asar']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-3-200', 'QURAN', 'Wahai orang-orang yang beriman, bersabarlah kamu, kuatkanlah kesabaranmu, tetaplah bersiap siaga di perbatasan (negerimu), dan bertakwalah kepada Allah agar kamu beruntung.', 'QS. Ali ''Imran: 200', 'QURAN_KEMENAG', array['sabar', 'takwa', 'jumat']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-7-31', 'QURAN', 'Wahai anak cucu Adam, pakailah pakaianmu yang indah pada setiap (memasuki) masjid dan makan serta minumlah, tetapi janganlah berlebihan. Sesungguhnya Dia tidak menyukai orang-orang yang berlebihan.', 'QS. Al-A''raf: 31', 'QURAN_KEMENAG', array['masjid', 'sholat', 'jumat']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-7-55', 'QURAN', 'Berdoalah kepada Tuhanmu dengan rendah hati dan suara yang lembut. Sesungguhnya Dia tidak menyukai orang-orang yang melampaui batas.', 'QS. Al-A''raf: 55', 'QURAN_KEMENAG', array['doa', 'dzikir', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-9-119', 'QURAN', 'Wahai orang-orang yang beriman, bertakwalah kepada Allah dan tetaplah bersama orang-orang yang benar!', 'QS. At-Taubah: 119', 'QURAN_KEMENAG', array['takwa', 'akhlak', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-11-114', 'QURAN', 'Dirikanlah salat pada kedua ujung hari (pagi dan petang) dan pada bagian-bagian malam. Sesungguhnya perbuatan-perbuatan baik menghapus kesalahan-kesalahan. Itu adalah peringatan bagi orang-orang yang selalu mengingat (Allah).', 'QS. Hud: 114', 'QURAN_KEMENAG', array['sholat', 'subuh', 'magrib', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-13-28', 'QURAN', '(Yaitu) orang-orang yang beriman dan hati mereka menjadi tenteram dengan mengingat Allah. Ingatlah, bahwa hanya dengan mengingat Allah hati akan selalu tenteram.', 'QS. Ar-Ra''d: 28', 'QURAN_KEMENAG', array['dzikir', 'subuh', 'magrib', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-14-7', 'QURAN', '(Ingatlah) ketika Tuhanmu memaklumkan, “Sesungguhnya jika kamu bersyukur, niscaya Aku akan menambah (nikmat) kepadamu, tetapi jika kamu mengingkari (nikmat-Ku), sesungguhnya azab-Ku benar-benar sangat keras.”', 'QS. Ibrahim: 7', 'QURAN_KEMENAG', array['syukur', 'subuh', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-14-40', 'QURAN', 'Ya Tuhanku, jadikanlah aku dan sebagian anak cucuku orang yang tetap melaksanakan salat. Ya Tuhan kami, perkenankanlah doaku.', 'QS. Ibrahim: 40', 'QURAN_KEMENAG', array['sholat', 'doa', 'keluarga']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-16-90', 'QURAN', 'Sesungguhnya Allah menyuruh berlaku adil, berbuat kebajikan, dan memberikan bantuan kepada kerabat. Dia (juga) melarang perbuatan keji, kemungkaran, dan permusuhan. Dia memberi pelajaran kepadamu agar kamu selalu ingat.', 'QS. An-Nahl: 90', 'QURAN_KEMENAG', array['akhlak', 'ukhuwah', 'jumat']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-16-128', 'QURAN', 'Sesungguhnya Allah bersama orang-orang yang bertakwa dan yang berbuat kebaikan.', 'QS. An-Nahl: 128', 'QURAN_KEMENAG', array['takwa', 'akhlak', 'sabar']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-17-78', 'QURAN', 'Dirikanlah salat sejak matahari tergelincir sampai gelapnya malam dan (laksanakan pula salat) Subuh! Sesungguhnya salat Subuh itu disaksikan (oleh malaikat).', 'QS. Al-Isra'': 78', 'QURAN_KEMENAG', array['sholat', 'subuh', 'zuhur', 'magrib']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-17-79', 'QURAN', 'Pada sebagian malam lakukanlah salat tahajud sebagai (suatu ibadah) tambahan bagimu, mudah-mudahan Tuhanmu mengangkatmu ke tempat yang terpuji.', 'QS. Al-Isra'': 79', 'QURAN_KEMENAG', array['sholat', 'isya', 'subuh']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-20-14', 'QURAN', 'Sesungguhnya Aku adalah Allah, tidak ada tuhan selain Aku. Maka, sembahlah Aku dan tegakkanlah salat untuk mengingat-Ku.', 'QS. Taha: 14', 'QURAN_KEMENAG', array['sholat', 'dzikir', 'subuh']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-20-114', 'QURAN', 'Maha Tinggi Allah, Raja yang sebenar-benarnya. Janganlah engkau (Nabi Muhammad) tergesa-gesa (membaca) Al-Qur’an sebelum selesai pewahyuannya kepadamu dan katakanlah, “Ya Tuhanku, tambahkanlah ilmu kepadaku.”', 'QS. Taha: 114', 'QURAN_KEMENAG', array['ilmu', 'doa', 'subuh']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-25-63', 'QURAN', 'Hamba-hamba Tuhan Yang Maha Pengasih itu adalah yang berjalan di atas bumi dengan rendah hati dan apabila orang-orang bodoh menyapa mereka (dengan kata-kata yang menghina), mereka mengucapkan, “Salam.”', 'QS. Al-Furqan: 63', 'QURAN_KEMENAG', array['akhlak', 'sabar', 'magrib']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-25-74', 'QURAN', 'Dan, orang-orang yang berkata, “Wahai Tuhan kami, anugerahkanlah kepada kami penyejuk mata dari pasangan dan keturunan kami serta jadikanlah kami sebagai pemimpin bagi orang-orang yang bertakwa.”', 'QS. Al-Furqan: 74', 'QURAN_KEMENAG', array['doa', 'keluarga', 'magrib', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-29-69', 'QURAN', 'Orang-orang yang berusaha dengan sungguh-sungguh untuk (mencari keridaan) Kami benar-benar akan Kami tunjukkan kepada mereka jalan-jalan Kami. Sesungguhnya Allah benar-benar bersama orang-orang yang berbuat kebaikan.', 'QS. Al-''Ankabut: 69', 'QURAN_KEMENAG', array['sabar', 'amal', 'asar']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-31-17', 'QURAN', 'Wahai anakku, tegakkanlah salat dan suruhlah (manusia) berbuat yang makruf dan cegahlah (mereka) dari yang mungkar serta bersabarlah terhadap apa yang menimpamu. Sesungguhnya yang demikian itu termasuk urusan yang (harus) diutamakan.', 'QS. Luqman: 17', 'QURAN_KEMENAG', array['sholat', 'sabar', 'akhlak']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-31-18', 'QURAN', 'Janganlah memalingkan wajahmu dari manusia (karena sombong) dan janganlah berjalan di bumi ini dengan angkuh. Sesungguhnya Allah tidak menyukai setiap orang yang sombong lagi sangat membanggakan diri.', 'QS. Luqman: 18', 'QURAN_KEMENAG', array['akhlak', 'ukhuwah', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-33-41-42', 'QURAN', 'Wahai orang-orang yang beriman, ingatlah Allah dengan zikir sebanyak-banyaknya dan bertasbihlah kepada-Nya pada waktu pagi dan petang.', 'QS. Al-Ahzab: 41-42', 'QURAN_KEMENAG', array['dzikir', 'subuh', 'asar', 'magrib']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-33-56', 'QURAN', 'Sesungguhnya Allah dan para malaikat-Nya berselawat untuk Nabi. Wahai orang-orang yang beriman, berselawatlah kamu untuk Nabi dan ucapkanlah salam dengan penuh penghormatan kepadanya.', 'QS. Al-Ahzab: 56', 'QURAN_KEMENAG', array['shalawat', 'jumat', 'dzikir']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-33-70', 'QURAN', 'Wahai orang-orang yang beriman, bertakwalah kamu kepada Allah dan ucapkanlah perkataan yang benar.', 'QS. Al-Ahzab: 70', 'QURAN_KEMENAG', array['takwa', 'akhlak', 'jumat']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-41-34', 'QURAN', 'Tidaklah sama kebaikan dengan kejahatan. Tolaklah (kejahatan) dengan perilaku yang lebih baik sehingga orang yang ada permusuhan denganmu serta-merta menjadi seperti teman yang sangat setia.', 'QS. Fussilat: 34', 'QURAN_KEMENAG', array['akhlak', 'sabar', 'ukhuwah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-49-10', 'QURAN', 'Sesungguhnya orang-orang mukmin itu bersaudara, karena itu damaikanlah kedua saudaramu (yang bertikai) dan bertakwalah kepada Allah agar kamu dirahmati.', 'QS. Al-Hujurat: 10', 'QURAN_KEMENAG', array['ukhuwah', 'jumat', 'jamaah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-51-56', 'QURAN', 'Tidaklah Aku menciptakan jin dan manusia kecuali untuk beribadah kepada-Ku.', 'QS. Az-Zariyat: 56', 'QURAN_KEMENAG', array['ibadah', 'sholat', 'subuh']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-57-18', 'QURAN', 'Sesungguhnya orang-orang yang bersedekah, baik laki-laki maupun perempuan, dan meminjamkan (kepada) Allah pinjaman yang baik, akan dilipatgandakan (balasannya) kepada mereka dan baginya (diberikan) ganjaran yang sangat mulia (surga).', 'QS. Al-Hadid: 18', 'QURAN_KEMENAG', array['infaq', 'amal', 'jumat']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-62-9', 'QURAN', 'Wahai orang-orang yang beriman, apabila (seruan) untuk melaksanakan salat pada hari Jumat telah dikumandangkan, segeralah mengingat Allah dan tinggalkanlah jual beli. Yang demikian itu lebih baik bagimu jika kamu mengetahui.', 'QS. Al-Jumu''ah: 9', 'QURAN_KEMENAG', array['jumat', 'sholat', 'dzikir']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-62-10', 'QURAN', 'Apabila salat (Jumat) telah dilaksanakan, bertebaranlah kamu di bumi, carilah karunia Allah, dan ingatlah Allah sebanyak-banyaknya agar kamu beruntung.', 'QS. Al-Jumu''ah: 10', 'QURAN_KEMENAG', array['jumat', 'rezeki', 'dzikir']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-64-16', 'QURAN', 'Bertakwalah kamu kepada Allah sekuat kemampuanmu! Dengarkanlah, taatlah, dan infakkanlah harta yang baik untuk dirimu! Siapa yang dijaga dirinya dari kekikiran, mereka itulah orang-orang yang beruntung.', 'QS. At-Tagabun: 16', 'QURAN_KEMENAG', array['takwa', 'infaq', 'amal']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-68-4', 'QURAN', 'Sesungguhnya engkau benar-benar berbudi pekerti yang agung.', 'QS. Al-Qalam: 4', 'QURAN_KEMENAG', array['akhlak', 'shalawat', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-73-8', 'QURAN', 'Sebutlah nama Tuhanmu dan beribadahlah kepada-Nya dengan sepenuh hati.', 'QS. Al-Muzzammil: 8', 'QURAN_KEMENAG', array['dzikir', 'isya', 'subuh']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-89-27-30', 'QURAN', 'Wahai jiwa yang tenang, kembalilah kepada Tuhanmu dengan rida dan diridai. Lalu, masuklah ke dalam golongan hamba-hamba-Ku dan masuklah ke dalam surga-Ku!', 'QS. Al-Fajr: 27-30', 'QURAN_KEMENAG', array['iman', 'isya', 'muhasabah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-92-5-7', 'QURAN', 'Siapa yang memberikan (hartanya di jalan Allah) dan bertakwa serta membenarkan adanya (balasan) yang terbaik (surga), Kami akan melapangkan baginya jalan kemudahan (kebahagiaan).', 'QS. Al-Lail: 5-7', 'QURAN_KEMENAG', array['infaq', 'takwa', 'zuhur']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-93-11', 'QURAN', 'Terhadap nikmat Tuhanmu, nyatakanlah (dengan bersyukur).', 'QS. Ad-Duha: 11', 'QURAN_KEMENAG', array['syukur', 'subuh', 'asar']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-94-5', 'QURAN', 'Maka, sesungguhnya beserta kesulitan ada kemudahan.', 'QS. Al-Insyirah: 5', 'QURAN_KEMENAG', array['sabar', 'optimis', 'asar']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-94-7-8', 'QURAN', 'Apabila engkau telah selesai (dengan suatu kebajikan), teruslah bekerja keras (untuk kebajikan yang lain) dan hanya kepada Tuhanmu berharaplah!', 'QS. Al-Insyirah: 7-8', 'QURAN_KEMENAG', array['amal', 'doa', 'tawakal', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-99-7-8', 'QURAN', 'Siapa yang mengerjakan kebaikan seberat zarah, dia akan melihat (balasan)-nya. Siapa yang mengerjakan kejahatan seberat zarah, dia akan melihat (balasan)-nya.', 'QS. Az-Zalzalah: 7-8', 'QURAN_KEMENAG', array['amal', 'muhasabah', 'asar', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-103-1-3', 'QURAN', 'Demi masa, sesungguhnya manusia benar-benar berada dalam kerugian, kecuali orang-orang yang beriman dan beramal saleh serta saling menasihati untuk kebenaran dan kesabaran.', 'QS. Al-''Asr: 1-3', 'QURAN_KEMENAG', array['waktu', 'iman', 'sabar', 'asar', 'ukhuwah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-108-1-2', 'QURAN', 'Sesungguhnya Kami telah memberimu (Nabi Muhammad) nikmat yang banyak. Maka, laksanakanlah salat karena Tuhanmu dan berkurbanlah!', 'QS. Al-Kausar: 1-2', 'QURAN_KEMENAG', array['sholat', 'syukur', 'ibadah']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-110-1-3', 'QURAN', 'Apabila telah datang pertolongan Allah dan kemenangan dan engkau melihat manusia berbondong-bondong masuk agama Allah, bertasbihlah dengan memuji Tuhanmu dan mohonlah ampun kepada-Nya. Sesungguhnya Dia Maha Penerima tobat.', 'QS. An-Nasr: 1-3', 'QURAN_KEMENAG', array['syukur', 'taubat', 'dzikir', 'magrib']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('qs-112-1-4', 'QURAN', 'Katakanlah (Nabi Muhammad), “Dialah Allah Yang Maha Esa. Allah tempat meminta segala sesuatu. Dia tidak beranak dan tidak pula diperanakkan serta tidak ada sesuatu pun yang setara dengan-Nya.”', 'QS. Al-Ikhlas: 1-4', 'QURAN_KEMENAG', array['iman', 'tauhid', 'subuh', 'isya']::text[], 'Kementerian Agama RI (equran.id v2)', true),
  ('hr-muttafaq-niat', 'HADITH_SHAHIH', 'Sesungguhnya setiap amal tergantung pada niatnya, dan setiap orang akan mendapatkan sesuai dengan apa yang ia niatkan.', 'HR. Bukhari No. 1 & Muslim No. 1907', 'MUTTAFAQ_ALAIH', array['amal', 'subuh', 'zuhur', 'ikhlas']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-jamaah-27', 'HADITH_SHAHIH', 'Sholat berjamaah lebih utama dua puluh tujuh derajat dibandingkan sholat sendirian.', 'HR. Bukhari No. 645 & Muslim No. 650', 'MUTTAFAQ_ALAIH', array['sholat', 'jamaah', 'masjid', 'zuhur', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-langkah-masjid', 'HADITH_SHAHIH', 'Barangsiapa pergi ke masjid pada waktu pagi atau sore, Allah menyediakan baginya hidangan di surga setiap kali ia pergi.', 'HR. Bukhari No. 662 & Muslim No. 669', 'MUTTAFAQ_ALAIH', array['masjid', 'subuh', 'asar', 'magrib', 'jamaah']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-bangun-masjid', 'HADITH_SHAHIH', 'Barangsiapa membangun masjid karena mengharap wajah Allah, maka Allah akan membangunkan baginya rumah yang semisal di surga.', 'HR. Bukhari No. 450 & Muslim No. 533', 'MUTTAFAQ_ALAIH', array['masjid', 'infaq', 'jumat', 'amal']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-dua-rakaat-subuh', 'HADITH_SHAHIH', 'Dua rakaat sunnah sebelum Subuh lebih baik daripada dunia dan segala isinya.', 'HR. Muslim No. 725', 'SHAHIH_MUSLIM', array['subuh', 'sholat', 'ibadah']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-subuh-isya-jamaah', 'HADITH_SHAHIH', 'Barangsiapa sholat Isya berjamaah maka seakan ia sholat separuh malam, dan barangsiapa sholat Subuh berjamaah maka seakan ia sholat semalam penuh.', 'HR. Muslim No. 656', 'SHAHIH_MUSLIM', array['isya', 'subuh', 'jamaah', 'sholat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-bardain', 'HADITH_SHAHIH', 'Barangsiapa menjaga dua sholat dingin (Subuh dan Asar), maka ia akan masuk surga.', 'HR. Bukhari No. 574 & Muslim No. 635', 'MUTTAFAQ_ALAIH', array['subuh', 'asar', 'sholat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-bersuci', 'HADITH_SHAHIH', 'Kesucian adalah separuh dari iman, Alhamdulillah memenuhi timbangan, dan Subhanallah walhamdulillah memenuhi ruang antara langit dan bumi.', 'HR. Muslim No. 223', 'SHAHIH_MUSLIM', array['dzikir', 'subuh', 'ibadah', 'syukur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-shaf', 'HADITH_SHAHIH', 'Luruskanlah shaf-shaf kalian, karena sesungguhnya meluruskan shaf termasuk kesempurnaan sholat.', 'HR. Bukhari No. 723 & Muslim No. 433', 'MUTTAFAQ_ALAIH', array['sholat', 'jamaah', 'masjid']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-menunggu-sholat', 'HADITH_SHAHIH', 'Salah seorang di antara kalian senantiasa dihitung dalam keadaan sholat selama ia menunggu waktu sholat di masjid.', 'HR. Bukhari No. 647 & Muslim No. 649', 'MUTTAFAQ_ALAIH', array['masjid', 'sholat', 'jamaah', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-amal-dicintai', 'HADITH_SHAHIH', 'Amalan yang paling dicintai oleh Allah adalah amalan yang dilakukan secara konsisten (terus-menerus) meskipun sedikit.', 'HR. Bukhari No. 6464 & Muslim No. 783', 'MUTTAFAQ_ALAIH', array['amal', 'sabar', 'zuhur', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-sholat-awal-waktu', 'HADITH_SHAHIH', 'Amalan yang paling utama di sisi Allah adalah melaksanakan sholat tepat pada waktunya, berbakti kepada orang tua, dan berjuang di jalan Allah.', 'HR. Bukhari No. 527 & Muslim No. 85', 'MUTTAFAQ_ALAIH', array['sholat', 'keluarga', 'zuhur', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-sedekah-tidak-kurang', 'HADITH_SHAHIH', 'Harta tidak akan berkurang karena sedekah. Allah pasti menambah kemuliaan bagi hamba yang pemaaf.', 'HR. Muslim No. 2588', 'SHAHIH_MUSLIM', array['infaq', 'akhlak', 'jumat', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-sedekah-jariyah', 'HADITH_SHAHIH', 'Apabila anak Adam wafat, terputuslah amalnya kecuali tiga perkara: sedekah jariyah, ilmu yang bermanfaat, dan doa anak sholeh.', 'HR. Muslim No. 1631', 'SHAHIH_MUSLIM', array['infaq', 'ilmu', 'keluarga', 'jumat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-tangan-di-atas', 'HADITH_SHAHIH', 'Tangan yang di atas (memberi) lebih baik daripada tangan yang di bawah (meminta).', 'HR. Bukhari No. 1429 & Muslim No. 1033', 'MUTTAFAQ_ALAIH', array['infaq', 'akhlak', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-kata-baik-sedekah', 'HADITH_SHAHIH', 'Bertutur kata yang baik adalah sedekah, dan setiap langkah menuju sholat berjamaah juga bernilai sedekah.', 'HR. Bukhari No. 2989 & Muslim No. 1009', 'MUTTAFAQ_ALAIH', array['akhlak', 'sholat', 'masjid', 'infaq']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-senyum-kebaikan', 'HADITH_SHAHIH', 'Janganlah engkau meremehkan kebaikan sekecil apa pun, walau sekadar menemui saudaramu dengan wajah yang berseri-seri.', 'HR. Muslim No. 2626', 'SHAHIH_MUSLIM', array['akhlak', 'ukhuwah', 'zuhur', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-berkata-baik-diam', 'HADITH_SHAHIH', 'Barangsiapa beriman kepada Allah dan hari akhir, hendaklah ia berkata yang baik atau diam.', 'HR. Bukhari No. 6018 & Muslim No. 47', 'MUTTAFAQ_ALAIH', array['akhlak', 'iman', 'zuhur', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-cintai-saudara', 'HADITH_SHAHIH', 'Tidak sempurna iman salah seorang di antara kalian hingga ia mencintai untuk saudaranya apa yang ia cintai untuk dirinya sendiri.', 'HR. Bukhari No. 13 & Muslim No. 45', 'MUTTAFAQ_ALAIH', array['ukhuwah', 'iman', 'akhlak', 'jumat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-mukmin-bangunan', 'HADITH_SHAHIH', 'Seorang mukmin dengan mukmin lainnya bagaikan satu bangunan yang saling menguatkan satu sama lain.', 'HR. Bukhari No. 481 & Muslim No. 2585', 'MUTTAFAQ_ALAIH', array['ukhuwah', 'jamaah', 'jumat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-ringankan-kesulitan', 'HADITH_SHAHIH', 'Barangsiapa meringankan satu kesulitan seorang mukmin di dunia, niscaya Allah akan meringankan kesulitannya pada hari kiamat.', 'HR. Muslim No. 2699', 'SHAHIH_MUSLIM', array['ukhuwah', 'infaq', 'akhlak', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-menuntut-ilmu', 'HADITH_SHAHIH', 'Barangsiapa menempuh jalan untuk mencari ilmu, niscaya Allah akan memudahkan baginya jalan menuju surga.', 'HR. Muslim No. 2699', 'SHAHIH_MUSLIM', array['ilmu', 'subuh', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-sebaik-quran', 'HADITH_SHAHIH', 'Sebaik-baik kalian adalah orang yang mempelajari Al-Qur''an dan mengajarkannya.', 'HR. Bukhari No. 5027', 'SHAHIH_BUKHARI', array['ilmu', 'subuh', 'magrib', 'dzikir']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-baca-quran-syafaat', 'HADITH_SHAHIH', 'Bacalah Al-Qur''an, karena sesungguhnya ia akan datang pada hari kiamat sebagai pemberi syafaat bagi para pembacanya.', 'HR. Muslim No. 804', 'SHAHIH_MUSLIM', array['dzikir', 'magrib', 'isya', 'subuh']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-shalawat-10', 'HADITH_SHAHIH', 'Barangsiapa bershalawat kepadaku satu kali, maka Allah akan bershalawat (melimpahkan rahmat) kepadanya sepuluh kali.', 'HR. Muslim No. 408', 'SHAHIH_MUSLIM', array['shalawat', 'jumat', 'dzikir']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-hari-jumat-terbaik', 'HADITH_SHAHIH', 'Sebaik-baik hari di mana matahari terbit adalah hari Jumat; pada hari itu Nabi Adam diciptakan dan dimasukkan ke surga.', 'HR. Muslim No. 854', 'SHAHIH_MUSLIM', array['jumat', 'subuh', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-waktu-mustajab-jumat', 'HADITH_SHAHIH', 'Pada hari Jumat terdapat suatu waktu; tidaklah seorang muslim berdoa kepada Allah bertepatan dengannya melainkan pasti dikabulkan.', 'HR. Bukhari No. 935 & Muslim No. 852', 'MUTTAFAQ_ALAIH', array['jumat', 'doa', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-jumat-ke-jumat', 'HADITH_SHAHIH', 'Sholat lima waktu dan sholat Jumat ke Jumat berikutnya menjadi penghapus dosa-dosa kecil di antara keduanya selama menjauhi dosa besar.', 'HR. Muslim No. 233', 'SHAHIH_MUSLIM', array['jumat', 'sholat', 'taubat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-kalimat-ringan', 'HADITH_SHAHIH', 'Dua kalimat yang ringan di lisan, berat di timbangan amal, dan dicintai Ar-Rahman: Subhanallahi wa bihamdihi, Subhanallahil ''Azhim.', 'HR. Bukhari No. 6406 & Muslim No. 2694', 'MUTTAFAQ_ALAIH', array['dzikir', 'subuh', 'asar', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-dzikir-hidup-mati', 'HADITH_SHAHIH', 'Perumpamaan orang yang berdzikir mengingat Tuhannya dan yang tidak berdzikir adalah seperti orang yang hidup dan orang yang mati.', 'HR. Bukhari No. 6407', 'SHAHIH_BUKHARI', array['dzikir', 'subuh', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-istighfar-nabi', 'HADITH_SHAHIH', 'Wahai sekalian manusia, bertaubatlah kepada Allah! Sesungguhnya aku memohon ampun dan bertaubat kepada-Nya seratus kali dalam sehari.', 'HR. Muslim No. 2702', 'SHAHIH_MUSLIM', array['taubat', 'dzikir', 'isya', 'subuh']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-urusan-mukmin-menakjubkan', 'HADITH_SHAHIH', 'Sungguh menakjubkan urusan orang beriman: jika mendapat nikmat ia bersyukur, dan jika ditimpa ujian ia bersabar; keduanya baik baginya.', 'HR. Muslim No. 2999', 'SHAHIH_MUSLIM', array['sabar', 'syukur', 'iman', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-orang-kuat-tahan-marah', 'HADITH_SHAHIH', 'Orang yang kuat bukanlah yang pandai bergulat, melainkan orang yang mampu mengendalikan dirinya ketika sedang marah.', 'HR. Bukhari No. 6114 & Muslim No. 2609', 'MUTTAFAQ_ALAIH', array['sabar', 'akhlak', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-jangan-marah', 'HADITH_SHAHIH', 'Seorang lelaki meminta nasihat kepada Rasulullah SAW, maka beliau berpesan singkat dan diulang berkali-kali: ''Janganlah engkau marah.''', 'HR. Bukhari No. 6116', 'SHAHIH_BUKHARI', array['akhlak', 'sabar', 'zuhur', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-mudahkan-jangan-persulit', 'HADITH_SHAHIH', 'Permudahlah urusan manusia dan jangan mempersulit; berilah kabar gembira dan jangan membuat orang menjauh.', 'HR. Bukhari No. 69 & Muslim No. 1734', 'MUTTAFAQ_ALAIH', array['akhlak', 'ukhuwah', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-malu-iman', 'HADITH_SHAHIH', 'Rasa malu itu seluruhnya mendatangkan kebaikan, dan rasa malu merupakan bagian dari iman.', 'HR. Bukhari No. 6117 & Muslim No. 37', 'MUTTAFAQ_ALAIH', array['akhlak', 'iman', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-jujur-kebaikan', 'HADITH_SHAHIH', 'Hendaklah kalian senantiasa berlaku jujur, karena kejujuran membimbing kepada kebaikan dan kebaikan membimbing menuju surga.', 'HR. Bukhari No. 6094 & Muslim No. 2607', 'MUTTAFAQ_ALAIH', array['akhlak', 'zuhur', 'takwa']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-doa-sepertiga-malam', 'HADITH_SHAHIH', 'Tuhan kita turun ke langit dunia pada sepertiga malam terakhir seraya berfirman: Siapa yang berdoa kepada-Ku pasti Aku kabulkan.', 'HR. Bukhari No. 1145 & Muslim No. 758', 'MUTTAFAQ_ALAIH', array['isya', 'subuh', 'doa', 'taubat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-paling-dekat-sujud', 'HADITH_SHAHIH', 'Keadaan terdekat seorang hamba dengan Tuhannya adalah ketika ia sedang bersujud, maka perbanyaklah doa di dalam sujud.', 'HR. Muslim No. 482', 'SHAHIH_MUSLIM', array['sholat', 'doa', 'magrib', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-nikmat-terlalaikan', 'HADITH_SHAHIH', 'Ada dua nikmat yang sering membuat banyak manusia lalai: nikmat kesehatan dan nikmat waktu luang.', 'HR. Bukhari No. 6412', 'SHAHIH_BUKHARI', array['waktu', 'syukur', 'muhasabah', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-lihat-ke-bawah', 'HADITH_SHAHIH', 'Lihatlah orang yang berada di bawahmu dalam urusan dunia, agar engkau tidak meremehkan nikmat Allah yang diberikan kepadamu.', 'HR. Muslim No. 2963', 'SHAHIH_MUSLIM', array['syukur', 'akhlak', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-kaya-hati', 'HADITH_SHAHIH', 'Kekayaan sejati bukanlah banyaknya harta benda, melainkan kekayaan hati yang selalu merasa cukup (qana''ah).', 'HR. Bukhari No. 6446 & Muslim No. 1051', 'MUTTAFAQ_ALAIH', array['syukur', 'rezeki', 'magrib', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-allah-melihat-hati', 'HADITH_SHAHIH', 'Sesungguhnya Allah tidak melihat rupa dan harta kalian, tetapi Dia melihat hati dan amal perbuatan kalian.', 'HR. Muslim No. 2564', 'SHAHIH_MUSLIM', array['ikhlas', 'amal', 'muhasabah', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-lemah-lembut', 'HADITH_SHAHIH', 'Sesungguhnya kelemahlembutan tidaklah berada pada sesuatu melainkan akan menghiasinya, dan tidak dicabut darinya melainkan akan memperburuknya.', 'HR. Muslim No. 2594', 'SHAHIH_MUSLIM', array['akhlak', 'keluarga', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-silaturahmi-rezeki', 'HADITH_SHAHIH', 'Barangsiapa ingin dilapangkan rezekinya dan dipanjangkan keberkahan umurnya, hendaklah ia menyambung tali silaturahmi.', 'HR. Bukhari No. 5986 & Muslim No. 2557', 'MUTTAFAQ_ALAIH', array['ukhuwah', 'keluarga', 'rezeki', 'jumat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-muslim-selamat-lisan', 'HADITH_SHAHIH', 'Seorang muslim sejati adalah yang membuat kaum muslimin lainnya selamat dari gangguan lisan dan tangannya.', 'HR. Bukhari No. 10 & Muslim No. 40', 'MUTTAFAQ_ALAIH', array['akhlak', 'ukhuwah', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-prasangka-buruk', 'HADITH_SHAHIH', 'Jauhilah berprasangka buruk, karena sesungguhnya prasangka buruk adalah sedusta-dustanya ucapan.', 'HR. Bukhari No. 6064 & Muslim No. 2563', 'MUTTAFAQ_ALAIH', array['akhlak', 'ukhuwah', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-kasih-sayang', 'HADITH_SHAHIH', 'Barangsiapa tidak menyayangi sesama, maka ia tidak akan disayangi oleh Allah.', 'HR. Bukhari No. 5997 & Muslim No. 2318', 'MUTTAFAQ_ALAIH', array['akhlak', 'keluarga', 'ukhuwah']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-ilmu-kebaikan', 'HADITH_SHAHIH', 'Barangsiapa yang Allah kehendaki kebaikan padanya, niscaya Allah akan memahamkannya dalam urusan agama.', 'HR. Bukhari No. 71 & Muslim No. 1037', 'MUTTAFAQ_ALAIH', array['ilmu', 'hidayah', 'subuh', 'jumat']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-berkumpul-dzikir', 'HADITH_SHAHIH', 'Tidaklah suatu kaum duduk berkumpul di rumah Allah membaca Al-Qur''an melainkan turun ketenangan dan rahmat menyelimuti mereka.', 'HR. Muslim No. 2699', 'SHAHIH_MUSLIM', array['masjid', 'dzikir', 'ilmu', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-bukhari-jauh-riba-halal', 'HADITH_SHAHIH', 'Mencari rezeki yang halal dengan usaha sendiri adalah kebaikan; tidak ada makanan yang lebih baik daripada hasil kerja tangannya sendiri.', 'HR. Bukhari No. 2072', 'SHAHIH_BUKHARI', array['rezeki', 'zuhur', 'amal']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-doakan-saudara', 'HADITH_SHAHIH', 'Doa seorang muslim untuk saudaranya tanpa sepengetahuannya adalah doa yang mustajab, dan malaikat mengaminkannya.', 'HR. Muslim No. 2733', 'SHAHIH_MUSLIM', array['doa', 'ukhuwah', 'isya']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-wudhu-gugurkan-dosa', 'HADITH_SHAHIH', 'Barangsiapa berwudhu dengan sempurna, maka keluarlah dosa-dosa kecil dari tubuhnya bersama tetesan air wudhu.', 'HR. Muslim No. 245', 'SHAHIH_MUSLIM', array['sholat', 'taubat', 'subuh', 'asar']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-tujuh-naungan', 'HADITH_SHAHIH', 'Salah satu golongan yang mendapat naungan Allah pada hari kiamat adalah seseorang yang hatinya senantiasa terpaut dengan masjid.', 'HR. Bukhari No. 660 & Muslim No. 1031', 'MUTTAFAQ_ALAIH', array['masjid', 'jamaah', 'jumat', 'subuh']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-singkirkan-gangguan', 'HADITH_SHAHIH', 'Menyingkirkan gangguan dari jalan umum termasuk cabang keimanan dan bernilai sedekah di sisi Allah.', 'HR. Bukhari No. 2989 & Muslim No. 35', 'MUTTAFAQ_ALAIH', array['akhlak', 'iman', 'amal', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muslim-mukmin-kuat', 'HADITH_SHAHIH', 'Mukmin yang kuat lebih baik dan lebih dicintai Allah daripada mukmin yang lemah, namun pada keduanya tetap ada kebaikan.', 'HR. Muslim No. 2664', 'SHAHIH_MUSLIM', array['optimis', 'iman', 'subuh', 'zuhur']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true),
  ('hr-muttafaq-saling-memberi-hadiah', 'HADITH_SHAHIH', 'Janganlah kalian saling mendengki, saling membenci, dan saling membelakangi; jadilah hamba-hamba Allah yang bersaudara.', 'HR. Bukhari No. 6065 & Muslim No. 2559', 'MUTTAFAQ_ALAIH', array['ukhuwah', 'akhlak', 'jumat', 'magrib']::text[], 'Kutubus Sittah (Shahih Bukhari & Muslim)', true)
on conflict (id) do update
set kind = excluded.kind,
    text_id = excluded.text_id,
    source_ref = excluded.source_ref,
    grade = excluded.grade,
    themes = excluded.themes,
    verified_by = excluded.verified_by,
    active = excluded.active;
