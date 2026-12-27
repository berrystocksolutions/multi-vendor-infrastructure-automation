import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const workflow = JSON.parse(
  await readFile(new URL('./dns-check.json', import.meta.url), 'utf8'),
);
const nodes = new Map(workflow.nodes.map((node) => [node.name, node]));

function runCode(name, items, outputs = {}) {
  const source = nodes.get(name)?.parameters?.jsCode;
  assert.equal(typeof source, 'string', `Missing Code node: ${name}`);
  const input = {
    first: () => items[0],
    all: () => items,
  };
  const lookup = (nodeName) => ({
    all: () => outputs[nodeName] ?? [],
  });
  return new Function('$input', '$', source)(input, lookup);
}

test('workflow graph targets existing nodes and keeps the API loopback-only', () => {
  const names = new Set(nodes.keys());
  const ids = workflow.nodes.map((node) => node.id);

  assert.equal(new Set(ids).size, ids.length);
  for (const connections of Object.values(workflow.connections)) {
    for (const edge of connections.main.flat()) {
      assert.ok(names.has(edge.node), `Unknown connection target: ${edge.node}`);
    }
  }
  assert.equal(
    nodes.get('Run DNS diagnostic').parameters.url,
    'http://127.0.0.1:18764/api/v1/diagnostics/dns',
  );
});

test('configuration expands, normalizes and validates a bounded unique batch', () => {
  const checks = JSON.stringify([
    { hostname: 'Example.COM.', expectedAddress: '192.0.2.10' },
    { hostname: 'example.net', expectedAddress: '192.0.2.11' },
  ]);
  const expanded = runCode('Expand and validate checks', [{ json: { checksJson: checks } }]);

  assert.deepEqual(
    expanded.map(({ json }) => json),
    [
      { hostname: 'example.com', expectedAddress: '192.0.2.10' },
      { hostname: 'example.net', expectedAddress: '192.0.2.11' },
    ],
  );

  assert.throws(
    () =>
      runCode('Expand and validate checks', [
        { json: { checksJson: JSON.stringify(Array.from({ length: 11 }, (_, index) => ({
          hostname: `host${index}.example.com`,
          expectedAddress: '192.0.2.10',
        }))) } },
      ]),
    /between 1 and 10/,
  );
  assert.throws(
    () =>
      runCode('Expand and validate checks', [
        {
          json: {
            checksJson: JSON.stringify([
              { hostname: 'example.com', expectedAddress: '192.0.2.10' },
              { hostname: 'EXAMPLE.COM', expectedAddress: '192.0.2.11' },
            ]),
          },
        },
      ]),
    /may appear only once/,
  );
  assert.throws(
    () =>
      runCode('Expand and validate checks', [
        {
          json: {
            checksJson: JSON.stringify([
              { hostname: 'example.com', expectedAddress: '999.0.0.1' },
            ]),
          },
        },
      ]),
    /valid expected IPv4/,
  );
});

test('classification reports match, mismatch and diagnostic error separately', () => {
  const checks = [
    { json: { hostname: 'a.example', expectedAddress: '192.0.2.10' } },
    { json: { hostname: 'b.example', expectedAddress: '192.0.2.11' } },
    { json: { hostname: 'c.example', expectedAddress: '192.0.2.12' } },
  ];
  const responses = [
    { json: { status: 'ok', records: [{ record_type: 'A', value: '192.0.2.10' }] } },
    { json: { status: 'ok', records: [{ record_type: 'A', value: '192.0.2.20' }] } },
    { json: { status: 'error', records: [] } },
  ];
  const results = runCode('Classify DNS results', responses, {
    'Expand and validate checks': checks,
  });

  assert.deepEqual(
    results.map(({ json }) => json.status),
    ['match', 'mismatch', 'error'],
  );
});

test('summary counts each result state', () => {
  const summary = runCode('Summarize DNS checks', [
    { json: { hostname: 'a.example', status: 'match' } },
    { json: { hostname: 'b.example', status: 'mismatch' } },
    { json: { hostname: 'c.example', status: 'error' } },
  ])[0].json;

  assert.equal(summary.total, 3);
  assert.equal(summary.matchCount, 1);
  assert.equal(summary.mismatchCount, 1);
  assert.equal(summary.errorCount, 1);
});
