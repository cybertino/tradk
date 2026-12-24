import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { encodeName } from '../src/encodeName.js';
import { useSes, type SesOptions } from '../src/index.js';

/** Stands for SES: what it was asked, and what it responds with. */
const requests: { path: string; body: any }[] = [];
let response = { status: 200, type: '', body: {} };

let server: Server;
let options: SesOptions;

beforeAll(async () => {
  server = createServer((request, reply) => {
    let body = '';

    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      requests.push({ path: request.url!, body: JSON.parse(body) });

      reply
        .writeHead(response.status, {
          'content-type': 'application/json',
          ...(response.type && { 'x-amzn-errortype': response.type }),
        })
        .end(JSON.stringify(response.body));
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));

  options = {
    endpoint: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    region: 'ap-southeast-2',
    credentials: { accessKeyId: 'test', secretAccessKey: 'test' },
  };
});

afterAll(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  requests.length = 0;
  response = { status: 200, type: '', body: { MessageId: 'ses-1' } };
});

const message = {
  id: 'job-1',
  from: 'Shop <orders@example.com>',
  to: 'ada@example.com',
  subject: 'Заказ №1',
  html: '<p>Thank you</p>',
  text: 'Thank you',
};

it("sends an email, and returns SES's id of it", async () => {
  const receipt = await useSes(options).send(message);

  expect(receipt).toEqual({ providerId: 'ses-1' });
  expect(requests).toEqual([
    {
      path: '/v2/email/outbound-emails',
      body: {
        FromEmailAddress: 'Shop <orders@example.com>',
        Destination: { ToAddresses: ['ada@example.com'] },
        Content: {
          Simple: {
            Subject: { Data: 'Заказ №1', Charset: 'UTF-8' },
            Body: {
              Html: { Data: '<p>Thank you</p>', Charset: 'UTF-8' },
              Text: { Data: 'Thank you', Charset: 'UTF-8' },
            },
          },
        },
      },
    },
  ]);
});

it('uses a configuration set', async () => {
  await useSes({ ...options, configurationSet: 'shop' }).send(message);

  expect(requests[0]!.body.ConfigurationSetName).toBe('shop');
});

it("fails if SES doesn't accept it, so that it's tried again", async () => {
  response = {
    status: 400,
    type: 'MessageRejected',
    body: { message: 'Email address is not verified.' },
  };

  await expect(useSes(options).send(message)).rejects.toThrow('not verified');
});

describe('encodeName()', () => {
  it('leaves ASCII as it is', () => {
    expect(encodeName('orders@example.com')).toBe('orders@example.com');
    expect(encodeName('"Shop, Inc." <orders@example.com>')).toBe(
      '"Shop, Inc." <orders@example.com>',
    );
  });

  it('encodes other names, in words that are short enough', () => {
    expect(encodeName('"Café" <orders@example.com>')).toBe(
      '=?UTF-8?B?Q2Fmw6k=?= <orders@example.com>',
    );

    const name = 'Магазин кружек и тарелок 🫖 '.repeat(4).trim();
    const encoded = encodeName(`${name} <orders@example.com>`);
    const words = encoded.replace(' <orders@example.com>', '').split(' ');

    expect(words.length).toBeGreaterThan(1);
    expect(words.every((word) => word.length <= 75)).toBe(true);
    expect(
      words
        .map((word) => Buffer.from(word.slice(10, -2), 'base64').toString())
        .join(''),
    ).toBe(name);
  });
});

it('sends attachments', async () => {
  await useSes(options).send({
    ...message,
    attachments: [
      {
        filename: 'order-1.pdf',
        contentType: 'application/pdf',
        content: new Uint8Array([1, 2, 255]),
      },
    ],
  });

  expect(requests[0]!.body.Content.Simple.Attachments).toEqual([
    {
      FileName: 'order-1.pdf',
      ContentType: 'application/pdf',
      ContentDisposition: 'ATTACHMENT',
      ContentTransferEncoding: 'BASE64',
      RawContent: Buffer.from([1, 2, 255]).toString('base64'),
    },
  ]);
});
