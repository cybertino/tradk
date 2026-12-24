# Emails

Emails belong to the app: its templates, and which event sends which email. A
core and plugins only emit events. `@tradk/email` loads, renders and sends them,
each as a job (see [jobs](jobs.md)), so they're retried and nothing waits for them.

```
orderPlaced → on → enqueue(mailer.jobs.orderConfirmation, { orderId })
worker: load → render → transport.send
```

## Writing one

```ts
// src/emails/orderConfirmation.ts
export const orderConfirmation = defineEmail({
  load: async (_context, { orderId }: { orderId: string }) => ({
    order: await shop.actions.getOrder(orderId),
  }),
  to: ({ order }) => order.email,
  subject: ({ order }) => `Your order #${order.number}`,
  template: () => import('./OrderConfirmation.tsx'),
  samples: { typical: { order: { ... } } },
});
```

- The payload only has ids. `load` gets the rest when the email is sent. If it
  returns `undefined`, or `to` has no address, nothing is sent.
- The template is a React component, the default export of its file. Components
  that work in email clients come from `react-email`. Its props are what `load`
  returns. The plain text is made from the HTML.
- There's no request when it's rendered: the shop's URL comes from the settings.
- `template` imports the file only when an email is rendered, so what loads the
  app (Next.js, `tradk` commands) needs neither React nor `.tsx` files for it.

```ts
// src/server/mailer.ts
export const mailer = createMailer({
  from: 'Shop <orders@example.com>',
  transport: useSmtp({ url: process.env.SMTP_URL }),
  emails: { orderConfirmation },
});

createTradk({ ..., jobs: { ...mailer.jobs } });
```

Node.js can't run `.tsx` files itself, so the worker needs `tsx` (or a bundler):
`tsx scripts/worker.ts`.

## Attachments

```ts
defineEmail({
  ...,
  attachments: async ({ orderId }) => [
    await documents.render('orderSummary', { orderId }),
  ],
});
```

Any files with a `filename`, `contentType` and `content`, e.g. [PDFs](pdf.md). They get
the payload, and are made in the worker just before the email is sent. If that fails,
the email isn't sent without them: it's tried again, as after any failure.

The log has their names and sizes, not the files. An email that's sent again gets new
ones, made of what the database has then. If a file mustn't change, e.g. an invoice,
store it and attach what's stored. Mail services limit an email's size, so
send a link to large files.

## Preview

`tradk email dev`, with `@tradk/email-preview` in the app's `devDependencies` and
the mailer's file as `emails` in `tradk.yaml`. It runs apart from the app and the
worker, and shows an email again as soon as its files are saved.

- The data comes from a sample and can be changed in a form or as JSON, or it's
  loaded from the app's database for a payload.
- It fills the window, at a desktop's or a phone's width, with a toggle for the light
  and dark theme. The panel with the data can be hidden.
- "Send test" sends what's shown to your own addresses, with the mailer's
  transport, without its attachments.

It can't show how each client changes an email. Apple Mail follows the email's
dark styles. Gmail and Outlook may change the colours their own way, which
"Recoloured" only roughly shows, and Outlook for Windows lays emails out with
Word's engine. Send a test to check those.

## Log

`@tradk/email-log` remembers the emails that were sent. It's a plugin with tables of
its own, and the mailer's log:

```ts
export const sentEmails = emailLog({
  keepContent: { days: 30 }, // the default; or 'forever', or false
  keepEntries: { days: 365 }, // the default; or 'forever'
});

createMailer({ ..., log: sentEmails });
createTradk({ ..., plugins: { emailLog: sentEmails } });

await tradk.plugins.emailLog.actions.listSentEmails({ reference: `order:${id}` });
await tradk.plugins.emailLog.actions.getSentEmail(emailId);
```

- `emails` has a small row for each: its name, recipient, subject and when it was
  sent. `email_contents` has what it said and the payload it was made from, and
  loses it sooner. `missingReason` tells why an email has no content.
- An email says what it's about with `reference: ({ orderId }) => \`order:${orderId}\``,
and how long to keep its content with `keepContent`. It has to be `false` for an
  email with secrets, e.g. a link to set a new password: the log has its payload too.
- An email that the log has isn't sent again when its job runs once more. If the log
  fails, emails are sent anyway, and it's logged with `console.error()`.
- Expired emails are removed as new ones are saved, up to 100 at a time. If no emails
  are sent, they stay. A new `keepContent` applies to emails sent from then on.
- "Sent" means the mail server took it, not that it arrived. Tests sent from the preview aren't in the log.

