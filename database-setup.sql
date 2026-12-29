-- NAGARIK ONE: complete database for a NEW, EMPTY Supabase project.
-- Do NOT run this on the project the live site already uses.
-- Run the whole file once in SQL Editor, then edit and run admins.sql.

-- 1. Admin roles
create table if not exists admins(email text, role text not null check(role in ('notices','publicvoice','health','volunteer','flood','opportunity')), primary key(email,role), constraint one_role unique(email));
alter table admins enable row level security;
grant select on admins to authenticated;
create policy "own roles" on admins for select to authenticated using (email = auth.jwt()->>'email');
create or replace function has_role(r text) returns boolean language sql stable security definer set search_path=public as
$$ select exists(select 1 from admins where email = auth.jwt()->>'email' and role = r) $$;

-- 2. Notices
create table notices(
 id bigint generated always as identity primary key,
 date date, bs text, office text not null, title text not null, body text not null, link text);
alter table notices enable row level security;
grant select on notices to anon, authenticated;
grant insert, delete on notices to authenticated;
create policy "read" on notices for select using (true);
create policy "add" on notices for insert to authenticated with check (has_role('notices'));
create policy "remove" on notices for delete to authenticated using (has_role('notices'));
alter publication supabase_realtime add table notices;
insert into notices(date,bs,office,title,body,link) values
('2026-12-19',null,'Ministry of Foreign Affairs','Foreign Minister''s engagements in Syria (Day 1)','The Foreign Minister met Syrian leaders in Damascus and stressed the safety of UN peacekeepers.','https://mofa.gov.np/content/1950/press-release--engagements-of-the-hon--minister/'),
('2026-12-18',null,'Ministry of Foreign Affairs','Foreign Minister to visit Syria and Israel','The visit follows the 16 December strike on peacekeepers. It includes meeting injured Nepali personnel.','https://mofa.gov.np/content/1948/press-release-fm-visit-to-syria-and-israel/'),
('2026-12-16',null,'Ministry of Foreign Affairs','Condemnation of the attack on Nepali peacekeepers in Syria','The Government of Nepal condemned the attack and sent condolences to the bereaved families.','https://mofa.gov.np/content/1947/condemnation-of-the-heinous-attack/'),
('2026-12-02','2083 Mangsir 16','Public Service Commission','Information bulletin with vacancy notices','The Commission''s bulletin for candidates. Open the PDF for advertisements and instructions.','https://psc.gov.np/site_uploads/files/2083-8-16--315648627.pdf'),
('2026-09-07','2083 Bhadau 22','Inland Revenue Department','Booklet on tax exemptions under the Finance Act 2083','Information on tax exemptions, concessions and other provisions.','https://ird.gov.np/content/13632/economic-act--2083---information-booklet-on/'),
('2026-07-22','2083 Saun 6','Inland Revenue Department','Taxpayer incentive gift programme procedure','The working procedure for running the taxpayer incentive gift programme.','https://ird.gov.np/content/13584/taxpayer-incentive-gift-program-operating-procedures--2083/'),
('2026-07-16','2083 Asar 31','Inland Revenue Department','VAT on ride-sharing services','Public notice on how value added tax applies to ride-sharing services.','https://ird.gov.np/content/13580/public-notice---public-notice-regarding-value/'),
(null,'Apply by end of Poush 2083','Inland Revenue Office, Kalanki','Tax exemption and scheme under Finance Bill 2083','Taxpayers under this office are asked to apply by the end of Poush to use the facility.','https://ird.gov.np/content/13556/finance-bill--2083-exemptions-and-schemes/');

-- 3. Flood relief
-- Run once in Supabase SQL Editor (after the roles code)
create table flood_materials(id bigint generated always as identity primary key, created_at timestamptz default now(),
 user_id uuid default auth.uid(), email text default (auth.jwt()->>'email'),
 category text not null, item text not null, quantity numeric not null check(quantity>0), unit text not null,
 condition text not null, handover text not null, area text not null, note text, status text not null default 'Pending');
