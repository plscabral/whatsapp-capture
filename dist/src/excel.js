"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.writeWorkbook = writeWorkbook;
const exceljs_1 = __importDefault(require("exceljs"));
const HEADER_FILL = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF0F4C81' }
};
const HEADER_FONT = {
    name: 'Calibri',
    color: { argb: 'FFFFFFFF' },
    bold: true,
    size: 11
};
const BODY_FONT = {
    name: 'Calibri',
    color: { argb: 'FF1F2937' },
    size: 11
};
const ROW_STRIPE_FILL = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFF3F6FA' }
};
function styleHeaderRow(row) {
    row.height = 24;
    row.eachCell((cell) => {
        cell.fill = HEADER_FILL;
        cell.font = HEADER_FONT;
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
        cell.border = {
            top: { style: 'thin', color: { argb: 'FF0A345A' } },
            left: { style: 'thin', color: { argb: 'FF0A345A' } },
            bottom: { style: 'thin', color: { argb: 'FF0A345A' } },
            right: { style: 'thin', color: { argb: 'FF0A345A' } }
        };
    });
}
function styleBodyRows(worksheet, startRow, options = {}) {
    const { wrapMessageColumn = null, dateColumn = null } = options;
    for (let rowNumber = startRow; rowNumber <= worksheet.rowCount; rowNumber += 1) {
        const row = worksheet.getRow(rowNumber);
        row.height = 20;
        row.eachCell((cell, colNumber) => {
            cell.font = BODY_FONT;
            cell.alignment = {
                vertical: 'top',
                horizontal: 'left',
                wrapText: colNumber === wrapMessageColumn
            };
            cell.border = {
                top: { style: 'thin', color: { argb: 'FFD7DEE8' } },
                left: { style: 'thin', color: { argb: 'FFD7DEE8' } },
                bottom: { style: 'thin', color: { argb: 'FFD7DEE8' } },
                right: { style: 'thin', color: { argb: 'FFD7DEE8' } }
            };
        });
        if (dateColumn) {
            row.getCell(dateColumn).numFmt = 'dd/mm/yyyy hh:mm';
        }
        if (rowNumber % 2 === 0) {
            row.eachCell((cell) => {
                cell.fill = ROW_STRIPE_FILL;
            });
        }
    }
}
function setupContactsSheet(workbook, contacts) {
    const ws = workbook.addWorksheet('Contatos', {
        views: [{ state: 'frozen', ySplit: 1 }]
    });
    ws.columns = [
        { header: 'Nome', key: 'contactName', width: 30 },
        { header: 'Numero', key: 'phoneNumber', width: 20 },
        { header: 'Qtd Mensagens (15d)', key: 'count', width: 20 },
        { header: 'Primeira Msg (15d)', key: 'firstMessageAt', width: 22 },
        { header: 'Ultima Msg (15d)', key: 'lastMessageAt', width: 22 }
    ];
    contacts.forEach((row) => ws.addRow(row));
    ws.autoFilter = {
        from: 'A1',
        to: 'E1'
    };
    styleHeaderRow(ws.getRow(1));
    styleBodyRows(ws, 2, { dateColumn: 4 });
    for (let row = 2; row <= ws.rowCount; row += 1) {
        ws.getRow(row).getCell(5).numFmt = 'dd/mm/yyyy hh:mm';
    }
}
function setupMessagesSheet(workbook, messages) {
    const ws = workbook.addWorksheet('Mensagens', {
        views: [{ state: 'frozen', ySplit: 1 }]
    });
    ws.columns = [
        { header: 'Data/Hora', key: 'sentAt', width: 22 },
        { header: 'Nome', key: 'contactName', width: 30 },
        { header: 'Numero', key: 'phoneNumber', width: 20 },
        { header: 'Direcao', key: 'direction', width: 14 },
        { header: 'Mensagem', key: 'text', width: 80 }
    ];
    messages.forEach((row) => ws.addRow(row));
    ws.autoFilter = {
        from: 'A1',
        to: 'E1'
    };
    styleHeaderRow(ws.getRow(1));
    styleBodyRows(ws, 2, { dateColumn: 1, wrapMessageColumn: 5 });
    for (let row = 2; row <= ws.rowCount; row += 1) {
        const textLength = String(ws.getRow(row).getCell(5).value || '').length;
        ws.getRow(row).height = Math.max(20, Math.min(60, 18 + Math.ceil(textLength / 90) * 14));
    }
}
async function writeWorkbook(filePath, contacts, messages) {
    const workbook = new exceljs_1.default.Workbook();
    workbook.creator = 'WhatsApp Crawler';
    workbook.created = new Date();
    setupContactsSheet(workbook, contacts);
    setupMessagesSheet(workbook, messages);
    await workbook.xlsx.writeFile(filePath);
}
