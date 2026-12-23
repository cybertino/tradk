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

## Preview

`tradk email dev`, with `@tradk/email-preview` in the app's `devDependencies` and
the mailer's file as `emails` in `tradk.yaml`. It runs apart from the app and the
worker, and shows an email again as soon as its files are saved.

- The data comes from a sample and can be changed in a form or as JSON, or it's
  loaded from the app's database for a payload.
- It fills the window, at a desktop's or a phone's width, with a toggle for the light
  and dark theme. The panel with the data can be hidden.
- "Send test" sends what's shown to your own addresses, with the mailer's
  transport.

It can't show how each client changes an email. Apple Mail follows the email's
dark styles. Gmail and Outlook may change the colours their own way, which
"Recoloured" only roughly shows, and Outlook for Windows lays emails out with
Word's engine. Send a test to check those.

## Sending in another way

`EmailTransport` has one method, `send(message)`, so a service like SES is a small
package. `logEmails()` only logs, for development.

`message.id` is the job's, the same on each attempt. A job can run more than once,
so a transport passes it on if its service drops repeats. SMTP doesn't promise
that: an email is sent twice if the worker dies right after sending it.

`mailer.load`, `render` and `send` can also be called apart, e.g. to render in the
worker and send from a cloud function.
