import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { EmailMessage } from '@tradk/email';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { startPreview, type Preview } from '../src/server/index.js';

const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const packages = fileURLToPath(new URL('../../', import.meta.url));

let root: string;
let preview: Preview;

beforeAll(async () => {
  // A copy to change, still inside the package, to find its dependencies
  root = await mkdtemp(join(fixtures, 'tmp-'));

  await cp(join(fixtures, 'app'), root, { recursive: true });

  preview = await startPreview({
    root,
    emails: 'emails.ts',
    app: 'tradk.ts',
    port: 0,
    // From the sources, so the test doesn't need a build
    alias: [
      {
        find: /^@tradk\/([a-z-]+)$/,
        replacement: `${packages}$1/src/index.ts`,
      },
    ],
  });
});

afterAll(async () => {
  await preview?.close();
  await rm(root, { recursive: true, force: true });
});

async function post(path: string, body: unknown = {}) {
  const response = await fetch(preview.url + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  return { status: response.status, body: await response.json() };
}

const ada = { name: 'Ada', at: { $date: '2025-01-02T00:00:00.000Z' } };

const render = (data: unknown) => post('/api/render', { name: 'hello', data });

describe('the preview', () => {
  it('has a page, whose styles are its own and the common ones', async () => {
    const get = async (path: string) =>
      (await fetch(preview.url + path)).text();
    const html = await get('/');

    expect(html).toContain('<title>Emails</title>');
    expect(html).toContain('id="send-form"');
    expect(await get('/preview.css')).toContain('aside');
    expect(await get('/style.css')).toContain('.phone');
  });

  it('lists the emails with their samples', async () => {
    expect(await post('/api/items')).toEqual({
      status: 200,
      body: { canLoad: true, items: [{ name: 'hello', samples: { ada } }] },
    });
    expect((await post('/api/mailer')).body).toEqual({ transport: 'test' });
  });

  it('renders an email with any data', async () => {
    const { body } = await render({ ...ada, name: 'Grace' });

    expect(body).toMatchObject({
      to: 'Grace@example.com',
      subject: 'For Grace',
      text: 'Hello Grace, 2025',
    });
  });

  it("loads an email's data for a payload, in the app", async () => {
    const load = (name: string) =>
      post('/api/load', { name: 'hello', payload: { name } });

    expect(await load('Bob')).toEqual({
      status: 200,
      body: {
        data: { name: 'Bob', at: { $date: '2026-01-02T00:00:00.000Z' } },
      },
    });
    expect((await load('nobody')).body.error).toContain('returned no data');
  });

  it('sends a test to the given addresses, not to its own', async () => {
    const { body } = await post('/api/send', {
      name: 'hello',
      data: ada,
      to: ['me@gmail.com', 'me@outlook.com'],
    });
    const { sentEmails } = globalThis as { sentEmails?: EmailMessage[] };

    expect(body).toEqual({ sent: 2, withoutAttachments: false });
    expect(sentEmails!.map(({ to, subject }) => [to, subject])).toEqual([
      ['me@gmail.com', 'For Ada'],
      ['me@outlook.com', 'For Ada'],
    ]);
  });

  it('tells the page when a template changes, and renders the new one', async () => {
    const changes = await fetch(`${preview.url}/api/changes`);
    const reader = changes
      .body!.pipeThrough(new TextDecoderStream())
      .getReader();
    const template = join(root, 'Hello.tsx');
    const source = await readFile(template, 'utf8');

    await reader.read();
    await render(ada);

    await writeFile(
      template,
      source.replace('Hello', 'Hi').replace('</body>', ''),
    );
    expect((await reader.read()).value).toBe('data: changed\n\n');
    expect((await render(ada)).status).toBe(500);

    await writeFile(template, source.replace('Hello {', 'Goodbye {'));
    await vi.waitFor(async () =>
      expect((await render(ada)).body.text).toBe('Goodbye Ada, 2025'),
    );

    await reader.cancel();
  });

  it('renders the last of two quick changes', async () => {
    const changes = await fetch(`${preview.url}/api/changes`);
    const reader = changes.body!.getReader();
    const template = join(root, 'Hello.tsx');
    const source = await readFile(template, 'utf8');
    const greet = (word: string) =>
      writeFile(template, source.replace('Goodbye {', `${word} {`));

    await reader.read();
    await render(ada);

    await greet('First');
    await new Promise((resolve) => setTimeout(resolve, 25));
    await greet('Second');
    await reader.read();

    expect((await render(ada)).body.text).toBe('Second Ada, 2025');

    await reader.cancel();
  });

  it("doesn't answer other sites", async () => {
    const ask = (headers: Record<string, string>, method = 'POST') =>
      new Promise<number>((resolve, reject) => {
        request(`${preview.url}/api/items`, { method, headers }, (response) => {
          response.resume();
          resolve(response.statusCode!);
        })
          .on('error', reject)
          .end();
      });
    const json = { 'content-type': 'application/json' };

    expect(await ask(json)).toBe(200);
    expect(await ask({ ...json, origin: 'https://evil.example' })).toBe(403);
    expect(await ask({ ...json, host: 'evil.example:3200' })).toBe(403);
    expect(await ask({ 'content-type': 'text/plain' })).toBe(403);
  });
});
