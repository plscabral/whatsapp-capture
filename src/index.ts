import fs from 'node:fs/promises';
import path from 'node:path';
import dayjs from 'dayjs';
import qrcode from 'qrcode-terminal';
import { Client, LocalAuth, type Chat } from 'whatsapp-web.js';
import { parseArgs } from './cli';
import * as logger from './logger';
import {
  normalizePhone,
  resolvePhoneNumber,
  formatPhoneForExcel,
  isDirectChat,
  resolveContactName,
  messageInWindow,
  buildMessageRow,
  buildContactRows,
  type ContactLike,
  type MessageLike
} from './domain';
import { writeWorkbook } from './excel';

function createOutputFilename(outDir: string): string {
  const stamp = dayjs().format('YYYY-MM-DD_HH-mm');
  return path.join(outDir, `whatsapp_export_${stamp}.xlsx`);
}

async function waitForReady(client: Client): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    client.on('qr', (qr: string) => {
      logger.section('Autenticacao QR');
      logger.info('Escaneie o QR Code abaixo no WhatsApp:');
      qrcode.generate(qr, { small: true });
    });

    client.on('ready', () => {
      logger.success('Cliente conectado com sucesso.');
      resolve();
    });

    client.on('auth_failure', (msg: string) => {
      reject(new Error(`Falha de autenticacao: ${msg}`));
    });

    client.on('disconnected', (reason: string) => {
      logger.warn(`Cliente desconectado: ${reason}`);
    });

    void client.initialize();
  });
}

async function collectDataset(client: Client, days: number, maxPerChat: number) {
  const cutoffUnix = dayjs().subtract(days, 'day').unix();
  const chats = await client.getChats();
  const directChats = chats.filter((chat) => isDirectChat(chat));

  logger.section('Coleta de Conversas');
  logger.kv({
    'Conversas totais': chats.length,
    'Conversas diretas consideradas': directChats.length,
    'Janela de dias': days,
    'Limite por conversa': Number.isFinite(maxPerChat) ? maxPerChat : 'sem limite'
  });

  const messages = [] as ReturnType<typeof buildMessageRow>[];
  let totalRead = 0;
  let totalInWindow = 0;
  let totalWithoutText = 0;

  for (let i = 0; i < directChats.length; i += 1) {
    const chat = directChats[i] as Chat;
    const chatLabel = chat.name || chat.id?._serialized || `chat-${i + 1}`;

    let contact: ContactLike | null;
    try {
      contact = (await chat.getContact()) as ContactLike;
    } catch {
      contact = null;
    }

    const contactName = resolveContactName(chat, contact);
    const rawPhoneNumber = resolvePhoneNumber(chat, contact) || normalizePhone(chat.id?._serialized);
    const phoneNumber = formatPhoneForExcel(rawPhoneNumber);

    let history: MessageLike[] = [];
    try {
      history = (await chat.fetchMessages({ limit: maxPerChat })) as MessageLike[];
    } catch (error) {
      const err = error as Error;
      logger.warn(`Falha ao ler mensagens de ${chatLabel}: ${err.message}`);
      continue;
    }

    const oldestTimestamp = history.reduce((min, msg) => Math.min(min, msg.timestamp), Number.POSITIVE_INFINITY);
    if (
      Number.isFinite(maxPerChat) &&
      history.length >= maxPerChat &&
      Number.isFinite(oldestTimestamp) &&
      oldestTimestamp > cutoffUnix
    ) {
      logger.warn(
        `${chatLabel}: limite max-per-chat (${maxPerChat}) atingido antes da janela de ${days} dias; pode haver mensagens faltando.`
      );
    }

    let inWindowCount = 0;
    let exportedCount = 0;
    let withoutTextCount = 0;
    totalRead += history.length;

    for (const msg of history) {
      if (!messageInWindow(msg.timestamp, cutoffUnix)) {
        continue;
      }
      inWindowCount += 1;

      const row = buildMessageRow({ chat, contactName, phoneNumber, msg });
      if (row) {
        messages.push(row);
        exportedCount += 1;
      } else {
        withoutTextCount += 1;
      }
    }

    totalInWindow += inWindowCount;
    totalWithoutText += withoutTextCount;
    logger.chatProgress({
      current: i + 1,
      total: directChats.length,
      label: chatLabel,
      loaded: history.length,
      inWindow: inWindowCount,
      exported: exportedCount,
      withoutText: withoutTextCount
    });
  }

  const cleanMessages = messages.filter((value): value is NonNullable<typeof value> => Boolean(value));
  cleanMessages.sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime());
  const contacts = buildContactRows(cleanMessages);

  logger.section('Resumo da Coleta');
  logger.kv({
    'Mensagens lidas': totalRead,
    'Mensagens na janela': totalInWindow,
    'Mensagens sem texto': totalWithoutText,
    'Mensagens exportadas': cleanMessages.length,
    'Contatos consolidados': contacts.length
  });

  return { contacts, messages: cleanMessages };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  await fs.mkdir(args.out, { recursive: true });

  const puppeteerOptions: {
    headless: boolean;
    args: string[];
    executablePath?: string;
  } = {
    headless: args.headless,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  };

  if (process.env.PUPPETEER_EXECUTABLE_PATH) {
    puppeteerOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
  }

  const client = new Client({
    authStrategy: new LocalAuth({ clientId: args.session }),
    puppeteer: puppeteerOptions
  });

  try {
    logger.section('Inicializacao');
    logger.info('Iniciando cliente WhatsApp...');
    logger.kv({
      sessao: args.session,
      headless: args.headless,
      out: args.out
    });
    await waitForReady(client);

    logger.info(`Buscando mensagens dos ultimos ${args.days} dias...`);
    const { contacts, messages } = await collectDataset(client, args.days, args.maxPerChat);

    const filePath = createOutputFilename(args.out);
    logger.section('Geracao do Excel');
    logger.info('Gerando planilha...');
    await writeWorkbook(filePath, contacts, messages);

    logger.section('Concluido');
    logger.success('Exportacao concluida com sucesso.');
    logger.kv({
      contatos: contacts.length,
      mensagens: messages.length,
      arquivo: filePath
    });
  } finally {
    try {
      await client.destroy();
    } catch {
      // Ignore shutdown errors when startup failed before session was fully initialized.
    }
  }
}

void main().catch((error: unknown) => {
  const err = error as Error;
  logger.error(err.message);
  process.exitCode = 1;
});
