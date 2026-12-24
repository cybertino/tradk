# SMS

An app's SMS work as its [emails](emails.md): each is a job that the worker
runs, and how it's sent is up to a transport.

- `@tradk/sms`: `defineSms()` and `createTexter()`
- `@tradk/sms-aws`: sends them with AWS End User Messaging
- `@tradk/sms-log`: a plugin that remembers them, with a section for the admin

## Writing one

```ts
export const orderReceived = defineSms({
  load: async (_context, { orderId }: { orderId: string }) => ({
    order: await shop.actions.getOrder(orderId),
  }),
  to: ({ order }) => order.phone,
  text: ({ order }) => `We've got your order #${order.number}.`,
  reference: ({ orderId }) => `order:${orderId}`,
});

export const texter = createTexter({
  from: 'MYSHOP',
  country: 'AU',
  transport: useAwsSms({ region: 'ap-southeast-2' }),
  messages: { orderReceived },
});

createTradk({ ..., jobs: { ...mailer.jobs, ...texter.jobs } });

await enqueue(texter.jobs.orderReceived, { orderId });
```

`to` gives the phone as the customer wrote it. `0412 345 678` is from `country`,
and `+371 …` from anywhere. Nothing is sent to a number that isn't a mobile one:
that's a failure in the log, and a warning, without the number, in the worker's
console.

An SMS is paid for by its parts. One part has 160 characters, or only 70 if any
of them isn't in SMS's alphabet, e.g. an emoji, a Cyrillic letter or a curly
quote (`’`).

## Sending them

- `logSms()` only logs them, for development.
- `useAwsSms({ region })` takes the AWS client's options, `configurationSet` and
  `dryRun`. The client finds the credentials as [for SES](emails.md#sending-them);
  the role has to be allowed `sms-voice:SendTextMessage`.

SMS have their own sandbox and spending limit in AWS, apart from SES's. `from` has
to be a sender name or number that the account has. Many countries want names to be
registered, Australia among them.

### In development

- `useAwsSms({ dryRun: true })`: AWS checks the SMS, but doesn't send it or charge
  for it. It doesn't count as sent, so the log doesn't have it.
- `onlyTo: ['+61412345678']`: only these numbers get SMS. Those to others are
  logged to the console.

### Another provider

A transport is a name and a method, so another provider is a small package:

```ts
export function useMyProvider(options: Options): SmsTransport {
  return {
    name: 'my-provider',

    async send({ id, from, to, text }) {
      // Throw if the provider doesn't accept it, so that it's tried again
      return { providerId };
    },
  };
}
```

`id` is the same on each attempt. Pass it on if the provider drops repeats. AWS
doesn't, so an SMS is sent twice if the worker dies right after sending it, before
it's in the log.

## Log

```ts
export const sentSms = smsLog({ keepText: { days: 30 } });

createTexter({ ..., log: sentSms });
createTradk({ ..., plugins: { smsLog: sentSms } });
```

It keeps the text for 30 days (`keepText`), and to whom and when it was sent, in how
many parts and the provider's id of it for a year (`keepEntries`). Use
`defineSms({ keepText: false })` for secrets, e.g. a code to sign in.

`providerId` only tells that the provider accepted the SMS, not that it was
delivered.

SMS that couldn't be sent are in the log as [emails](emails.md#emails-that-couldnt-be-sent)
are, with each attempt in `sms_failures`. Its `stage` can also be `number`: it isn't a
mobile one. `texter.retry(smsId)` tries one again, e.g. after the phone was corrected.

### In the admin

`<SentSms>` from `@tradk/sms-log/react` lists the SMS about something or to
someone, with what they said, in the page's side panel, e.g. in the same
`<SidePanelView>` as the emails:

```tsx
<SentSms routes={adminRoutes} reference={`order:${order.id}`} />
<SentSms routes={adminRoutes} recipient={customer.phone} />
```

`smsLogPages(adminRoutes)` is a page in the menu with all SMS, which finds them by
number or text, or only those that weren't sent.

Add `smsLogRoutes` to the app's contract and `@tradk/sms-log/styles.css` to its
styles. The log has numbers with their country's code, so the server's handler passes
on `texter.numberOf(recipient)`: see `apps/demo-shop/src/server/admin/sms.ts`.
