"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const promises_1 = __importDefault(require("node:fs/promises"));
const node_path_1 = __importDefault(require("node:path"));
const dayjs_1 = __importDefault(require("dayjs"));
const qrcode_terminal_1 = __importDefault(require("qrcode-terminal"));
const whatsapp_web_js_1 = require("whatsapp-web.js");
const cli_1 = require("./cli");
const logger = __importStar(require("./logger"));
const domain_1 = require("./domain");
const excel_1 = require("./excel");
function createOutputFilename(outDir) {
    const stamp = (0, dayjs_1.default)().format('YYYY-MM-DD_HH-mm');
    return node_path_1.default.join(outDir, `whatsapp_export_${stamp}.xlsx`);
}
async function waitForReady(client) {
    await new Promise((resolve, reject) => {
        client.on('qr', (qr) => {
            logger.section('Autenticacao QR');
            logger.info('Escaneie o QR Code abaixo no WhatsApp:');
            qrcode_terminal_1.default.generate(qr, { small: true });
        });
        client.on('ready', () => {
            logger.success('Cliente conectado com sucesso.');
            resolve();
        });
        client.on('auth_failure', (msg) => {
            reject(new Error(`Falha de autenticacao: ${msg}`));
        });
        client.on('disconnected', (reason) => {
            logger.warn(`Cliente desconectado: ${reason}`);
        });
        void client.initialize();
    });
}
async function collectDataset(client, days, maxPerChat) {
    const cutoffUnix = (0, dayjs_1.default)().subtract(days, 'day').unix();
    const chats = await client.getChats();
    const directChats = chats.filter((chat) => (0, domain_1.isDirectChat)(chat));
    logger.section('Coleta de Conversas');
    logger.kv({
        'Conversas totais': chats.length,
        'Conversas diretas consideradas': directChats.length,
        'Janela de dias': days,
        'Limite por conversa': Number.isFinite(maxPerChat) ? maxPerChat : 'sem limite'
    });
    const messages = [];
    let totalRead = 0;
    let totalInWindow = 0;
    let totalWithoutText = 0;
    for (let i = 0; i < directChats.length; i += 1) {
        const chat = directChats[i];
        const chatLabel = chat.name || chat.id?._serialized || `chat-${i + 1}`;
        let contact;
        try {
            contact = (await chat.getContact());
        }
        catch {
            contact = null;
        }
        const contactName = (0, domain_1.resolveContactName)(chat, contact);
        const rawPhoneNumber = (0, domain_1.resolvePhoneNumber)(chat, contact) || (0, domain_1.normalizePhone)(chat.id?._serialized);
        const phoneNumber = (0, domain_1.formatPhoneForExcel)(rawPhoneNumber);
        let history = [];
        try {
            history = (await chat.fetchMessages({ limit: maxPerChat }));
        }
        catch (error) {
            const err = error;
            logger.warn(`Falha ao ler mensagens de ${chatLabel}: ${err.message}`);
            continue;
        }
        const oldestTimestamp = history.reduce((min, msg) => Math.min(min, msg.timestamp), Number.POSITIVE_INFINITY);
        if (Number.isFinite(maxPerChat) &&
            history.length >= maxPerChat &&
            Number.isFinite(oldestTimestamp) &&
            oldestTimestamp > cutoffUnix) {
            logger.warn(`${chatLabel}: limite max-per-chat (${maxPerChat}) atingido antes da janela de ${days} dias; pode haver mensagens faltando.`);
        }
        let inWindowCount = 0;
        let exportedCount = 0;
        let withoutTextCount = 0;
        totalRead += history.length;
        for (const msg of history) {
            if (!(0, domain_1.messageInWindow)(msg.timestamp, cutoffUnix)) {
                continue;
            }
            inWindowCount += 1;
            const row = (0, domain_1.buildMessageRow)({ chat, contactName, phoneNumber, msg });
            if (row) {
                messages.push(row);
                exportedCount += 1;
            }
            else {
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
    const cleanMessages = messages.filter((value) => Boolean(value));
    cleanMessages.sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime());
    const contacts = (0, domain_1.buildContactRows)(cleanMessages);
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
async function main() {
    const args = (0, cli_1.parseArgs)(process.argv.slice(2));
    await promises_1.default.mkdir(args.out, { recursive: true });
    const puppeteerOptions = {
        headless: args.headless,
        args: ['--no-sandbox', '--disable-setuid-sandbox']
    };
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
        puppeteerOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH;
    }
    const client = new whatsapp_web_js_1.Client({
        authStrategy: new whatsapp_web_js_1.LocalAuth({ clientId: args.session }),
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
        await (0, excel_1.writeWorkbook)(filePath, contacts, messages);
        logger.section('Concluido');
        logger.success('Exportacao concluida com sucesso.');
        logger.kv({
            contatos: contacts.length,
            mensagens: messages.length,
            arquivo: filePath
        });
    }
    finally {
        try {
            await client.destroy();
        }
        catch {
            // Ignore shutdown errors when startup failed before session was fully initialized.
        }
    }
}
void main().catch((error) => {
    const err = error;
    logger.error(err.message);
    process.exitCode = 1;
});
