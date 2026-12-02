-- FlowOui database: every table, function, security rule and storage bucket the app needs.
-- Run the whole file in Supabase → SQL Editor (or `npm run db:apply`, see README).
-- Safe to run again: it only creates what's missing and replaces functions and policies.
--
--   profiles        one row per account: name, contact details, role, picture, visa type, due date
--   invitations     invites staff sent, with the visa type to give the client when they join
--   applications    one per client: intake status, progress, when it was saved and submitted
--   intake_answers  one row per intake step a client has answered
--   documents       every uploaded document (newest per checklist item is its current state)
--   document_scans  the AI check of each uploaded document (staff only), and staff's decision on it
--   memos           conversations between a client and the case team
--   memo_messages   the messages in each memo
--   updates         case activity shown in the client's Updates & Memo feed
--   storage         "avatars" (public pictures) and "documents" (private PDFs)
--
-- Staff accounts can't be created from the app. Make someone staff after they sign up:
--   update public.profiles set role = 'staff' where email = 'you@example.com';

-- ===========================================================================
-- Tables
-- ===========================================================================

create sequence if not exists public.application_ref_seq;

create table if not exists public.profiles (
    id uuid primary key references auth.users (id) on delete cascade,
    email text not null,
    full_name text not null default '',
    role text not null default 'client' check (role in ('client', 'staff')),
    phone text not null default '',
    country text not null default '',
    city text not null default '',
    avatar_url text not null default '',
    -- Set by staff:
    visa_type text,
    due_date date,
    application_ref text unique,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists avatar_url text not null default '';
-- Staff: their role, "Admin" or "RCIC" (chosen on My Profile; shown in the sidebar and review pages).
-- Empty until they choose one. Older free-text titles are cleared so the check below can apply.
alter table public.profiles add column if not exists job_title text not null default '';
update public.profiles set job_title = '' where job_title not in ('', 'Admin', 'RCIC');
-- Staff: when they last looked at the Updates tab on Updates & Memo. Client activity after this
-- is "new" (red dot). Set by the server (markActivitySeen in app/staff/actions.js).
alter table public.profiles add column if not exists activity_seen_at timestamptz;
alter table public.profiles drop constraint if exists profiles_job_title_check;
alter table public.profiles add constraint profiles_job_title_check
    check (job_title in ('', 'Admin', 'RCIC'));
-- Clients: email them when something new appears in Updates & Memo (they can turn it off).
alter table public.profiles
    add column if not exists email_notifications boolean not null default true;
-- Clients: the staff member who looks after them (their review queue items are "assigned to" them).
alter table public.profiles
    add column if not exists assigned_to uuid references public.profiles (id) on delete set null;

create table if not exists public.invitations (
    id uuid primary key default gen_random_uuid(),
    email text not null,
    full_name text not null default '',
    visa_type text,
    due_date date,
    status text not null default 'pending'
        check (status in ('pending', 'accepted', 'revoked')),
    invited_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    last_sent_at timestamptz not null default now(),
    accepted_at timestamptz
);
create unique index if not exists invitations_one_pending_per_email
    on public.invitations (lower(email))
    where status = 'pending';

create table if not exists public.applications (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null unique references public.profiles (id) on delete cascade,
    -- draft → submitted (in the staff review queue) → reviewed, or changes_required → (client
    -- edits and submits again) submitted …
    status text not null default 'draft'
        check (status in ('draft', 'submitted', 'changes_required', 'reviewed')),
    progress integer not null default 0 check (progress between 0 and 100),
    intake_saved_at timestamptz,
    submitted_at timestamptz,
    intake_submissions integer not null default 0, -- how many times the intake was sent
    intake_reviewed_sections text[] not null default '{}', -- intake categories staff checked
    intake_reviewed_at timestamptz,
    intake_reviewed_by uuid references public.profiles (id) on delete set null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
alter table public.applications add column if not exists intake_submissions integer not null default 0;
alter table public.applications add column if not exists intake_reviewed_sections text[] not null default '{}';
alter table public.applications add column if not exists intake_reviewed_at timestamptz;
alter table public.applications
    add column if not exists intake_reviewed_by uuid references public.profiles (id) on delete set null;
alter table public.applications drop constraint if exists applications_status_check;
alter table public.applications add constraint applications_status_check
    check (status in ('draft', 'submitted', 'changes_required', 'reviewed'));
-- An RCIC approved the file for packaging (lib/client-stage.js: "Ready for packaging" while nothing
-- changed after this time). Set by the approveForPackaging server action.
alter table public.applications add column if not exists rcic_approved_at timestamptz;
alter table public.applications
    add column if not exists rcic_approved_by uuid references public.profiles (id) on delete set null;
-- Intakes sent before intake_submissions existed count as one submission.
update public.applications set intake_submissions = 1
where submitted_at is not null and intake_submissions = 0;

-- What staff asked a client to change in their intake, attached to one answer (step + field) or
-- to a whole section. Open until the client sends their intake again.
create table if not exists public.review_requests (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles (id) on delete cascade,
    step_id text, -- intake step (data/intake-steps.js); null for a whole section
    field_name text, -- field in that step; null for the whole step or section
    category text, -- intake section, e.g. "personal"
    label text not null default '', -- what it's about, e.g. "Personal / Middle name"
    message text not null,
    created_by uuid references public.profiles (id) on delete set null,
    created_by_name text not null default '',
    created_at timestamptz not null default now(),
    resolved_at timestamptz
);
create index if not exists review_requests_client on public.review_requests (client_id, created_at);

create table if not exists public.intake_answers (
    client_id uuid not null references public.profiles (id) on delete cascade,
    step_id text not null,
    answer jsonb not null default '{}'::jsonb,
    updated_at timestamptz not null default now(),
    primary key (client_id, step_id)
);

create table if not exists public.documents (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles (id) on delete cascade,
    slug text not null, -- the checklist item, e.g. "passport" (data/checklist-items.js)
    file_name text not null,
    file_size bigint not null default 0,
    storage_path text, -- documents bucket path; null for uploads made before files were stored
    status text not null default 'submitted'
        check (status in ('submitted', 'under_review', 'approved', 'changes_required')),
    review_notes text,
    reviewed_by uuid references public.profiles (id) on delete set null,
    reviewed_at timestamptz,
    created_at timestamptz not null default now()
);
create index if not exists documents_client_created
    on public.documents (client_id, created_at);

-- The AI check of one uploaded document (lib/document-scan.js), for staff only. Clients never see
-- it: a finding only reaches the client if staff confirm it and send a change request themselves.
--   result    { summary, issues: [...], comparison: [...], draftMessage } (see lib/document-scan.js)
--   decision  null until staff act on the findings: 'confirmed' | 'dismissed'
create table if not exists public.document_scans (
    document_id uuid primary key references public.documents (id) on delete cascade,
    client_id uuid not null references public.profiles (id) on delete cascade,
    status text not null check (status in ('done', 'failed')),
    result jsonb not null default '{}'::jsonb,
    error text,
    model text not null default '',
    decision text check (decision in ('confirmed', 'dismissed')),
    decided_by uuid references public.profiles (id) on delete set null,
    decided_at timestamptz,
    created_at timestamptz not null default now()
);

create table if not exists public.memos (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles (id) on delete cascade,
    subject text not null,
    related jsonb not null default '{}'::jsonb, -- { value, label, href } (lib/updates.js)
    client_unread boolean not null default false, -- a staff message the client hasn't opened
    staff_unread boolean not null default false, -- a client message staff haven't opened
    created_at timestamptz not null default now()
);
create index if not exists memos_client on public.memos (client_id);

-- Databases made before staff_unread existed: add it, and mark memos whose newest message is from
-- the client as unread for staff. Runs only once (when the column is added), so running this file
-- again never undoes a "mark as read".
do $$
begin
    if not exists (
        select 1 from information_schema.columns
        where table_schema = 'public' and table_name = 'memos' and column_name = 'staff_unread'
    ) then
        alter table public.memos add column staff_unread boolean not null default false;
        update public.memos m
        set staff_unread = true
        where (
            select sender from public.memo_messages x
            where x.memo_id = m.id
            order by created_at desc
            limit 1
        ) = 'client';
    end if;
end;
$$;

create table if not exists public.memo_messages (
    id uuid primary key default gen_random_uuid(),
    memo_id uuid not null references public.memos (id) on delete cascade,
    sender text not null check (sender in ('client', 'staff')),
    author_id uuid references public.profiles (id) on delete set null,
    author_name text not null default '',
    body text not null,
    created_at timestamptz not null default now()
);
create index if not exists memo_messages_memo
    on public.memo_messages (memo_id, created_at);

create table if not exists public.updates (
    id uuid primary key default gen_random_uuid(),
    client_id uuid not null references public.profiles (id) on delete cascade,
    title text not null,
    detail text not null default '',
    href text,
    unread boolean not null default true,
    created_at timestamptz not null default now()
);
create index if not exists updates_client on public.updates (client_id, created_at);

-- ===========================================================================
-- Functions and triggers
-- ===========================================================================

-- Is the signed-in user staff? security definer so policies can call it without recursion.
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
    select exists (
        select 1 from public.profiles
        where id = (select auth.uid()) and role = 'staff'
    );
$$;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at
    before update on public.profiles
    for each row execute function public.touch_updated_at();

drop trigger if exists applications_touch_updated_at on public.applications;
create trigger applications_touch_updated_at
    before update on public.applications
    for each row execute function public.touch_updated_at();

-- A new auth user (sign-up or invite) gets a client profile and an application number.
-- The role is always 'client': sign-up metadata comes from the browser, so it's never trusted
-- for role or visa type. The visa type comes from a pending invitation for the same email.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
    invite public.invitations;
begin
    select * into invite
    from public.invitations
    where lower(email) = lower(new.email) and status = 'pending'
    order by created_at desc
    limit 1;

    -- An invited client is assigned to the staff member who invited them.
    insert into public.profiles
        (id, email, full_name, visa_type, due_date, application_ref, assigned_to)
    values (
        new.id,
        new.email,
        coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), invite.full_name, ''),
        invite.visa_type,
        invite.due_date,
        'FO-' || to_char(now(), 'YYYY') || '-'
            || lpad(nextval('public.application_ref_seq')::text, 3, '0'),
        invite.invited_by
    );
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Keep profiles.email in step if a user changes their email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    update public.profiles set email = new.email where id = new.id;
    return new;
