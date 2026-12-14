-- Fictional demo data only. Safe to re-run.
insert into public.service_categories (name, slug, description) values
('Home Repair','home-repair','General home maintenance and repair'),
('Electrical','electrical','Electrical installation and repair'),
('Plumbing','plumbing','Plumbing installation and repair'),
('Cleaning','cleaning','Residential and commercial cleaning'),
('Air Conditioning','air-conditioning','Aircon cleaning and repair'),
('Appliance Repair','appliance-repair','Household appliance servicing'),
('Automotive','automotive','Vehicle repair and maintenance'),
('Beauty & Wellness','beauty-wellness','Beauty and wellness services'),
('Catering','catering','Food preparation and catering'),
('Events','events','Event planning and rentals'),
('IT & Computer','it-computer','Computer and technology support'),
('Pest Control','pest-control','Pest inspection and treatment')
on conflict (slug) do update set name = excluded.name, description = excluded.description;

insert into public.merchants (name, slug, category_id, description, contact_name, email, phone, address, city, province, is_verified, is_active)
select v.name, v.slug, c.id, v.description, v.contact_name, v.email, v.phone, v.address, v.city, v.province, false, true
from (values
('Northstar Home Fix','northstar-home-fix','home-repair','Small home repairs, painting and maintenance.','Demo Contact','northstar@example.com','0900-000-0101','Rizal Street','Bacolod City','Negros Occidental'),
('BrightWire Electrical','brightwire-electrical','electrical','Residential wiring, lighting and electrical checks.','Demo Contact','brightwire@example.com','0900-000-0102','Lacson Street','Bacolod City','Negros Occidental'),
('BlueTap Plumbing','bluetap-plumbing','plumbing','Leak repairs, faucet installation and plumbing maintenance.','Demo Contact','bluetap@example.com','0900-000-0103','Lopez Jaena Street','Talisay City','Negros Occidental'),
('FreshNest Cleaning','freshnest-cleaning','cleaning','Home, apartment and small-office cleaning.','Demo Contact','freshnest@example.com','0900-000-0104','Burgos Street','Silay City','Negros Occidental'),
('CoolBreeze Aircon Care','coolbreeze-aircon-care','air-conditioning','Air-conditioning cleaning and preventive maintenance.','Demo Contact','coolbreeze@example.com','0900-000-0105','Hernaez Street','Bacolod City','Negros Occidental'),
('FixRight Appliance Hub','fixright-appliance-hub','appliance-repair','Basic appliance diagnostics and repair.','Demo Contact','fixright@example.com','0900-000-0106','National Highway','Kabankalan City','Negros Occidental'),
('RoadReady Auto Service','roadready-auto-service','automotive','Vehicle inspection, oil change and basic repair.','Demo Contact','roadready@example.com','0900-000-0107','Araneta Avenue','Bacolod City','Negros Occidental'),
('GlowUp Beauty Studio','glowup-beauty-studio','beauty-wellness','Hair, nails and beauty care appointments.','Demo Contact','glowup@example.com','0900-000-0108','Gatuslao Street','Bacolod City','Negros Occidental'),
('Casa Fiesta Catering','casa-fiesta-catering','catering','Party trays and small-event catering packages.','Demo Contact','casafiesta@example.com','0900-000-0109','Lopez Jaena Street','Bago City','Negros Occidental'),
('Gather & Grace Events','gather-grace-events','events','Coordination and styling for intimate celebrations.','Demo Contact','gathergrace@example.com','0900-000-0110','Rizal Street','Bacolod City','Negros Occidental'),
('ByteBuddy Computer Care','bytebuddy-computer-care','it-computer','Computer troubleshooting, setup and tune-ups.','Demo Contact','bytebuddy@example.com','0900-000-0111','La Paz Plaza','Iloilo City','Iloilo'),
('SafeHome Pest Solutions','safehome-pest-solutions','pest-control','Home pest inspection and general pest treatment.','Demo Contact','safehome@example.com','0900-000-0112','Quezon Street','Roxas City','Capiz'),
('Iloilo HandyPro','iloilo-handypro','home-repair','Furniture assembly and household maintenance.','Demo Contact','handypro@example.com','0900-000-0113','Jaro Plaza','Iloilo City','Iloilo'),
('MetroVolt Services','metrovolt-services','electrical','Electrical troubleshooting and fixture installation.','Demo Contact','metrovolt@example.com','0900-000-0114','Mandurriao','Iloilo City','Iloilo'),
('PipeWise Iloilo','pipewise-iloilo','plumbing','Drain clearing and bathroom plumbing repairs.','Demo Contact','pipewise@example.com','0900-000-0115','Molo','Iloilo City','Iloilo'),
('NeatStreet Cleaning Co','neatstreet-cleaning-co','cleaning','Move-in, move-out and recurring cleaning.','Demo Contact','neatstreet@example.com','0900-000-0116','Leganes Road','Iloilo City','Iloilo'),
('IslandCool Aircon','islandcool-aircon','air-conditioning','Aircon servicing for homes and shops.','Demo Contact','islandcool@example.com','0900-000-0117','Jordan','Guimaras','Guimaras'),
('Appliance Aid Panay','appliance-aid-panay','appliance-repair','Washer, refrigerator and small appliance service.','Demo Contact','applianceaid@example.com','0900-000-0118','Roxas Avenue','Roxas City','Capiz'),
('Panay Motor Works','panay-motor-works','automotive','Motorcycle and light vehicle maintenance.','Demo Contact','panaymotor@example.com','0900-000-0119','Mambusao Road','Roxas City','Capiz'),
('Bloom Beauty Corner','bloom-beauty-corner','beauty-wellness','Beauty treatments and personal care services.','Demo Contact','bloom@example.com','0900-000-0120','Kalibo Town Center','Kalibo','Aklan'),
('SavorBox Catering','savorbox-catering','catering','Packed meals and catering for family occasions.','Demo Contact','savorbox@example.com','0900-000-0121','Kalibo','Kalibo','Aklan'),
('Moments Made Events','moments-made-events','events','Event setup, decorations and coordination.','Demo Contact','moments@example.com','0900-000-0122','San Jose','San Jose de Buenavista','Antique'),
('TechTayo Support','techtayo-support','it-computer','Wi-Fi setup, PC support and basic networking.','Demo Contact','techtayo@example.com','0900-000-0123','Bacolod Downtown','Bacolod City','Negros Occidental'),
('BugShield Home Care','bugshield-home-care','pest-control','Preventive pest control for homes and offices.','Demo Contact','bugshield@example.com','0900-000-0124','Himamaylan','Himamaylan City','Negros Occidental'),
('Sagay Home Helpers','sagay-home-helpers','home-repair','Home maintenance and minor carpentry jobs.','Demo Contact','sagayhelpers@example.com','0900-000-0125','Old Sagay','Sagay City','Negros Occidental'),
('Kabankalan PowerCare','kabankalan-powercare','electrical','Electrical repairs and lighting upgrades.','Demo Contact','powercare@example.com','0900-000-0126','Central Market Area','Kabankalan City','Negros Occidental'),
('Guimaras Pipe & Pump','guimaras-pipe-pump','plumbing','Water pump installation and plumbing maintenance.','Demo Contact','guimaraspipe@example.com','0900-000-0127','Buenavista','Buenavista','Guimaras'),
('Aklan Shine Cleaning','aklan-shine-cleaning','cleaning','Residential cleaning and turnover services.','Demo Contact','aklanshine@example.com','0900-000-0128','New Washington Road','Kalibo','Aklan'),
('Antique CoolCare','antique-coolcare','air-conditioning','Aircon cleaning and cooling performance checks.','Demo Contact','antiquecool@example.com','0900-000-0129','Sibalom','Sibalom','Antique'),
('Panay Device Doctors','panay-device-doctors','appliance-repair','Small appliance and electronics troubleshooting.','Demo Contact','devicedoctors@example.com','0900-000-0130','Passi City Proper','Passi City','Iloilo')
) as v(name,slug,category_slug,description,contact_name,email,phone,address,city,province)
join public.service_categories c on c.slug = v.category_slug
on conflict (slug) do update set
  name = excluded.name,
  category_id = excluded.category_id,
  description = excluded.description,
  city = excluded.city,
  province = excluded.province,
  is_active = true;

