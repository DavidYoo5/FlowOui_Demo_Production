# FlowOui

Client portal for visa applications: intake, document checklist, updates & memos for clients;
client list, visa type assignment and email invitations for staff.
Next.js (App Router), plain CSS with BEM naming, Supabase for accounts and data.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
npm run format       # Prettier
node --test src/lib/*.test.mjs   # logic tests
```

## Set up Supabase (once)

1. **Keys.** Copy `.env.local.example` to `.env.local`. In the Supabase dashboard, open
   Project Settings → API Keys and fill in the project URL, the publishable key and the
   secret key. Restart `npm run dev` after changing it. Never commit `.env.local`.
2. **Database.** Either run `npm run db:apply` (needs `SUPABASE_DB_URL` in `.env.local`: dashboard →
   Connect → Session pooler URI, with your database password), or paste all of
   [`supabase/schema.sql`](supabase/schema.sql) into SQL Editor → New query → Run.
   Run it again whenever `schema.sql` changes; it's safe to repeat.
3. **URLs.** Authentication → URL Configuration: set Site URL to `http://localhost:3000`
   and add `http://localhost:3000/**` to Redirect URLs (add your real domain too when you deploy).
4. **Invite email (recommended).** Authentication → Emails → Templates → Invite user. Change the
   link to:
    ```html
    <a
        href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/auth/accept-invite"
        >Accept the invite</a
    >
    ```
    The default template also works, but this one is more reliable.
    You can do the same for Confirm signup (`type=email&next=/client`) and Reset password
    (`type=recovery&next=/auth/reset-password`).
5. **First staff account.** Sign up at `/auth/sign-up`, then in the SQL Editor run
   `update public.profiles set role = 'staff' where email = 'you@example.com';`
   and sign in again.
6. **Email sending.** Supabase's built-in email only sends to your own team's addresses and only
   a few per hour. To invite real clients, add your own SMTP provider under
   Authentication → Emails → SMTP Settings (e.g. Resend, Postmark, SendGrid).

## Accounts

- **Clients** sign up at `/auth/sign-up`, or staff invite them from Invitations. The invite email
  links to `/auth/accept-invite`, where the client chooses a password.
- **Staff** are made in the database (step 5 above). Nobody can make themselves staff from the app.
- Forgot password: `/auth/forgot-password` emails a link to `/auth/reset-password`.

## Data

Everything is defined in [`supabase/schema.sql`](supabase/schema.sql):

| Table / bucket           | What's in it                                                                    |
| ------------------------ | ------------------------------------------------------------------------------- |
| `profiles`               | Name, contact details, picture, role, and the visa type / due date staff assign |
| `invitations`            | Invites staff sent                                                              |
| `applications`           | One per client: intake status, progress, saved / submitted times                |
| `intake_answers`         | One row per intake step the client answered                                     |
| `documents`              | Every upload, with its review status and staff note                             |
| `memos`, `memo_messages` | Conversations between the client and the case team                              |
| `updates`                | Case activity in the client's Updates & Memo feed                               |
| `review_requests`        | Changes staff asked for in a client's intake, attached to the answer            |
| `avatars` bucket         | Profile pictures (public)                                                       |
| `documents` bucket       | Uploaded PDFs (private: the client and staff only)                              |

The database creates a new client's application, welcome memo and first update itself.
Row level security lets clients see and change only their own rows; staff can read everything
and review documents. Visa types and invitations go through server actions
(`src/app/staff/actions.js`) that check the caller is staff before using the secret key.
Staff check what clients send on **Review queue** (`/staff/review`): each submitted intake and
uploaded document is a row. Staff review the intake section by section, request changes on an
answer or a document, or approve. The client sees each request beside the answer and in Updates & Memo.
Once the intake is reviewed and every required document approved, the client's status is **RCIC
review**: a staff member whose role is RCIC clicks **Approve for packaging** on the client page, and
the status becomes **Ready for packaging**. A new upload or review after that sends it back for the
RCIC to approve again. The statuses are worked out in `src/lib/client-stage.js`.
**Download case package** (client page, Review intake) gives one zip:

- **Client Intake Form (CIF).pdf**: every intake answer as a filled-in form, with numbered parts, Yes/No
  checkboxes and a declaration with signature lines (`src/lib/cif-pdf.js`). **Download CIF** on Review
  intake gives just this file.
- **Case summary.pdf**: the client, the application, every checklist document with its status, and
  open change requests.
- **Approved documents/**: each approved upload, numbered in checklist order.

Built with PDFKit (`src/lib/pdf-writer.js`, `src/lib/case-package.js`). Fonts are in `assets/fonts`
(Latin + Korean, which also covers kana and common Chinese characters).

The client screens load and save through `src/data/client-data.js` and the `*-data.js` files next to it.

## Where things are

How `ui/`, `patterns/` and `layouts/` differ: [`src/components/README.md`](src/components/README.md).

| Folder                     | What's in it                                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `src/app/`                 | Pages (routes). `proxy.js` sends signed-out visitors to sign-in.                                                  |
| `src/components/ui/`       | Basic controls: Button, SubmitButton, TextLink, StatusPill, Input, Select, Textarea, Checkbox, Label, ProgressBar |
| `src/components/layouts/`  | App shell, sidebar, page header, auth layout, back link                                                           |
| `src/components/patterns/` | Larger pieces: step form, checklist, updates feed, memo, cards, FormMessage (banners), FactList...                |
| `src/data/`                | Intake questions, checklist items, and the saved client data                                                      |
| `src/lib/`                 | Logic with no UI (progress, statuses, feed filters), with tests                                                   |
| `src/styles/`              | `tokens.css` (colours, sizes) and `base.css` (reset)                                                              |

## CSS

No Tailwind. Each component imports its own stylesheet from the same folder
(`Button.jsx` → `Button.css`), named with BEM:

```
.block              .button, .side-nav, .step-form
.block__element     .side-nav__link, .step-form__card
.block--modifier    .button--secondary, .side-nav__link--active
```

Use the variables in `src/styles/tokens.css` (`var(--color-primary)`, `var(--space-4)`)
instead of raw values. A page that needs to adjust a shared component adds its own class
next to the component's, e.g. `<CustomCard className="client-overview__info-card">`.

Reuse the shared pieces instead of styling one-offs: `TextLink` for every text link,
`StatusPill` for every status label (document statuses carry their tone in `lib/checklist.js`),
`FormMessage` for every error / success banner, and `CustomCard`'s `action` prop for a link
next to a card title.
