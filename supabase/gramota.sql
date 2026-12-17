-- Порталдан грамота алу: оқушы аты-жөнін жазады → мектепішілік кезеңдегі жүлделері шығады.
-- schema.sql-ден кейін орындалады.

-- Атты салыстыру үшін қалыпқа келтіру: кіші әріп, бос орындар, қазақ әріптері орыс әріптеріне
create or replace function public.name_key(p text) returns text
language sql immutable set search_path = '' as $$
  select translate(lower(btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'))), 'әғқңөұүһіё', 'агкноуухие');
$$;

create or replace function public.find_certificates(p_name text)
returns table (code text, name text, class_name text, title text, type text, level text,
               nomination text, place smallint, award text, event_date date)
language sql stable security definer set search_path = '' as $$
  with q as (select string_to_array(public.name_key(p_name), ' ') w)
  select p.cert_code, s.full_name, coalesce(p.class_at_event, s.class_name), e.title, e.type, e.level,
         p.nomination, p.place, p.award, e.event_date
  from q, public.participations p
  join public.events e on e.id = p.event_id and e.published
  join public.students s on s.id = p.student_id
  cross join lateral (select string_to_array(public.name_key(s.full_name), ' ') sw) n
  where array_length(q.w, 1) >= 2
    and e.level = 'Мектепішілік'
    and (p.place between 1 and 3 or p.award is not null)
    and ((n.sw[1] = q.w[1] and n.sw[2] = q.w[2]) or (n.sw[1] = q.w[2] and n.sw[2] = q.w[1]))
  order by e.event_date desc, p.place
  limit 30;
$$;

create or replace function public.certificate(p_code text)
returns table (code text, name text, class_name text, title text, type text, level text,
               nomination text, place smallint, award text, event_date date)
language sql stable security definer set search_path = '' as $$
  select p.cert_code, s.full_name, coalesce(p.class_at_event, s.class_name), e.title, e.type, e.level,
         p.nomination, p.place, p.award, e.event_date
  from public.participations p
  join public.events e on e.id = p.event_id and e.published
  join public.students s on s.id = p.student_id
  where p.cert_code = upper(btrim(p_code)) and e.level = 'Мектепішілік'
    and (p.place between 1 and 3 or p.award is not null)
  limit 1;
$$;

revoke execute on function public.find_certificates(text), public.certificate(text) from public;
grant execute on function public.find_certificates(text), public.certificate(text) to anon, authenticated;
grant execute on function public.name_key(text) to anon, authenticated;
