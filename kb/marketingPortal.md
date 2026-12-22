# Marketing Portal

`/admin/marketing-request` is where execs ask the marketing team for a post. Each request is saved and added as a task on the marketing team's board.

| Part       | Where                                                                       |
| ---------- | --------------------------------------------------------------------------- |
| Form       | `apps/web/src/pages/admin/MarketingPortal.tsx`                              |
| Form logic | `apps/web/src/lib/marketingPortalController.ts` (`useMarketingPortal`)      |
| API        | `apps/api/src/main/java/com/devsuoa/api/marketing/MarketingController.java` |

## The two kinds of post

**Event post:**

- event name and date;
- start and end time, saved as text like `6:00pm - 8:00pm`;
- location and description.

**Sponsorship post:**

- sponsor name;
- the date it must be posted by;
- event name, links and description.

Both kinds can also have a purpose and pre-written captions (optional).

## What happens on submit

1. The form sends only the chosen kind's fields to `POST /api/admin/marketing-requests`.
2. The API refuses:
   - an unknown kind;
   - fields over their length limits;
   - badly shaped dates;
   - a missing event date or post-by date.
3. In one step, the API saves the request and adds a task for the `marketing` team. The task goes in **To do**, due on the event date or the post-by date. Both show in the audit log.
4. On success the form clears and shows "Request submitted!". On an error it keeps what was typed and shows the API's message.

## Things to know

- Only execs can submit. The browser can't write to the database directly.
- Captions and sponsor links can be private, so don't copy them anywhere public.
- The table still has two old columns the form no longer fills (`event_suggestions`, `sponsorship_email_date`).
