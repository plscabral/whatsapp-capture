const color = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  cyan: '\x1b[36m',
  blue: '\x1b[34m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  green: '\x1b[32m'
} as const;

const useColor = Boolean(process.stdout.isTTY);

function paint(text: string, code: string): string {
  if (!useColor) return text;
  return `${code}${text}${color.reset}`;
}

function ts(): string {
  return new Date().toLocaleTimeString('pt-BR', { hour12: false });
}

export function section(title: string): void {
  const line = '='.repeat(Math.max(24, title.length + 8));
  console.log(`\n${paint(line, color.blue)}`);
  console.log(`${paint('  ' + title, color.cyan)}`);
  console.log(`${paint(line, color.blue)}`);
}

export function info(message: string): void {
  console.log(`${paint(`[${ts()}]`, color.dim)} ${message}`);
}

export function success(message: string): void {
  console.log(`${paint(`[${ts()}]`, color.dim)} ${paint(message, color.green)}`);
}

export function warn(message: string): void {
  console.log(`${paint(`[${ts()}]`, color.dim)} ${paint(message, color.yellow)}`);
}

export function error(message: string): void {
  console.error(`${paint(`[${ts()}]`, color.dim)} ${paint(message, color.red)}`);
}

export function kv(items: Record<string, string | number | boolean>): void {
  for (const [key, value] of Object.entries(items)) {
    console.log(`${paint('  -', color.dim)} ${key}: ${value}`);
  }
}

export function chatProgress(input: {
  current: number;
  total: number;
  label: string;
  loaded: number;
  inWindow: number;
  exported: number;
  withoutText: number;
}): void {
  const { current, total, label, loaded, inWindow, exported, withoutText } = input;
  info(
    `[${current}/${total}] ${label} | lidas=${loaded} | janela=${inWindow} | exportadas=${exported} | sem_texto=${withoutText}`
  );
}