insert into public.merchant_services (merchant_id, name, description, price, price_unit)
select m.id, s.name, s.description, s.price, s.price_unit
from (values
('northstar-home-fix','Minor home repair','Demo starting price',500::numeric,'per visit'),
('brightwire-electrical','Electrical inspection','Demo starting price',600::numeric,'per visit'),
('bluetap-plumbing','Leak repair','Demo starting price',450::numeric,'per job'),
('freshnest-cleaning','Standard home cleaning','Demo starting price',800::numeric,'per session'),
('coolbreeze-aircon-care','Aircon cleaning','Demo starting price',500::numeric,'per unit'),
('fixright-appliance-hub','Appliance diagnosis','Demo starting price',350::numeric,'per unit'),
('roadready-auto-service','Basic vehicle check','Demo starting price',500::numeric,'per service'),
('glowup-beauty-studio','Beauty consultation','Demo starting price',200::numeric,'per session'),
('casa-fiesta-catering','Party food package','Demo starting price',250::numeric,'per person'),
('gather-grace-events','Event coordination','Demo starting price',2500::numeric,'per event'),
('bytebuddy-computer-care','Computer checkup','Demo starting price',400::numeric,'per device'),
('safehome-pest-solutions','Pest inspection','Demo starting price',500::numeric,'per visit')
) as s(slug,name,description,price,price_unit)
join public.merchants m on m.slug = s.slug
on conflict (merchant_id,name) do update set description=excluded.description, price=excluded.price, price_unit=excluded.price_unit;

