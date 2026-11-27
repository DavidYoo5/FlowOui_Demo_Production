# Components

Components are split into three folders: `ui/`, `patterns/` and `layouts/`. Pages, the routes in
`src/app/`, combine them. The split follows atomic design, loosely:

| Folder               | Atomic design level     | What goes here                                                                                                          |
| -------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `ui/`                | Atoms                   | A single basic control. It knows nothing about visas, clients or the app's data, so another app could use it unchanged. |
| `patterns/`          | Molecules and organisms | Built from `ui/` pieces, and usually knows about FlowOui's content: intake steps, documents, memos, reviews.            |
| `layouts/`           | Templates               | The frame around a page: where the sidebar, header and content go. It has no content of its own; the page fills it.     |
| `src/app/**/page.js` | Pages                   | A real screen. It loads the data, places it in a layout and fills the layout with patterns.                             |

## `ui/`: atoms

Avatar, Button, Checkbox, DateInput, DownloadButton, Input, Label, ProgressBar, Select, StatusPill,
SubmitButton, Textarea, TextLink (plus `form-pending.js`, which SubmitButton uses to know when a form
is saving).

Files sit directly in the folder: `Button.jsx` next to `Button.css`.

## `patterns/`: molecules and organisms

One folder per pattern, holding its `.jsx` and `.css`. This folder holds both sizes, because a
separate `molecules/` folder would mostly be ceremony at this project's size:

- **Small (molecules):** custom-card, fact-list, form-message, filter-button, filter-bar, invite-button,
  user-name, notice-status, section-row, stats-card, progress-card, data-list
- **Large (organisms):** step-form, custom-form, checklist-overview, checklist-item, upload-card,
  updates-feed, staff-feed, memo, review, intake-review, document-review, review-request,
  client-table, data-table, case-form, profile-form, auth-forms, intake-dashboard, intake-nav,
  journey-stepper, application-info, client-data-status

## `layouts/`: templates

app-shell, sidebar-nav, header, page-header, back-link, auth-layout

PageHeader and BackLink are small enough to look like atoms. They live here because they are part of
every page's frame, not content inside the page.

## Where does a new component go?

1. **Could another app use it unchanged?** → `ui/`
2. **Does it arrange other things on the screen without saying what they are?** → `layouts/`
3. **Otherwise** → `patterns/`

Styling rules (BEM, tokens, which shared pieces to reuse) are in the
[main README](../../README.md#css).
