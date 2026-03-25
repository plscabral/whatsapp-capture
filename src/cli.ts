import path from 'node:path';

export type CliOptions = {
  days: number;
  out: string;
  headless: boolean;
  maxPerChat: number;
  session: string;
};

function parseBoolean(value: unknown): boolean | null {
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return null;
}

export function parseArgs(argv: string[]): CliOptions {
  const defaults: CliOptions = {
    days: 15,
    out: './output',
    headless: true,
    maxPerChat: Number.POSITIVE_INFINITY,
    session: 'default'
  };

  const result: CliOptions = { ...defaults };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === '--days') {
      result.days = Number(argv[i + 1]);
      i += 1;
      continue;
    }

    if (arg.startsWith('--days=')) {
      result.days = Number(arg.split('=')[1]);
      continue;
    }

    if (arg === '--out') {
      result.out = argv[i + 1];
      i += 1;
      continue;
    }

    if (arg.startsWith('--out=')) {
      result.out = arg.slice('--out='.length);
      continue;
    }

    if (arg === '--max-per-chat') {
      result.maxPerChat = Number(argv[i + 1]);
      i += 1;
      continue;
    }

    if (arg.startsWith('--max-per-chat=')) {
      result.maxPerChat = Number(arg.split('=')[1]);
      continue;
    }

    if (arg === '--session') {
      result.session = String(argv[i + 1] || defaults.session);
      i += 1;
      continue;
    }

    if (arg.startsWith('--session=')) {
      result.session = arg.slice('--session='.length) || defaults.session;
      continue;
    }

    if (arg === '--headless') {
      const next = argv[i + 1];
      const parsed = parseBoolean(next);
      if (parsed === null) {
        result.headless = true;
      } else {
        result.headless = parsed;
        i += 1;
      }
    }
  }

  if (!Number.isFinite(result.days) || result.days <= 0) {
    throw new Error('--days precisa ser um numero maior que zero.');
  }

  if (!(result.maxPerChat > 0)) {
    throw new Error('--max-per-chat precisa ser um numero maior que zero.');
  }

  result.out = path.resolve(result.out);
  return result;
}