alter table flood_materials enable row level security;
grant select on flood_materials to authenticated;
grant insert(category,item,quantity,unit,condition,handover,area,note) on flood_materials to authenticated;
grant update(status) on flood_materials to authenticated;
create policy "add own" on flood_materials for insert to authenticated with check (user_id=auth.uid());
create policy "see" on flood_materials for select to authenticated using (user_id=auth.uid() or has_role('flood'));
create policy "status" on flood_materials for update to authenticated using (has_role('flood'));

-- 4. Education and Opportunity
-- Run once in Supabase SQL Editor
create table opportunities(id bigint generated always as identity primary key, created_at timestamptz default now(),
 category text not null check(category in('scholarship','education','traffic','green','campus')),
 title text not null, description text not null, deadline date, location text, image text,
 status text not null default 'open' check(status in('open','upcoming','closed')),
 permanent boolean not null default false, title_np text, description_np text);
create table applications(id bigint generated always as identity primary key, created_at timestamptz default now(),
 user_id uuid default auth.uid(), email text default (auth.jwt()->>'email'),
 opp_id bigint not null references opportunities on delete cascade,
 full_name text not null, phone text not null, message text,
 result text not null default 'pending' check(result in('pending','selected','not_selected')),
 symbol_no text, score text, rank text, remarks text, unique(user_id,opp_id));
alter table opportunities enable row level security;
alter table applications enable row level security;
grant select on opportunities to anon, authenticated;
grant insert, update, delete on opportunities to authenticated;
grant select on applications to authenticated;
grant insert(opp_id,full_name,phone,message) on applications to authenticated;
grant update(result,symbol_no,score,rank,remarks) on applications to authenticated;
create policy "read" on opportunities for select using(true);
create policy "manage" on opportunities for all to authenticated using(has_role('opportunity')) with check(has_role('opportunity'));
create policy "apply" on applications for insert to authenticated with check(user_id=auth.uid() and exists(select 1 from opportunities o where o.id=opp_id and o.status<>'closed'));
create policy "see" on applications for select to authenticated using(user_id=auth.uid() or has_role('opportunity'));
create policy "result" on applications for update to authenticated using(has_role('opportunity'));
insert into storage.buckets(id,name,public) values('opportunity','opportunity',true) on conflict do nothing;
create policy "opp upload" on storage.objects for insert to authenticated with check(bucket_id='opportunity' and has_role('opportunity'));
create policy "keep permanent" on opportunities as restrictive for delete to authenticated using(not permanent);
create policy "lock permanent" on opportunities as restrictive for update to authenticated using(not permanent);
grant delete on applications to authenticated;
create policy "remove" on applications for delete to authenticated using(has_role('opportunity'));