### Emails that couldn't be sent

They're in the log too, from the first attempt that failed. `status` is `retrying`
while the job tries again by itself, `failed` once it gave up, and `sent` if it
worked in the end. `attempts` counts all of them, also those asked for later.

`email_failures` has a row for each attempt that failed: when, with which transport,
the error's code, message and stack, and whether it was `preparing` (loading or
rendering, probably a bug) or `sending`. They stay after the email is sent, and go
with its entry. If the content isn't kept, neither are the message and the stack,
which may quote it.

```sql
select code, count(*), min(failed_at), max(failed_at)
from email_log.email_failures
where failed_at > now() - interval '1 day'
group by code;
```

`mailer.retry(emailId)` queues one that failed. It's loaded and rendered anew, so it
goes to an address that was corrected, and keeps its entry. It fails with
`EMAIL_NOT_FAILED` if the email is sent or being tried, or its payload isn't kept.

An email without an address, or that `onlyTo` leaves out, isn't a failure, and isn't in
the log. If a worker dies in its last attempt, the log can't tell: the email stays
`retrying`, or isn't there, and the job is a failed one in `tradk.jobs`.

### In the admin

`<SentEmails>` lists the emails about something (`reference`) or to an address
(`recipient`), in the page's side panel. Give it a tab there with `<SidePanelView>`:
it has a red dot if any of the listed emails failed. Each opens on a page of its own, which shows what it said and can send
it again. `emailLogPages()` has that page, and one in the menu with all emails, which
finds them by address or subject, or only those that weren't sent. Those say what
failed, and have a "Try again" button. The app's server decides who may see them:

```tsx
// The contract, and the admin's CSS: @import '@tradk/email-log/styles.css';
export const adminRoutes = { ...shopAdminRoutes(), ...emailLogRoutes };

// The server
listSentEmails: ({ query }) => tradk.plugins.emailLog.actions.listSentEmails(query),
getSentEmail: ({ params }) => tradk.plugins.emailLog.actions.getSentEmail(params.id),
resendEmail: async ({ params, body }) => {
  await mailer.resend({ emailId: params.id, to: body.to });
},
retryEmail: async ({ params }) => {
  await mailer.retry(params.id);
},

// The admin: the pages, then the components
<Admin pages={{ ...shop.pages, ...emailLogPages(adminRoutes) }} ... />

OrderSection: ({ order }) => (
  <SidePanelView title="Messages" icon={<MailIcon />}>
    <SentEmails routes={adminRoutes} reference={`order:${order.id}`} />
  </SidePanelView>
),
CustomerSection: ({ customer }) => (
  <SidePanelView title="Messages" icon={<MailIcon />}>
    <SentEmails routes={adminRoutes} recipient={customer.email} />
  </SidePanelView>
),
```

`mailer.resend()` queues what the log has, so the email is as it was, even if the
order or the template has changed since. It's a new email with an entry of its own.
Without its content it can't be sent again (`EMAIL_NOT_KEPT`).

An email like the demo shop's takes about 0.5 KB for a year and 2.7 KB more for 30
days on Postgres, so 10,000 of them a month settle at about 90 MB.

## Sending them

The mailer's `transport` is how emails leave the app:

- `logEmails()` only logs them, for development.
- `useSmtp({ url })` from `@tradk/email-smtp`: any mail server.
- `useSes({ region })` from `@tradk/email-ses`: Amazon SES.

```ts
transport: useSes({ region: 'ap-southeast-2' }),
```

`useSes()` takes the AWS client's options, and `configurationSet`. Without
`credentials` the client finds them itself: in the environment, `~/.aws`, or the
server's role, so no password is needed. The role has to be allowed `ses:SendEmail`.
SES has to know the domain or address in `from`, and until the account is out of its
sandbox in that region, the recipient's too.

### In development

With `onlyTo` only your own addresses get emails, whatever the transport. Emails to
others are logged, and don't count as sent. A test from the preview to another
address fails.

```ts
onlyTo: process.env.EMAIL_ONLY_TO?.split(','),
```

### Another service

`EmailTransport` has one method, `send(message)`, so another service is a small
package. It fails if the service didn't accept the email, and may return the service's
id of it as `providerId`, which the log keeps.

`message.id` is the job's, the same on each attempt. A job can run more than once,
so a transport passes it on if its service drops repeats. SMTP doesn't promise that
and SES has nothing for it: an email is sent twice if the worker dies right after
sending it, before it's in the log.

`mailer.load`, `render` and `send` can also be called apart, e.g. to render in the
worker and send from a cloud function.
