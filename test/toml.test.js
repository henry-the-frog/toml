import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parse, stringify } from '../src/index.js';

describe('Basic types', () => {
  it('should parse strings', () => {
    assert.equal(parse('name = "Henry"').name, 'Henry');
  });
  it('should parse literal strings', () => {
    assert.equal(parse("path = 'C:\\Users'").path, 'C:\\Users');
  });
  it('should parse integers', () => {
    assert.equal(parse('port = 8080').port, 8080);
  });
  it('should parse floats', () => {
    assert.equal(parse('pi = 3.14').pi, 3.14);
  });
  it('should parse booleans', () => {
    assert.equal(parse('debug = true').debug, true);
    assert.equal(parse('debug = false').debug, false);
  });
  it('should parse dates', () => {
    const d = parse('created = 2024-06-15T12:00:00Z').created;
    assert.ok(d instanceof Date);
  });
});

describe('Tables', () => {
  it('should parse table sections', () => {
    const toml = parse(`
[database]
host = "localhost"
port = 5432
`);
    assert.equal(toml.database.host, 'localhost');
    assert.equal(toml.database.port, 5432);
  });
  it('should parse nested tables', () => {
    const toml = parse(`
[server.http]
port = 80
[server.https]
port = 443
`);
    assert.equal(toml.server.http.port, 80);
    assert.equal(toml.server.https.port, 443);
  });
});

describe('Arrays', () => {
  it('should parse inline arrays', () => {
    const toml = parse('colors = ["red", "green", "blue"]');
    assert.deepEqual(toml.colors, ['red', 'green', 'blue']);
  });
  it('should parse number arrays', () => {
    const toml = parse('nums = [1, 2, 3]');
    assert.deepEqual(toml.nums, [1, 2, 3]);
  });
});

describe('Array of tables', () => {
  it('should parse [[array]] tables', () => {
    const toml = parse(`
[[products]]
name = "Hammer"
price = 9.99

[[products]]
name = "Nail"
price = 0.05
`);
    assert.equal(toml.products.length, 2);
    assert.equal(toml.products[0].name, 'Hammer');
    assert.equal(toml.products[1].name, 'Nail');
  });
});

describe('Inline tables', () => {
  it('should parse inline tables', () => {
    const toml = parse('point = { x = 1, y = 2 }');
    assert.equal(toml.point.x, 1);
    assert.equal(toml.point.y, 2);
  });
});

describe('Dotted keys', () => {
  it('should parse dotted keys', () => {
    const toml = parse('physical.color = "red"');
    assert.equal(toml.physical.color, 'red');
  });
});

describe('Comments', () => {
  it('should skip comments', () => {
    const toml = parse('# comment\nname = "test"');
    assert.equal(toml.name, 'test');
  });
});

describe('Stringify', () => {
  it('should serialize to TOML', () => {
    const str = stringify({ name: 'test', server: { port: 8080 } });
    assert.ok(str.includes('name = "test"'));
    assert.ok(str.includes('[server]'));
    assert.ok(str.includes('port = 8080'));
  });
});

describe('Complex', () => {
  it('should parse Cargo.toml-like config', () => {
    const toml = parse(`
[package]
name = "my-project"
version = "0.1.0"
edition = "2021"

[dependencies]
serde = "1.0"
tokio = { version = "1", features = ["full"] }
`);
    assert.equal(toml.package.name, 'my-project');
    assert.equal(toml.dependencies.serde, '1.0');
  });
});