insert into opportunities(category,title,title_np,description,description_np,status,image,permanent) values
('traffic','Traffic Smart Volunteer Drive','ट्राफिक सचेतना स्वयंसेवा अभियान','Join a community team supporting road safety awareness and pedestrian guidance.','सडक सुरक्षा सचेतना र पैदलयात्री सहयोगका लागि समुदायसँग जोडिनुहोस्।','open',null,true),
('green','Green Streets: Plantation Day','हरित सडक: वृक्षरोपण दिवस','A community tree planting activity. Event details to be announced.','सामुदायिक वृक्षरोपण कार्यक्रम। थप विवरण पछि जानकारी गराइनेछ।','upcoming',null,false),
('green','River Revival: Clean-up Mission','नदी पुनर्जीवन: सरसफाइ अभियान','Riverbank clean-up and community awareness event.','नदी किनार सरसफाइ तथा जनचेतना कार्यक्रम।','upcoming',null,false),
('green','Chautari Care Project','चौतारी संरक्षण अभियान','Help care for shared resting places through clean-up and beautification.','सार्वजनिक चौतारी सफाइ तथा सौन्दर्यीकरणमा सहयोग गर्नुहोस्।','upcoming',null,false),
('campus','St. Xavier’s Eco-Sphere Club: Bagmati Action','सेन्ट जेभियर्स इको-स्फियर क्लब: बागमती अभियान','Demo listing, not an official announcement: a student club event on river care.','नमुना सूची, आधिकारिक घोषणा होइन: नदी संरक्षणसम्बन्धी विद्यार्थी क्लब कार्यक्रम।','upcoming',null,false),
('campus','Campus Changemakers: Community Outreach','क्याम्पस चेन्जमेकर: सामुदायिक अभियान','Inter-college volunteering for students who want to contribute locally.','स्थानीय समुदायमा योगदान गर्न चाहने विद्यार्थीका लागि अन्तर-कलेज स्वयंसेवा।','upcoming',null,false),
('scholarship','IOE Entrance Scholarship Notice','IOE प्रवेश छात्रवृत्ति सूचना','Institute of Engineering entrance scholarship. Dates and eligibility to be announced.','इन्जिनियरिङ अध्ययन संस्थानको प्रवेश छात्रवृत्ति। मिति र योग्यता पछि जानकारी गराइनेछ।','upcoming',null,false),
('scholarship','CEE Scholarship Notice','CEE छात्रवृत्ति सूचना','Common Entrance Examination scholarship. Schedule to be announced.','साझा प्रवेश परीक्षा छात्रवृत्ति। तालिका पछि जानकारी गराइनेछ।','upcoming',null,false),
('scholarship','Kathmandu Metropolitan City Scholarship','काठमाडौं महानगरपालिका छात्रवृत्ति','The attached notice is from 2082. The current application period is to be announced.','संलग्न सूचना २०८२ सालको हो। हालको आवेदन अवधि पछि जानकारी गराइनेछ।','upcoming','opp-scholarship.jpg',false);
update opportunities set status='open', description='Help pedestrians cross safely and share road safety messages with a traffic police team.

Place: Maitighar Mandala, Kathmandu
Date: Sunday to Friday
Time: 9:00–11:00 AM or 4:00–6:00 PM', description_np='ट्राफिक प्रहरीसँग मिलेर पैदलयात्रीलाई सहयोग गर्नुहोस् र सडक सुरक्षाको सन्देश दिनुहोस्।

स्थान: माइतीघर मण्डला, काठमाडौं
मिति: आइतबारदेखि शुक्रबार
समय: बिहान ९:००–११:०० वा साँझ ४:००–६:००' where title='Traffic Smart Volunteer Drive';
update opportunities set status='open', description='Plant and protect young trees. Wear sturdy shoes and bring water.

Place: Manohara riverside, Bhaktapur
Date: Saturday, 9 January 2027
Time: 7:00–10:00 AM', description_np='बिरुवा रोप्नुहोस् र जोगाउनुहोस्। बलियो जुत्ता लगाउनुहोस् र पानी ल्याउनुहोस्।

स्थान: मनोहरा नदी किनार, भक्तपुर
मिति: शनिबार, ९ जनवरी २०२७
समय: बिहान ७:००–१०:००' where title='Green Streets: Plantation Day';
update opportunities set status='open', description='Collect and sort riverbank waste. Gloves and bags are provided.

Place: Bagmati riverbank, Thapathali
Date: Saturday, 16 January 2027
Time: 7:30–10:30 AM', description_np='नदी किनारको फोहोर संकलन र वर्गीकरण गर्नुहोस्। पन्जा र झोला उपलब्ध गराइन्छ।

स्थान: बागमती किनार, थापाथली
मिति: शनिबार, १६ जनवरी २०२७
समय: बिहान ७:३०–१०:३०' where title='River Revival: Clean-up Mission';
update opportunities set status='open', description='Clean, repaint and beautify community resting places.

Place: Mangal Bazar, Patan
Date: Saturday, 23 January 2027
Time: 8:00–11:00 AM', description_np='सार्वजनिक चौतारी सफा गर्नुहोस्, रङ लगाउनुहोस् र सजाउनुहोस्।

