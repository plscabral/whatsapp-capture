"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.parseArgs = parseArgs;
const node_path_1 = __importDefault(require("node:path"));
function parseBoolean(value) {
    if (value === true || value === 'true' || value === '1')
        return true;
    if (value === false || value === 'false' || value === '0')
        return false;
    return null;
}
function parseArgs(argv) {
    const defaults = {
        days: 15,
        out: './output',
        headless: true,
        maxPerChat: Number.POSITIVE_INFINITY,
        session: 'default'
    };
    const result = { ...defaults };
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
            }
            else {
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
    result.out = node_path_1.default.resolve(result.out);
    return result;
}
