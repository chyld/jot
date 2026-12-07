// Type 1 (per-user isolation): a user cannot lock or unlock another user's note.
import { afterAll, beforeAll, expect, it } from 'vitest';
import { doc, makeTestEnv, newUser, PASSWORD, type Client, type TestEnv } from '../helpers/setup';

let env: TestEnv;
let alice: Client;
let bob: Client;
beforeAll(async () => {
  env = await makeTestEnv();
  alice = await newUser(env, 'alice');
  bob = await newUser(env, 'bob');
});
afterAll(() => env.close());

it('B cannot lock or unlock A’s note, and A’s read-only note stays A’s', async () => {
  const n = (await alice.post('/api/notes', { title: 'a note', content: doc('x') })).json.note;
  expect((await bob.post(`/api/notes/${n.id}/read-only`, {})).status).toBe(404);
  expect((await alice.get(`/api/notes/${n.id}`)).json.note.readOnly).toBe(false);
  expect((await alice.post(`/api/notes/${n.id}/read-only`, {})).status).toBe(200);
  expect((await bob.post(`/api/notes/${n.id}/unlock`, { password: PASSWORD })).status).toBe(404);
  expect((await alice.get(`/api/notes/${n.id}`)).json.note.readOnly).toBe(true);
  expect((await bob.get(`/api/notes/${n.id}`)).status).toBe(404);
  expect((await bob.get('/api/notes')).json.notes).toEqual([]);
});
