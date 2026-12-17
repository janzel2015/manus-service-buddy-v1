-- Private customer-to-merchant messaging and permanent public merchant IDs.
create sequence if not exists public.merchant_public_id_seq;

alter table public.merchants
  add column if not exists public_id text;

alter table public.merchants
  alter column public_id set default ('SB-' || lpad(nextval('public.merchant_public_id_seq')::text, 6, '0'));

update public.merchants
set public_id = 'SB-' || lpad(nextval('public.merchant_public_id_seq')::text, 6, '0')
where public_id is null;

create unique index if not exists merchants_public_id_uidx
  on public.merchants(public_id);

create table if not exists public.message_conversations (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (merchant_id, customer_id)
);

create index if not exists message_conversations_customer_recent_idx
  on public.message_conversations(customer_id, last_message_at desc);
create index if not exists message_conversations_merchant_recent_idx
  on public.message_conversations(merchant_id, last_message_at desc);

create table if not exists public.private_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.message_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists private_messages_conversation_created_idx
  on public.private_messages(conversation_id, created_at);

alter table public.message_conversations enable row level security;
alter table public.private_messages enable row level security;

drop policy if exists "Conversation participants can read conversations" on public.message_conversations;
create policy "Conversation participants can read conversations"
on public.message_conversations for select to authenticated
using (
  customer_id = auth.uid()
  or exists (
    select 1 from public.merchants m
    where m.id = merchant_id and m.auth_user_id = auth.uid()
  )
);

drop policy if exists "Customers can start conversations" on public.message_conversations;
create policy "Customers can start conversations"
on public.message_conversations for insert to authenticated
with check (
  customer_id = auth.uid()
  and not exists (
    select 1 from public.merchants m where m.auth_user_id = auth.uid()
  )
);

drop policy if exists "Conversation participants can read private messages" on public.private_messages;
create policy "Conversation participants can read private messages"
on public.private_messages for select to authenticated
using (
  exists (
    select 1 from public.message_conversations c
    where c.id = conversation_id
      and (
        c.customer_id = auth.uid()
        or exists (select 1 from public.merchants m where m.id = c.merchant_id and m.auth_user_id = auth.uid())
      )
  )
);

drop policy if exists "Conversation participants can send private messages" on public.private_messages;
create policy "Conversation participants can send private messages"
on public.private_messages for insert to authenticated
with check (
  sender_id = auth.uid()
  and exists (
    select 1 from public.message_conversations c
    where c.id = conversation_id
      and (
        c.customer_id = auth.uid()
        or exists (select 1 from public.merchants m where m.id = c.merchant_id and m.auth_user_id = auth.uid())
      )
  )
);

grant select on public.message_conversations, public.private_messages to authenticated;
grant insert on public.message_conversations, public.private_messages to authenticated;
grant usage, select on sequence public.merchant_public_id_seq to authenticated, service_role;