end;
$$;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
    after update of email on auth.users
    for each row
    when (old.email is distinct from new.email)
    execute function public.handle_user_email_change();

-- What every client starts with: an empty application, a welcome memo and an update.
create or replace function public.create_client_records(client uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
    first_name text;
    memo_id uuid;
begin
    insert into public.applications (client_id) values (client)
    on conflict (client_id) do nothing;
    if not found then
        return; -- already set up
    end if;

    select split_part(full_name, ' ', 1) into first_name
    from public.profiles where id = client;

    insert into public.memos (client_id, subject, related, client_unread)
    values (
        client,
        'Welcome to FlowOui',
        '{"value": "general", "label": "General question"}'::jsonb,
        true
    )
    returning id into memo_id;

    insert into public.memo_messages (memo_id, sender, author_name, body)
    values (
        memo_id,
        'staff',
        'Case team',
        'Welcome' || coalesce(', ' || nullif(first_name, ''), '')
            || '! Start with your intake so we can review your information. Reply here any time you have a question.'
    );

    insert into public.updates (client_id, title, detail, href)
    values (
        client,
        'Your account is ready',
        'You can now fill in your intake and upload your documents.',
        '/client/intake'
    );
end;
$$;

create or replace function public.handle_new_client()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    perform public.create_client_records(new.id);
    return new;
end;
$$;

drop trigger if exists on_client_profile_created on public.profiles;
create trigger on_client_profile_created
    after insert on public.profiles
    for each row
    when (new.role = 'client')
    execute function public.handle_new_client();

-- A new message marks the memo unread for the other side: a staff message for the client
-- (and read for staff, who just wrote), a client message for staff.
create or replace function public.handle_memo_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.sender = 'staff' then
        update public.memos
        set client_unread = true, staff_unread = false
        where id = new.memo_id;
    else
        update public.memos set staff_unread = true where id = new.memo_id;
    end if;
    return new;
end;
$$;

-- (replaces the earlier staff-only trigger)
drop trigger if exists on_staff_message on public.memo_messages;
drop function if exists public.handle_staff_message();
drop trigger if exists on_memo_message on public.memo_messages;
create trigger on_memo_message
    after insert on public.memo_messages
    for each row
    execute function public.handle_memo_message();

-- The client sends their intake to the case team, which puts it in the staff review queue.
-- Sending it again after changes were requested starts a fresh review and closes the requests.
-- Clients can't set the status themselves.
create or replace function public.submit_intake()
returns public.applications
language plpgsql
security definer
set search_path = ''
as $$
declare
    result public.applications;
begin
    update public.applications
    set submitted_at = now(),
        intake_submissions = case
            when status in ('draft', 'changes_required') then intake_submissions + 1
            else intake_submissions
        end,
        intake_reviewed_sections = case
            when status in ('draft', 'changes_required') then '{}'
            else intake_reviewed_sections
        end,
        status = case
            when status in ('draft', 'changes_required') then 'submitted'
            else status
        end
    where client_id = (select auth.uid())
    returning * into result;
    if result.id is null then
        raise exception 'No application found for this account';
    end if;

    update public.review_requests
    set resolved_at = now()
    where client_id = (select auth.uid()) and resolved_at is null;
    return result;
end;
$$;

revoke execute on function public.submit_intake() from public, anon;
grant execute on function public.submit_intake() to authenticated;

-- ===========================================================================
-- Row level security
-- Clients see and change only their own rows. Staff can read everything; the few staff changes
-- (visa type, invitations) go through the app's server with the secret key.
-- ===========================================================================

alter table public.profiles enable row level security;
alter table public.invitations enable row level security;
alter table public.applications enable row level security;
alter table public.intake_answers enable row level security;
alter table public.documents enable row level security;
alter table public.document_scans enable row level security;
alter table public.memos enable row level security;
alter table public.memo_messages enable row level security;
alter table public.updates enable row level security;

-- ---- profiles ----
drop policy if exists "profiles: read own or staff" on public.profiles;
create policy "profiles: read own or staff" on public.profiles
    for select to authenticated
    using (id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
    for update to authenticated
    using (id = (select auth.uid()))
    with check (id = (select auth.uid()));

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Only contact details and picture; role, visa type and due date stay with staff. The staff role
-- (job_title: Admin or RCIC) isn't here either: only an RCIC can approve files for packaging, so
-- an administrator sets it in Supabase instead of staff choosing their own.
grant update (full_name, phone, country, city, avatar_url, email_notifications)
    on public.profiles to authenticated;

-- ---- invitations: staff read; all writes go through the server ----
drop policy if exists "invitations: staff read" on public.invitations;
create policy "invitations: staff read" on public.invitations
    for select to authenticated
    using ((select public.is_staff()));

revoke all on public.invitations from anon, authenticated;
grant select on public.invitations to authenticated;

-- ---- applications ----
drop policy if exists "applications: read own or staff" on public.applications;
create policy "applications: read own or staff" on public.applications
    for select to authenticated
    using (client_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "applications: update own progress" on public.applications;
create policy "applications: update own progress" on public.applications
    for update to authenticated
    using (client_id = (select auth.uid()))
    with check (client_id = (select auth.uid()));

revoke all on public.applications from anon, authenticated;
grant select on public.applications to authenticated;
grant update (progress, intake_saved_at) on public.applications to authenticated;

-- ---- intake_answers ----
drop policy if exists "intake_answers: read own or staff" on public.intake_answers;
create policy "intake_answers: read own or staff" on public.intake_answers
    for select to authenticated
    using (client_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "intake_answers: insert own" on public.intake_answers;
create policy "intake_answers: insert own" on public.intake_answers
    for insert to authenticated
    with check (client_id = (select auth.uid()));

drop policy if exists "intake_answers: update own" on public.intake_answers;
create policy "intake_answers: update own" on public.intake_answers
    for update to authenticated
    using (client_id = (select auth.uid()))
    with check (client_id = (select auth.uid()));

revoke all on public.intake_answers from anon, authenticated;
grant select, insert, update on public.intake_answers to authenticated;

-- ---- documents: clients add uploads; staff review them ----
drop policy if exists "documents: read own or staff" on public.documents;
create policy "documents: read own or staff" on public.documents
    for select to authenticated
    using (client_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "documents: client uploads" on public.documents;
-- The file must be the one the app stores for this upload, in the client's own folder
-- (<client id>/<item>/<upload id>.pdf), so an upload can't point at someone else's file.
-- At most 200 uploads per client, so an account can't fill the storage.
create policy "documents: client uploads" on public.documents
    for insert to authenticated
    with check (
        client_id = (select auth.uid())
        and storage_path = (select auth.uid())::text || '/' || slug || '/' || id::text || '.pdf'
        and (select count(*) from public.documents d where d.client_id = (select auth.uid())) < 200
    );

drop policy if exists "documents: staff review" on public.documents;
create policy "documents: staff review" on public.documents
    for update to authenticated
    using ((select public.is_staff()))
    with check ((select public.is_staff()));

revoke all on public.documents from anon, authenticated;
grant select on public.documents to authenticated;
-- A new upload is always 'submitted' with no review: clients can't set those columns.
grant insert (id, client_id, slug, file_name, file_size, storage_path) on public.documents to authenticated;
grant update (status, review_notes, reviewed_by, reviewed_at) on public.documents to authenticated;

-- ---- document_scans: staff read; the server writes them with the secret key ----
drop policy if exists "document_scans: staff read" on public.document_scans;
create policy "document_scans: staff read" on public.document_scans
    for select to authenticated
    using ((select public.is_staff()));

revoke all on public.document_scans from anon, authenticated;
grant select on public.document_scans to authenticated;

-- ---- memos and messages ----
drop policy if exists "memos: read own or staff" on public.memos;
create policy "memos: read own or staff" on public.memos
    for select to authenticated
    using (client_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "memos: client or staff starts" on public.memos;
create policy "memos: client or staff starts" on public.memos
    for insert to authenticated
    with check (client_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "memos: client marks read" on public.memos;
create policy "memos: client marks read" on public.memos
    for update to authenticated
    using (client_id = (select auth.uid()))
    with check (client_id = (select auth.uid()));

drop policy if exists "memos: staff marks read" on public.memos;
create policy "memos: staff marks read" on public.memos
    for update to authenticated
    using ((select public.is_staff()))
    with check ((select public.is_staff()));

revoke all on public.memos from anon, authenticated;
grant select on public.memos to authenticated;
grant insert (id, client_id, subject, related) on public.memos to authenticated;
-- Only the read flags: clients set client_unread, staff set staff_unread (both via the rules above).
grant update (client_unread, staff_unread) on public.memos to authenticated;

drop policy if exists "memo_messages: read with memo" on public.memo_messages;
create policy "memo_messages: read with memo" on public.memo_messages
    for select to authenticated
    using (
        exists (
            select 1 from public.memos m
            where m.id = memo_id
              and (m.client_id = (select auth.uid()) or (select public.is_staff()))
        )
    );

-- Clients write as "client" in their own memos; staff write as "staff" in any memo.
drop policy if exists "memo_messages: send" on public.memo_messages;
create policy "memo_messages: send" on public.memo_messages
    for insert to authenticated
    with check (
        author_id = (select auth.uid())
        and (
            (
                sender = 'client'
                and exists (
                    select 1 from public.memos m
                    where m.id = memo_id and m.client_id = (select auth.uid())
                )
            )
            or (sender = 'staff' and (select public.is_staff()))
        )
    );

revoke all on public.memo_messages from anon, authenticated;
grant select on public.memo_messages to authenticated;
grant insert (memo_id, sender, author_id, author_name, body) on public.memo_messages to authenticated;

-- ---- updates: staff post; clients read and mark read ----
drop policy if exists "updates: read own or staff" on public.updates;
create policy "updates: read own or staff" on public.updates
    for select to authenticated
    using (client_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "updates: staff post" on public.updates;
create policy "updates: staff post" on public.updates
    for insert to authenticated
    with check ((select public.is_staff()));

drop policy if exists "updates: client marks read" on public.updates;
create policy "updates: client marks read" on public.updates
    for update to authenticated
    using (client_id = (select auth.uid()))
    with check (client_id = (select auth.uid()));

revoke all on public.updates from anon, authenticated;
grant select on public.updates to authenticated;
grant insert (client_id, title, detail, href) on public.updates to authenticated;
grant update (unread) on public.updates to authenticated;

-- ===========================================================================
-- Storage
-- ===========================================================================

-- Profile pictures: public to view; each user manages files in avatars/<their id>/ only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: read own folder" on storage.objects;
create policy "avatars: read own folder" on storage.objects
    for select to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: upload to own folder" on storage.objects;
create policy "avatars: upload to own folder" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: replace in own folder" on storage.objects;
create policy "avatars: replace in own folder" on storage.objects
    for update to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: delete from own folder" on storage.objects;
create policy "avatars: delete from own folder" on storage.objects
    for delete to authenticated
    using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Client documents: private PDFs up to 4 MB in documents/<client id>/<item>/<file>.
-- Clients add and read their own; staff read everyone's. Nobody replaces or deletes: a re-upload
-- is a new file, so the history stays.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('documents', 'documents', false, 4194304, array['application/pdf'])
on conflict (id) do update
    set public = excluded.public,
        file_size_limit = excluded.file_size_limit,
        allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "documents: upload to own folder" on storage.objects;
-- At most 200 files per client, matching the 200-upload limit on public.documents.
create policy "documents: upload to own folder" on storage.objects
    for insert to authenticated
    with check (
        bucket_id = 'documents'
        and (storage.foldername(name))[1] = (select auth.uid())::text
        and (
            select count(*) from storage.objects o
            where o.bucket_id = 'documents'
              and (storage.foldername(o.name))[1] = (select auth.uid())::text
        ) < 200
    );

drop policy if exists "documents: read own or staff" on storage.objects;
create policy "documents: read own or staff" on storage.objects
    for select to authenticated
    using (
        bucket_id = 'documents'
        and (
            (storage.foldername(name))[1] = (select auth.uid())::text
            or (select public.is_staff())
        )
    );

-- ===========================================================================
-- Move data from the old one-JSON-document-per-client table, if it's still there
-- ===========================================================================

do $$
declare
    row record;
    app jsonb;
    entry record;
    item jsonb;
    message jsonb;
begin
    if to_regclass('public.client_data') is null then
        return;
    end if;

    for row in execute 'select user_id, data from public.client_data' loop
        app := coalesce(row.data -> 'application', '{}'::jsonb);
        insert into public.applications (client_id, status, progress, intake_saved_at, submitted_at)
        values (
            row.user_id,
            coalesce(nullif(app ->> 'status', ''), 'draft'),
            coalesce((app ->> 'progress')::integer, 0),
            nullif(row.data ->> 'intakeSavedAt', '')::timestamptz,
            nullif(app ->> 'submitted_at', '')::timestamptz
        )
        on conflict (client_id) do update
            set status = excluded.status,
                progress = excluded.progress,
                intake_saved_at = excluded.intake_saved_at,
                submitted_at = excluded.submitted_at;

        for entry in
            select key, value from jsonb_each(coalesce(row.data -> 'answers', '{}'::jsonb))
        loop
            insert into public.intake_answers (client_id, step_id, answer)
            values (row.user_id, entry.key, entry.value)
            on conflict (client_id, step_id) do update set answer = excluded.answer;
        end loop;

        for item in
            select value from jsonb_array_elements(coalesce(row.data -> 'documents', '[]'::jsonb))
        loop
            insert into public.documents
                (id, client_id, slug, file_name, file_size, status, review_notes, created_at)
            values (
                (item ->> 'id')::uuid,
                row.user_id,
                item ->> 'slug',
                coalesce(item ->> 'file_name', 'document.pdf'),
                coalesce((item ->> 'file_size')::bigint, 0),
                coalesce(item ->> 'status', 'submitted'),
                item ->> 'review_notes',
                coalesce((item ->> 'created_at')::timestamptz, now())
            )
            on conflict (id) do nothing;
        end loop;

        for item in
            select value from jsonb_array_elements(coalesce(row.data -> 'memos', '[]'::jsonb))
        loop
            insert into public.memos (id, client_id, subject, related, created_at)
            values (
                (item ->> 'id')::uuid,
                row.user_id,
                coalesce(item ->> 'subject', 'Memo'),
                coalesce(item -> 'related', '{}'::jsonb),
                coalesce((item -> 'messages' -> 0 ->> 'at')::timestamptz, now())
            )
            on conflict (id) do nothing;

            for message in
                select value from jsonb_array_elements(coalesce(item -> 'messages', '[]'::jsonb))
            loop
                insert into public.memo_messages (memo_id, sender, author_id, author_name, body, created_at)
                values (
                    (item ->> 'id')::uuid,
                    message ->> 'from',
                    case when message ->> 'from' = 'client' then row.user_id end,
                    coalesce(message ->> 'authorName', ''),
                    coalesce(message ->> 'body', ''),
                    coalesce((message ->> 'at')::timestamptz, now())
                );
            end loop;

            -- after the messages, so the staff-message trigger doesn't override the saved state
            update public.memos
            set client_unread = coalesce((item ->> 'unread')::boolean, false)
            where id = (item ->> 'id')::uuid;
        end loop;

        for item in
            select value from jsonb_array_elements(coalesce(row.data -> 'updates', '[]'::jsonb))
        loop
            insert into public.updates (id, client_id, title, detail, href, unread, created_at)
            values (
                (item ->> 'id')::uuid,
                row.user_id,
                coalesce(item ->> 'title', 'Update'),
                coalesce(item ->> 'detail', ''),
                item ->> 'href',
                coalesce((item ->> 'unread')::boolean, false),
                coalesce((item ->> 'at')::timestamptz, now())
            )
            on conflict (id) do nothing;
        end loop;
    end loop;

    execute 'drop table public.client_data';
end;
$$;

-- Clients that signed up before applications existed, with nothing to move: set them up now.
select public.create_client_records(id) from public.profiles where role = 'client';

-- ===========================================================================
-- Added later (kept at the end so the file can be run again on an existing database)
-- ===========================================================================

-- Staff can delete a memo (used to undo a memo whose first message failed to send).
drop policy if exists "memos: staff delete" on public.memos;
create policy "memos: staff delete" on public.memos
    for delete to authenticated
    using ((select public.is_staff()));
grant delete on public.memos to authenticated;

-- review_requests: clients read their own (shown beside the answer); staff read all.
-- Staff write them through the app's server (it checks they're staff, then uses the secret key).
alter table public.review_requests enable row level security;
drop policy if exists "review_requests: read own or staff" on public.review_requests;
create policy "review_requests: read own or staff" on public.review_requests
    for select to authenticated
    using (client_id = (select auth.uid()) or (select public.is_staff()));
revoke all on public.review_requests from anon, authenticated;
grant select on public.review_requests to authenticated;

-- Staff names and pictures for clients (who wrote each memo message): only these public columns,
-- never email, phone or anything else. A function rather than a view, so it doesn't act as a
-- security-definer view (Supabase's security advisor flags those): it returns exactly these four
-- columns, and only to signed-in users.
drop view if exists public.staff_directory;
create or replace function public.staff_directory()
returns table (id uuid, full_name text, avatar_url text, job_title text)
language sql
stable
security definer
set search_path = ''
as $$
    select p.id, p.full_name, p.avatar_url, p.job_title
    from public.profiles p
    where p.role = 'staff' and (select auth.uid()) is not null;
$$;
revoke execute on function public.staff_directory() from public, anon;
grant execute on function public.staff_directory() to authenticated;

-- ---- Security hardening ----

-- A memo message's name is always the sender's real profile name, so nobody can post as
-- "Case team" or as a staff member's name. Messages without an author (the welcome message
-- the database writes itself) keep the name they were given.
create or replace function public.set_memo_author_name()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    if new.author_id is not null then
        new.author_name := coalesce(
            (select nullif(p.full_name, '') from public.profiles p where p.id = new.author_id),
            new.author_name
        );
    end if;
    return new;
end;
$$;
drop trigger if exists memo_message_author_name on public.memo_messages;
create trigger memo_message_author_name
    before insert on public.memo_messages
    for each row
    execute function public.set_memo_author_name();

-- Size limits on what clients can write straight to the database (the app's forms already stay
-- well inside them). "not valid": only checked for new and changed rows, existing data is left as is.
alter table public.memo_messages drop constraint if exists memo_messages_body_length;
alter table public.memo_messages add constraint memo_messages_body_length
    check (char_length(body) between 1 and 5000) not valid;
alter table public.memos drop constraint if exists memos_subject_length;
alter table public.memos add constraint memos_subject_length
    check (char_length(subject) between 1 and 200) not valid;
alter table public.intake_answers drop constraint if exists intake_answers_size;
alter table public.intake_answers add constraint intake_answers_size
    check (pg_column_size(answer) <= 102400) not valid;
alter table public.documents drop constraint if exists documents_file_name_length;
alter table public.documents add constraint documents_file_name_length
    check (char_length(file_name) between 1 and 255) not valid;

-- ---- Live updates (Supabase Realtime) ----
-- Changes to these tables are sent to signed-in browsers that are watching them, so new requests,
-- reviews, memos and uploads appear without a refresh (data/client-data.js, StaffLiveRefresh.jsx).
-- Each person only receives rows their row-level security lets them read.
do $$
declare
    t text;
begin
    foreach t in array array[
        'profiles', 'applications', 'intake_answers', 'documents',
        'memos', 'memo_messages', 'review_requests', 'updates'
    ] loop
        if not exists (
            select 1 from pg_publication_tables
            where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
        ) then
            execute format('alter publication supabase_realtime add table public.%I', t);
        end if;
    end loop;
end;
$$;
