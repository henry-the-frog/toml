// toml.js — TOML parser

export function parse(input) {
  const result = {};
  let currentTable = result;
  let currentPath = [];

  for (const rawLine of input.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    // Array of tables [[name]]
    const arrayTableMatch = line.match(/^\[\[([^\]]+)\]\]$/);
    if (arrayTableMatch) {
      const path = parseDottedKey(arrayTableMatch[1].trim());
      const parent = ensurePath(result, path.slice(0, -1));
      const key = path[path.length - 1];
      if (!parent[key]) parent[key] = [];
      parent[key].push({});
      currentTable = parent[key][parent[key].length - 1];
      currentPath = path;
      continue;
    }

    // Table [name]
    const tableMatch = line.match(/^\[([^\]]+)\]$/);
    if (tableMatch) {
      const path = parseDottedKey(tableMatch[1].trim());
      currentTable = ensurePath(result, path);
      currentPath = path;
      continue;
    }

    // Key = value
    const eqIdx = findUnquotedChar(line, '=');
    if (eqIdx === -1) continue;

    const keyStr = line.slice(0, eqIdx).trim();
    const valueStr = line.slice(eqIdx + 1).trim();
    const keys = parseDottedKey(keyStr);
    const value = parseValue(valueStr);

    if (keys.length === 1) {
      currentTable[keys[0]] = value;
    } else {
      const parent = ensurePath(currentTable, keys.slice(0, -1));
      parent[keys[keys.length - 1]] = value;
    }
  }

  return result;
}

function parseDottedKey(str) {
  const keys = [];
  let current = '';
  let inQuote = false;
  let quoteChar = '';

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inQuote) {
      if (ch === quoteChar) { inQuote = false; continue; }
      current += ch;
    } else if (ch === '"' || ch === "'") {
      inQuote = true; quoteChar = ch;
    } else if (ch === '.') {
      keys.push(current.trim()); current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) keys.push(current.trim());
  return keys;
}

function findUnquotedChar(str, char) {
  let inStr = false, escape = false;
  for (let i = 0; i < str.length; i++) {
    if (escape) { escape = false; continue; }
    if (str[i] === '\\') { escape = true; continue; }
    if (str[i] === '"') inStr = !inStr;
    if (!inStr && str[i] === char) return i;
  }
  return -1;
}

function ensurePath(obj, path) {
  let current = obj;
  for (const key of path) {
    if (current[key] === undefined) current[key] = {};
    if (Array.isArray(current[key])) current = current[key][current[key].length - 1];
    else current = current[key];
  }
  return current;
}

function parseValue(str) {
  str = str.trim();

  // Remove inline comment
  const commentIdx = findUnquotedChar(str, '#');
  if (commentIdx !== -1) str = str.slice(0, commentIdx).trim();

  // String (basic)
  if (str.startsWith('"')) {
    const end = str.indexOf('"', 1);
    return str.slice(1, end).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\\\/g, '\\').replace(/\\"/g, '"');
  }
  // String (literal)
  if (str.startsWith("'")) {
    const end = str.indexOf("'", 1);
    return str.slice(1, end);
  }
  // Boolean
  if (str === 'true') return true;
  if (str === 'false') return false;
  // Integer
  if (/^[+-]?\d[\d_]*$/.test(str)) return parseInt(str.replace(/_/g, ''), 10);
  // Float
  if (/^[+-]?\d[\d_]*\.\d[\d_]*([eE][+-]?\d+)?$/.test(str)) return parseFloat(str.replace(/_/g, ''));
  if (str === 'inf' || str === '+inf') return Infinity;
  if (str === '-inf') return -Infinity;
  if (str === 'nan' || str === '+nan' || str === '-nan') return NaN;
  // Date
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return new Date(str);
  // Array
  if (str.startsWith('[')) return parseArray(str);
  // Inline table
  if (str.startsWith('{')) return parseInlineTable(str);

  return str;
}

function parseArray(str) {
  const inner = str.slice(1, str.lastIndexOf(']')).trim();
  if (!inner) return [];
  return splitTopLevel(inner, ',').map(v => parseValue(v.trim()));
}

function parseInlineTable(str) {
  const inner = str.slice(1, str.lastIndexOf('}')).trim();
  if (!inner) return {};
  const obj = {};
  for (const pair of splitTopLevel(inner, ',')) {
    const eqIdx = pair.indexOf('=');
    const key = pair.slice(0, eqIdx).trim();
    const value = parseValue(pair.slice(eqIdx + 1).trim());
    obj[key] = value;
  }
  return obj;
}

function splitTopLevel(str, sep) {
  const parts = [];
  let depth = 0, current = '', inStr = false;
  for (let i = 0; i < str.length; i++) {
    if (str[i] === '"' || str[i] === "'") inStr = !inStr;
    if (!inStr && (str[i] === '[' || str[i] === '{')) depth++;
    if (!inStr && (str[i] === ']' || str[i] === '}')) depth--;
    if (!inStr && depth === 0 && str[i] === sep) {
      parts.push(current); current = '';
    } else {
      current += str[i];
    }
  }
  if (current.trim()) parts.push(current);
  return parts;
}

export function stringify(obj, prefix = '') {
  const lines = [];
  const tables = [];

  for (const [key, value] of Object.entries(obj)) {
    if (value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date)) {
      tables.push([key, value]);
    } else {
      lines.push(`${key} = ${formatValue(value)}`);
    }
  }

  for (const [key, value] of tables) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'object') {
      for (const item of value) {
        lines.push('');
        lines.push(`[[${path}]]`);
        lines.push(stringify(item, path).trimStart());
      }
    } else {
      lines.push('');
      lines.push(`[${path}]`);
      lines.push(stringify(value, path).trimStart());
    }
  }

  return lines.join('\n');
}

function formatValue(value) {
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'boolean') return String(value);
  if (typeof value === 'number') return String(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return `[${value.map(formatValue).join(', ')}]`;
  if (typeof value === 'object' && value !== null) {
    const pairs = Object.entries(value).map(([k, v]) => `${k} = ${formatValue(v)}`);
    return `{ ${pairs.join(', ')} }`;
  }
  return String(value);
}