-- Exact service listings used by the homepage category filters.
-- Every listed service is attached to active demo merchants in its matching category.
-- Re-running this section safely updates existing demo service rows.

with service_catalog(service_name, category_slug, description) as (
  values
  ('Appliance Repair', 'appliance-repair', 'Demo service listing'),
  ('Gardening / Gardener', 'home-repair', 'Demo service listing'),
  ('Laundry', 'cleaning', 'Demo service listing'),
  ('Nail Technician', 'beauty-wellness', 'Demo service listing'),
  ('Makeup Artist', 'beauty-wellness', 'Demo service listing'),
  ('Driver', 'automotive', 'Demo service listing'),
  ('Laundry Services', 'cleaning', 'Demo service listing'),
  ('Cook / Chef', 'catering', 'Demo service listing'),
  ('Carpenter', 'home-repair', 'Demo service listing'),
  ('Plumber', 'plumbing', 'Demo service listing'),
  ('Electrician', 'electrical', 'Demo service listing'),
  ('Painter', 'home-repair', 'Demo service listing'),
  ('House Cleaning', 'cleaning', 'Demo service listing'),
  ('AC Repair', 'air-conditioning', 'Demo service listing'),
  ('Hair Stylist', 'beauty-wellness', 'Demo service listing'),
  ('Barber', 'beauty-wellness', 'Demo service listing'),
  ('Mason', 'home-repair', 'Demo service listing'),
  ('Welder', 'home-repair', 'Demo service listing'),
  ('Roofer', 'home-repair', 'Demo service listing'),
  ('Pest Control', 'pest-control', 'Demo service listing'),
  ('Moving Service', 'home-repair', 'Demo service listing'),
  ('Car Wash', 'automotive', 'Demo service listing'),
  ('Phone Repair', 'it-computer', 'Demo service listing'),
  ('Computer Repair', 'it-computer', 'Demo service listing'),
  ('Tutor', 'it-computer', 'Demo service listing'),
  ('Photographer', 'events', 'Demo service listing'),
  ('Event Planner', 'events', 'Demo service listing'),
  ('Tailor', 'beauty-wellness', 'Demo service listing'),
  ('Pet Groomer', 'beauty-wellness', 'Demo service listing'),
  ('Babysitter', 'beauty-wellness', 'Demo service listing'),
  ('Massage Therapist', 'beauty-wellness', 'Demo service listing'),
  ('Fitness Trainer', 'beauty-wellness', 'Demo service listing'),
  ('Locksmith', 'home-repair', 'Demo service listing'),
  ('Handyman', 'home-repair', 'Demo service listing'),
  ('Flooring', 'home-repair', 'Demo service listing'),
  ('Window Cleaning', 'cleaning', 'Demo service listing'),
  ('Pool Service', 'home-repair', 'Demo service listing'),
  ('Car Mechanic', 'automotive', 'Demo service listing'),
  ('Delivery', 'automotive', 'Demo service listing'),
  ('Dry Cleaning', 'cleaning', 'Demo service listing'),
  ('Interior Design', 'home-repair', 'Demo service listing'),
  ('Plastering', 'home-repair', 'Demo service listing'),
  ('Gardener', 'home-repair', 'Demo service listing'),
  ('Floor Repair', 'home-repair', 'Demo service listing'),
  ('Roof Repair', 'home-repair', 'Demo service listing'),
  ('Appliance Install', 'appliance-repair', 'Demo service listing'),
  ('Shoe Repair', 'home-repair', 'Demo service listing'),
  ('Catering', 'catering', 'Demo service listing'),
  ('Elder Care', 'beauty-wellness', 'Demo service listing'),
  ('Other Services', 'home-repair', 'Demo service listing')
)
insert into public.merchant_services (merchant_id, name, description, is_active)
select m.id, sc.service_name, sc.description, true
from service_catalog sc
join public.service_categories c on c.slug = sc.category_slug
join public.merchants m on m.category_id = c.id and m.is_active = true
on conflict (merchant_id, name) do update
set description = excluded.description, is_active = true;