स्थान: मंगलबजार, पाटन
मिति: शनिबार, २३ जनवरी २०२७
समय: बिहान ८:००–११:००' where title='Chautari Care Project';
update opportunities set status='open', description='Demo event: a student session on river care followed by a short clean-up.

Place: St. Xavier’s College, Maitighar
Date: Friday, 29 January 2027
Time: 2:00–4:30 PM', description_np='नमुना कार्यक्रम: नदी संरक्षणबारे विद्यार्थी छलफल र छोटो सरसफाइ।

स्थान: सेन्ट जेभियर्स कलेज, माइतीघर
मिति: शुक्रबार, २९ जनवरी २०२७
समय: दिउँसो २:००–४:३०' where title='St. Xavier’s Eco-Sphere Club: Bagmati Action';
update opportunities set status='open', description='Join students from different colleges to run a reading and hygiene awareness camp.

Place: Kirtipur community area
Date: Saturday, 30 January 2027
Time: 10:00 AM–2:00 PM', description_np='विभिन्न कलेजका विद्यार्थीसँग पठन तथा सरसफाइ सचेतना शिविर चलाउनुहोस्।

स्थान: कीर्तिपुर सामुदायिक क्षेत्र
मिति: शनिबार, ३० जनवरी २०२७
समय: बिहान १०:००–दिउँसो २:००' where title='Campus Changemakers: Community Outreach';

-- 5. Public Voice
-- Run once in Supabase SQL Editor
create table pv(id bigint generated always as identity primary key, kind text not null check(kind in('complaint','project','vote','setting','suggestion')),
 owner uuid default auth.uid(), data jsonb not null, created_at timestamptz default now());
create table pv_member(user_id uuid primary key default auth.uid(), ward text not null);
create unique index one_vote on pv(owner,(data->>'projectId')) where kind='vote';
alter table pv enable row level security;
alter table pv_member enable row level security;
grant select on pv to anon, authenticated;
grant insert, update, delete on pv to authenticated;
grant select, insert on pv_member to authenticated;
create function my_ward() returns text language sql stable security definer set search_path=public as
$$ select ward from pv_member where user_id=auth.uid() $$;
create function ward_of(x text) returns text language sql immutable as $$ select substring(x from '[0-9]+') $$;
create policy "member read" on pv_member for select to authenticated using(user_id=auth.uid());
create policy "member add" on pv_member for insert to authenticated with check(user_id=auth.uid());
create policy "read" on pv for select using(kind in('project','vote','setting') or data->>'status'='approved' or owner=auth.uid() or has_role('publicvoice'));
create policy "citizen add" on pv for insert to authenticated with check(owner=auth.uid() and (
 (kind in('complaint','suggestion') and data->>'status'='pending' and ward_of(data->>'ward')=my_ward())
 or (kind='vote' and ward_of(data->>'projectWard')=my_ward())));
create policy "admin add" on pv for insert to authenticated with check(has_role('publicvoice'));
create policy "admin edit" on pv for update to authenticated using(has_role('publicvoice'));
create policy "admin delete" on pv for delete to authenticated using(has_role('publicvoice'));
create function pv_append(p_id bigint, p_field text, p_item jsonb) returns void language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null or p_field not in('citizenFeedback','contentReports') then raise exception 'Not allowed'; end if;
 update pv set data=jsonb_set(data,array[p_field],coalesce(data->p_field,'[]'::jsonb)||p_item)
 where id=p_id and kind='complaint' and data->>'status'='approved' and ward_of(data->>'ward')=my_ward();
 if not found then raise exception 'Not allowed'; end if;
end $$;
insert into storage.buckets(id,name,public,file_size_limit) values('pv','pv',true,20971520) on conflict do nothing;
create policy "pv upload" on storage.objects for insert to authenticated with check(bucket_id='pv' and (storage.foldername(name))[1]=auth.uid()::text);
create policy "pv see" on storage.objects for select to authenticated using(bucket_id='pv' and has_role('publicvoice'));
create policy "pv remove" on storage.objects for delete to authenticated using(bucket_id='pv' and has_role('publicvoice'));

