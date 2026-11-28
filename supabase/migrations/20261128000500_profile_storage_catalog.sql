insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('studytrack-avatars','studytrack-avatars',true,5242880,array['image/jpeg','image/png','image/webp']);

create table public.studytrack_catalog (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('university','course')),
  label text not null check (length(label) between 1 and 160),
  normalized text generated always as (lower(regexp_replace(btrim(label),'[[:space:]]+',' ','g'))) stored,
  aliases text not null default '',
  approved boolean not null default false,
  unique(kind,normalized)
);
alter table public.studytrack_catalog enable row level security;
revoke all on public.studytrack_catalog from public,anon,authenticated;
grant select,insert on public.studytrack_catalog to service_role;
grant usage, select on sequence public.studytrack_catalog_id_seq to service_role;
create policy "Catalog service reads suggestions" on public.studytrack_catalog
  for select to service_role using (true);
create policy "Catalog service records submissions" on public.studytrack_catalog
  for insert to service_role with check (not approved);

insert into public.studytrack_catalog(kind,label,aliases,approved) values
('university','University of the Philippines Diliman','UP Diliman Quezon City',true),
('university','University of the Philippines Manila','UP Manila',true),
('university','University of the Philippines Los Baños','UPLB Laguna',true),
('university','Polytechnic University of the Philippines','PUP Manila Sta Mesa',true),
('university','Technological University of the Philippines','TUP Manila',true),
('university','University of Santo Tomas','UST Manila',true),
('university','De La Salle University','DLSU Manila',true),
('university','Ateneo de Manila University','ADMU Quezon City',true),
('university','Mapúa University','Mapua Manila',true),
('university','Far Eastern University','FEU Manila',true),
('university','Philippine Normal University','PNU Manila',true),
('university','Pamantasan ng Lungsod ng Maynila','PLM Manila',true),
('university','Cavite State University','CvSU Cavite',true),
('university','Batangas State University','BatStateU Batangas',true),
('university','Bulacan State University','BulSU Bulacan',true),
('university','Central Luzon State University','CLSU Nueva Ecija',true),
('university','Bicol University','BU Albay',true),
('university','West Visayas State University','WVSU Iloilo',true),
('university','University of San Carlos','USC Cebu',true),
('university','Cebu Normal University','CNU Cebu',true),
('university','University of San Jose–Recoletos','USJ-R Cebu',true),
('university','Silliman University','SU Dumaguete',true),
('university','Mindanao State University','MSU Marawi',true),
('university','University of Southeastern Philippines','USeP Davao',true),
('university','Ateneo de Davao University','AdDU Davao',true),
('university','Xavier University – Ateneo de Cagayan','XU Cagayan de Oro',true),
('course','BS Information Technology','BSIT',true),
('course','BS Computer Science','BSCS',true),
('course','BS Information Systems','BSIS',true),
('course','BS Computer Engineering','BSCpE',true),
('course','BS Civil Engineering','BSCE',true),
('course','BS Electronics Engineering','BSECE',true),
('course','BS Electrical Engineering','BSEE',true),
('course','BS Mechanical Engineering','BSME',true),
('course','BS Accountancy','BSA',true),
('course','BS Business Administration','BSBA',true),
('course','BS Nursing','BSN',true),
('course','BS Psychology','BSPsych',true),
('course','BS Hospitality Management','BSHM',true),
('course','BS Tourism Management','BSTM',true),
('course','Bachelor of Elementary Education','BEEd',true),
('course','Bachelor of Secondary Education','BSEd',true);
