import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

import { useAwsSms, type AwsSmsOptions } from '../src/index.js';

/** Stands for AWS: what it was asked, and what it responds with. */
const requests: { target: unknown; body: any }[] = [];
let response: { status: number; body: object };

let server: Server;
let options: AwsSmsOptions;

beforeAll(async () => {
  server = createServer((request, reply) => {
    let body = '';

    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      requests.push({
        target: request.headers['x-amz-target'],
        body: JSON.parse(body),
      });

      reply
        .writeHead(response.status, {
          'content-type': 'application/x-amz-json-1.0',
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
  response = { status: 200, body: { MessageId: 'sms-1' } };
});

const message = {
  id: 'job-1',
  from: 'MYSHOP',
  to: '+61491570156',
  text: 'Your order #1',
};

it("sends an SMS, and returns AWS's id of it", async () => {
  const receipt = await useAwsSms(options).send(message);

  expect(receipt).toEqual({ providerId: 'sms-1', dryRun: false });
  expect(requests).toEqual([
    {
      target: 'PinpointSMSVoiceV2.SendTextMessage',
      body: {
        OriginationIdentity: 'MYSHOP',
        DestinationPhoneNumber: '+61491570156',
        MessageBody: 'Your order #1',
        MessageType: 'TRANSACTIONAL',
        DryRun: false,
      },
    },
  ]);
});

it('only has an SMS checked in a dry run', async () => {
  const receipt = await useAwsSms({ ...options, dryRun: true }).send(message);

  expect(receipt).toMatchObject({ dryRun: true });
  expect(requests[0]!.body.DryRun).toBe(true);
});

it('uses a configuration set, and lets AWS choose who it is from', async () => {
  await useAwsSms({ ...options, configurationSet: 'shop' }).send({
    ...message,
    from: undefined,
  });

  expect(requests[0]!.body.ConfigurationSetName).toBe('shop');
  expect(requests[0]!.body).not.toHaveProperty('OriginationIdentity');
});

it("fails if AWS doesn't accept it, so that it's tried again", async () => {
  response = {
    status: 400,
    body: { __type: 'ValidationException', Message: 'Unknown sender' },
  };

  await expect(useAwsSms(options).send(message)).rejects.toMatchObject({
    name: 'ValidationException',
  });
});