-- 6. Health
-- Run once in Supabase SQL Editor
create table health_hospitals(id bigint generated always as identity primary key, name text not null, location text not null, phone text, email text,
 normal_beds int not null default 0 check(normal_beds>=0), icu_beds int not null default 0 check(icu_beds>=0), blood jsonb not null default '{}');
create table health_vaccines(id bigint generated always as identity primary key, hospital_id bigint not null references health_hospitals on delete cascade,
 vaccine text not null, disease text not null, date date not null, time text not null, age text not null);
create table health_history(id bigint generated always as identity primary key, at timestamptz default now(), action text not null);
alter table health_hospitals enable row level security;
alter table health_vaccines enable row level security;
alter table health_history enable row level security;
grant select on health_hospitals, health_vaccines to anon, authenticated;
grant insert, update, delete on health_hospitals, health_vaccines to authenticated;
grant select, delete on health_history to authenticated;
create policy "read" on health_hospitals for select using(true);
create policy "read" on health_vaccines for select using(true);
create policy "manage" on health_hospitals for all to authenticated using(has_role('health')) with check(has_role('health'));
create policy "manage" on health_vaccines for all to authenticated using(has_role('health')) with check(has_role('health'));
create policy "see" on health_history for select to authenticated using(has_role('health'));
create policy "clear" on health_history for delete to authenticated using(has_role('health'));
create function health_log() returns trigger language plpgsql security definer set search_path=public as $$
declare r jsonb := to_jsonb(case when tg_op='DELETE' then old else new end);
begin insert into health_history(action) values(tg_op||' · '||coalesce(r->>'name',r->>'vaccine')); return null; end $$;
insert into health_hospitals(name,location,phone,email,normal_beds,icu_beds,blood) values('Civil Service Hospital','Minbhawan, Kathmandu','01-4793000','info@csh.gov.np',120,20,'{"A+":15,"A-":5,"B+":18,"B-":4,"O+":20,"O-":3,"AB+":8,"AB-":2}');
insert into health_hospitals(name,location,phone,email,normal_beds,icu_beds,blood) values('Norvic International Hospital','Thapathali, Kathmandu','+977-1-5970032','info@norvichospital.com',100,25,'{"A+":12,"A-":3,"B+":14,"B-":2,"O+":16,"O-":2,"AB+":6,"AB-":1}');
insert into health_hospitals(name,location,phone,email,normal_beds,icu_beds,blood) values('Grande International Hospital','Dhapasi, Kathmandu','+977-1-5159266','info@grandehospital.com',150,30,'{"A+":10,"A-":3,"B+":15,"B-":2,"O+":18,"O-":3,"AB+":7,"AB-":2}');
insert into health_hospitals(name,location,phone,email,normal_beds,icu_beds,blood) values('Bir Hospital','Mahaboudha, Kathmandu','+977-1-5321119','info@birhospital.gov.np',180,18,'{"A+":20,"A-":4,"B+":17,"B-":3,"O+":22,"O-":4,"AB+":9,"AB-":2}');
insert into health_vaccines(hospital_id,vaccine,disease,date,time,age) select id,'BCG','Tuberculosis','2027-01-10','10:00','Newborn' from health_hospitals where name='Civil Service Hospital';
insert into health_vaccines(hospital_id,vaccine,disease,date,time,age) select id,'Polio','Polio','2027-01-15','11:00','Infants' from health_hospitals where name='Bir Hospital';
insert into health_vaccines(hospital_id,vaccine,disease,date,time,age) select id,'MMR','Measles, Mumps and Rubella','2027-01-20','09:30','Children' from health_hospitals where name='Norvic International Hospital';
create trigger log after insert or update or delete on health_hospitals for each row execute function health_log();
create trigger log after insert or update or delete on health_vaccines for each row execute function health_log();
