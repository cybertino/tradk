import type { AddressInfo } from 'node:net';
import { simpleParser, type ParsedMail } from 'mailparser';
import { SMTPServer } from 'smtp-server';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

import { useSmtp } from '../src/index.js';

let server: SMTPServer;
let url: string;
const received: ParsedMail[] = [];

beforeAll(async () => {
  server = new SMTPServer({
    disabledCommands: ['STARTTLS'],
    allowInsecureAuth: true,

    onAuth({ username, password }, _session, done) {
      if (username === 'shop' && password === 'p@ss') {
        done(null, { user: username });
      } else {
        done(new Error('Wrong password'));
      }
    },

    onData(stream, _session, done) {
      simpleParser(stream).then((mail) => {
        received.push(mail);
        done();
      }, done);
    },
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  url = `127.0.0.1:${(server.server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(resolve));
});

beforeEach(() => {
  received.length = 0;
});

const message = {
  id: 'job-1',
  from: 'Shop <orders@example.com>',
  to: 'ada@example.com',
  subject: 'Заказ №1',
  html: '<p>Thank you</p>',
  text: 'Thank you',
};

it('sends an email, with an id of its own that stays the same', async () => {
  await useSmtp({ url: `smtp://shop:p%40ss@${url}` }).send(message);

  expect(received).toHaveLength(1);
  expect(received[0]).toMatchObject({
    subject: 'Заказ №1',
    messageId: '<job-1@example.com>',
    html: '<p>Thank you</p>',
    from: { text: '"Shop" <orders@example.com>' },
    to: { text: 'ada@example.com' },
  });
  expect(received[0]!.text!.trim()).toBe('Thank you');
});

it('sends attachments', async () => {
  await useSmtp({ url: `smtp://shop:p%40ss@${url}` }).send({
    ...message,
    attachments: [
      {
        filename: 'Заказ.pdf',
        contentType: 'application/pdf',
        content: new Uint8Array([1, 2, 255]),
      },
    ],
  });

  const [file] = received[0]!.attachments;

  expect(file).toMatchObject({
    filename: 'Заказ.pdf',
    contentType: 'application/pdf',
  });
  expect([...file!.content]).toEqual([1, 2, 255]);
});

it("fails if the server doesn't accept it, so that it's tried again", async () => {
  await expect(
    useSmtp({ url: `smtp://shop:wrong@${url}` }).send(message),
  ).rejects.toThrow('Wrong password');

  expect(received).toEqual([]);
});
