const { readFileSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');

const source = readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const context = {
  console,
  Date,
  Math,
  JSON,
  document: { addEventListener() {} },
};
vm.runInNewContext(
  source + '\n;globalThis.__dateTest = { parseDateFromText };',
  context
);

const parseDate = text => JSON.parse(JSON.stringify(
  context.__dateTest.parseDateFromText(text)
));

test('accepts a valid leap-day named date', () => {
  assert.deepEqual(parseDate('Review the plan by February 29, 2024'), {
    value: '2024-02-29',
    found: true,
  });
});

test('does not normalize an impossible named date into another month', () => {
  assert.equal(parseDate('Finish by February 30, 2026').found, false);
});

test('accepts a valid leap-day slash date', () => {
  assert.deepEqual(parseDate('Due 2/29/2024'), {
    value: '2024-02-29',
    found: true,
  });
});

test('rejects impossible slash dates and invalid months', () => {
  assert.equal(parseDate('Due 2/30/2024').found, false);
  assert.equal(parseDate('Due 13/10/2026').found, false);
});
