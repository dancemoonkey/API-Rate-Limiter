const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp, LIMIT } = require('../server');

async function withServer(run) {
  const app = createApp();
  const server = app.listen(0);

  await new Promise((resolve) => server.once('listening', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    await run(baseUrl);
  } finally {
    await new Promise((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

test('requires X-User-Id header', async () => {
  await withServer(async (baseUrl) => {
    const response = await fetch(`${baseUrl}/notes`);
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.error, 'missing X-User-Id header');
  });
});

test('creates and reads notes', async () => {
  await withServer(async (baseUrl) => {
    const createResponse = await fetch(`${baseUrl}/notes`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-user-id': 'alice',
      },
      body: JSON.stringify({ text: 'first note' }),
    });

    assert.equal(createResponse.status, 201);

    const listResponse = await fetch(`${baseUrl}/notes`, {
      headers: { 'x-user-id': 'alice' },
    });

    assert.equal(listResponse.status, 200);
    const payload = await listResponse.json();
    assert.equal(payload.notes.length, 1);
    assert.equal(payload.notes[0].text, 'first note');
  });
});

test('enforces per-user rate limit', async () => {
  await withServer(async (baseUrl) => {
    for (let i = 0; i < LIMIT; i += 1) {
      const response = await fetch(`${baseUrl}/notes`, {
        headers: { 'x-user-id': 'alice' },
      });
      assert.equal(response.status, 200);
    }

    const blocked = await fetch(`${baseUrl}/notes`, {
      headers: { 'x-user-id': 'alice' },
    });
    assert.equal(blocked.status, 429);
    assert.ok(blocked.headers.get('retry-after'));

    const otherUser = await fetch(`${baseUrl}/notes`, {
      headers: { 'x-user-id': 'bob' },
    });
    assert.equal(otherUser.status, 200);
  });
});
