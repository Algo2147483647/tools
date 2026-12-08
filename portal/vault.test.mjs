import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sealEntry, openEntry } from './vault.mjs';
test('password unlocks entry; incorrect password and modified ciphertext fail', async () => {
  const password = 'test-only-password-123';
  const text = await sealEntry(password);
  assert.deepEqual(await openEntry(text, password), { project: 'polity-atlas', path: './polity-atlas/' });
  await assert.rejects(openEntry(text, 'wrong-password'), /Incorrect password/);
  const altered = JSON.parse(text);
  const bytes = Buffer.from(altered.ciphertext, 'base64'); bytes[0] ^= 1;
  altered.ciphertext = bytes.toString('base64');
  await assert.rejects(openEntry(JSON.stringify(altered), password), /Incorrect password/);
  const invalid = JSON.parse(text); invalid.kdf.iterations = 1;
  await assert.rejects(openEntry(JSON.stringify(invalid), password), /Invalid encrypted/);
});
