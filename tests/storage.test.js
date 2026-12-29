const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const storage = new Map();
const context = {
  console,
  Date,
  Math,
  JSON,
  document: { addEventListener() {} },
  localStorage: {
    getItem: key => storage.has(key) ? storage.get(key) : null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  },
};
vm.runInNewContext(
  source + '\n;globalThis.__storageTest = { normalizeStoredState, loadState, getState: () => state };',
  context
);
const api = context.__storageTest;
const normalize = data => JSON.parse(JSON.stringify(api.normalizeStoredState(data)));
const currentState = () => JSON.parse(JSON.stringify(api.getState()));

test('normalizes malformed storage containers to empty arrays', () => {
  assert.deepEqual(normalize(null), { tasks: [], messages: [] });
  assert.deepEqual(normalize([]), { tasks: [], messages: [] });
  assert.deepEqual(normalize({ tasks: {}, messages: 'broken' }), {
    tasks: [],
    messages: [],
  });
});

test('keeps valid tasks and discards malformed task entries', () => {
  const valid = { id: 'task-1', title: 'Review PR' };
  const result = normalize({
    tasks: [valid, null, [], { id: '', title: 'Missing ID' }, { id: 'task-2', title: '  ' }],
    messages: [],
  });
  assert.deepEqual(result.tasks, [valid]);
});

test('keeps valid chat messages and discards invalid roles or content', () => {
  const valid = { role: 'user', text: 'Please review this' };
  const result = normalize({
    tasks: [],
    messages: [valid, null, [], { role: 'system', text: 'ignored' }, { role: 'assistant' }],
  });
  assert.deepEqual(result.messages, [valid]);
});

test('loadState safely handles valid JSON with invalid collection types', () => {
  storage.set('commitdesk-data', JSON.stringify({ tasks: 'not-an-array', messages: {} }));
  api.loadState();
  assert.deepEqual(currentState().tasks, []);
  assert.deepEqual(currentState().messages, []);
});

test('loadState does not throw when persisted JSON is malformed', () => {
  storage.set('commitdesk-data', '{invalid json');
  assert.doesNotThrow(() => api.loadState());
  assert.deepEqual(currentState().tasks, []);
});