-- Verification: this result must return zero rows after the seed completes.
with service_catalog(service_name, category_slug) as (
  values
  ('Appliance Repair', 'appliance-repair'),
  ('Gardening / Gardener', 'home-repair'),
  ('Laundry', 'cleaning'),
  ('Nail Technician', 'beauty-wellness'),
  ('Makeup Artist', 'beauty-wellness'),
  ('Driver', 'automotive'),
  ('Laundry Services', 'cleaning'),
  ('Cook / Chef', 'catering'),
  ('Carpenter', 'home-repair'),
  ('Plumber', 'plumbing'),
  ('Electrician', 'electrical'),
  ('Painter', 'home-repair'),
  ('House Cleaning', 'cleaning'),
  ('AC Repair', 'air-conditioning'),
  ('Hair Stylist', 'beauty-wellness'),
  ('Barber', 'beauty-wellness'),
  ('Mason', 'home-repair'),
  ('Welder', 'home-repair'),
  ('Roofer', 'home-repair'),
  ('Pest Control', 'pest-control'),
  ('Moving Service', 'home-repair'),
  ('Car Wash', 'automotive'),
  ('Phone Repair', 'it-computer'),
  ('Computer Repair', 'it-computer'),
  ('Tutor', 'it-computer'),
  ('Photographer', 'events'),
  ('Event Planner', 'events'),
  ('Tailor', 'beauty-wellness'),
  ('Pet Groomer', 'beauty-wellness'),
  ('Babysitter', 'beauty-wellness'),
  ('Massage Therapist', 'beauty-wellness'),
  ('Fitness Trainer', 'beauty-wellness'),
  ('Locksmith', 'home-repair'),
  ('Handyman', 'home-repair'),
  ('Flooring', 'home-repair'),
  ('Window Cleaning', 'cleaning'),
  ('Pool Service', 'home-repair'),
  ('Car Mechanic', 'automotive'),
  ('Delivery', 'automotive'),
  ('Dry Cleaning', 'cleaning'),
  ('Interior Design', 'home-repair'),
  ('Plastering', 'home-repair'),
  ('Gardener', 'home-repair'),
  ('Floor Repair', 'home-repair'),
  ('Roof Repair', 'home-repair'),
  ('Appliance Install', 'appliance-repair'),
  ('Shoe Repair', 'home-repair'),
  ('Catering', 'catering'),
  ('Elder Care', 'beauty-wellness'),
  ('Other Services', 'home-repair')
)
select sc.service_name as service_without_demo_merchant, sc.category_slug
from service_catalog sc
where not exists (
  select 1
  from public.service_categories c
  join public.merchants m on m.category_id = c.id and m.is_active = true
  join public.merchant_services ms on ms.merchant_id = m.id
  where c.slug = sc.category_slug
    and ms.name = sc.service_name
    and ms.is_active = true
);


-- Demo merchant profile image paths.
-- Upload matching PNG files into the repository's /profile folder.
update public.merchants
set logo_url = 'profile/' || slug || '.png'
where slug in (
  'northstar-home-fix',
  'brightwire-electrical',
  'bluetap-plumbing',
  'freshnest-cleaning',
  'coolbreeze-aircon-care',
  'fixright-appliance-hub',
  'roadready-auto-service',
  'glowup-beauty-studio',
  'casa-fiesta-catering',
  'gather-grace-events',
  'bytebuddy-computer-care',
  'safehome-pest-solutions',
  'iloilo-handypro',
  'metrovolt-services',
  'pipewise-iloilo',
  'neatstreet-cleaning-co',
  'islandcool-aircon',
  'appliance-aid-panay',
  'panay-motor-works',
  'bloom-beauty-corner',
  'savorbox-catering',
  'moments-made-events',
  'techtayo-support',
  'bugshield-home-care',
  'sagay-home-helpers',
  'kabankalan-powercare',
  'guimaras-pipe-pump',
  'aklan-shine-cleaning',
  'antique-coolcare',
  'panay-device-doctors'
);
