# Marketing Portal

The **Marketing Portal** (`/admin/marketing-request`) is the form execs use to ask the marketing team for an event or sponsorship post. Each request is saved in the database, added as a task on the marketing team's board, and copied to the marketing Google Sheet.

## Purpose

- Submit marketing requests
- Give the marketing team a task for each request, due on the date the post is needed
- Keep the marketing Google Sheet up to date

## System Architecture

```
Browser form ──POST /api/admin/marketing-requests──▶ Java API (marketing/)
                                                      ├─ save to marketing_requests ┐ one transaction
                                                      ├─ add a task to tasks        ┘
                                                      └─ forward to the Google Sheet (Apps Script), best effort
             ◀──────── 201 { id, task_id, sheet_updated } ─┘
```

| Part          | Where                                                                             |
| ------------- | --------------------------------------------------------------------------------- |
| Form          | `apps/web/src/pages/admin/MarketingPortal.tsx`                                    |
| Form logic    | `apps/web/src/lib/marketingPortalController.ts` (calls `api()` from `lib/api.ts`) |
| API           | `apps/api/src/main/java/com/devsuoa/api/marketing/MarketingController.java`       |
| Sheet address | `MARKETING_APPS_SCRIPT_URL` on the API only (`devs.marketing.apps-script-url`)    |

## Post Types

The portal supports two distinct post types, each with different field requirements:

### Event Posts

Event posts are used for marketing requests related to club events. They require:

- Event name
- Event date
- Event time: a start and an end time, picked from menus in 15-minute steps. It's saved as text, e.g. `6:00pm - 8:00pm`
- Event location
- Event description

### Sponsorship Posts

Sponsorship posts are used for marketing requests related to sponsor content. They require:

- Sponsor name
- The date it needs to be posted by (the task's due date)
- Sponsorship event name
- Related hyperlinks
- Sponsorship description

### Common Fields

Both post types share these optional fields:

- Description/purpose of marketing
- Pre-written captions (if provided by sponsors)

The database still has columns the form no longer fills (`event_suggestions`, `sponsorship_email_date`). The API leaves them empty, and sends them to the sheet as empty strings so its columns stay lined up.

## Request Submission Flow

1. **Login.** The page calls `useAdminDashboard()`, which checks `/api/me`. Anyone who isn't an admin is sent to `/admin/login`. The API also requires an admin for every `/api/admin/**` call.
2. **Send.** The form sends only the chosen post type's fields, in snake_case (`post_type`, `event_name`, `event_date`, …), to `POST /api/admin/marketing-requests`.
3. **Checks.** The API rejects:
   - a type other than `event` or `sponsorship`;
   - fields over their limits (names 200, time 100, location 300, links 5000, descriptions and captions 10,000), which give 400 `invalid_input`;
   - dates not shaped like `2026-10-26`, which give 400 `invalid_date`;
   - a missing event date (event) or post-by date (sponsorship), which gives 400 `date_required`.
4. **Save.** In one transaction, the API saves the request (with `created_by` set to the exec) and adds a task. The task goes to the `marketing` team, in `todo`, at the bottom of the column. It's due on the event date, or the date the sponsor post must go out by. Both writes appear in the audit log.
5. **Sheet.** After the save, the API POSTs the request to the Apps Script, with the same camelCase JSON the browser used to send (`postType`, `eventName`, …).
   - A failure, or no URL set (as in local dev), doesn't undo the save. It only returns `sheet_updated: false`, and the form tells the exec.
6. **Result.** On success the form clears. On an error it keeps everything the exec typed and shows the API's message.

## Security Considerations

1. **The sheet's address stays on the server.** It used to be in the website's code, where anyone could read it and write to the sheet. Never put it in `apps/web` or a `VITE_` variable.
2. **Only admins can submit.** The browser can't write to `marketing_requests` or `tasks` directly; only the API's `api_app` login can.
3. **Sensitive information.** Pre-written captions and sponsor links may contain sensitive data, so keep access to the Google Sheet limited.

## Future Enhancements

- [ ] Form field validation feedback (real-time error messages)
- [ ] Draft saving functionality (save incomplete forms)
- [ ] Request history view (view previously submitted requests)
- [ ] Email notifications to submitter when task is created
- [ ] Request status tracking (pending, in-progress, completed)
