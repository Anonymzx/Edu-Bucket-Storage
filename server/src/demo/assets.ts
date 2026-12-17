import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import ExcelJS from 'exceljs';
import jpeg from 'jpeg-js';
import { config } from '../config.js';
import type { DemoFileDefinition } from './demo-data.js';
import { DEMO_FILES } from './demo-data.js';

export const DEMO_ASSETS_DIR = config.local.demoAssetsDir;

function buildPdf(def: DemoFileDefinition): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 56, info: { Title: `DEMO - ${def.title}`, Author: 'EDU CLOUD STORAGE' } });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.rect(0, 0, 595.28, 118).fill('#0f766e');
    doc.fillColor('#ccfbf1').fontSize(11).text('EDU CLOUD STORAGE  •  DATA DEMO', 56, 36);
    doc.fillColor('#ffffff').fontSize(24).text(def.title, 56, 58, { width: 483 });
    doc.moveDown(3);
    doc.fillColor('#0f172a').fontSize(13).text('Informasi Dokumen', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(11).fillColor('#334155');
    doc.text(`Nama file   : ${def.fileName}`);
    doc.text(`Bucket      : ${def.bucket}`);
    doc.text(`Folder      : ${def.folder}`);
    doc.text('Label       : DEMO — data pengujian, bukan dokumen resmi');
    doc.moveDown(1.2);
    doc.fillColor('#0f172a').fontSize(13).text('Ringkasan', { underline: true });
    doc.moveDown(0.5);
    doc.fillColor('#334155').fontSize(11).text(def.detail, { align: 'justify', lineGap: 3 });
    doc.moveDown(1.4);
    doc.roundedRect(56, doc.y, 483, 58, 8).fillAndStroke('#f0fdfa', '#99f6e4');
    doc.fillColor('#0f766e').fontSize(10).text(
      'Dokumen ini dibuat otomatis sebagai data demo untuk pengujian aplikasi EDU CLOUD STORAGE. Seluruh isi bersifat fiktif.',
      72,
      doc.y + 16,
      { width: 451 },
    );
    doc.fillColor('#94a3b8').fontSize(9).text('EDU CLOUD STORAGE — Cloud Bucket Storage untuk Institusi Pendidikan', 56, 770, {
      align: 'center',
      width: 483,
    });
    doc.end();
  });
}

function buildDocx(def: DemoFileDefinition): Promise<Buffer> {
  const document = new Document({
    creator: 'EDU CLOUD STORAGE',
    title: `DEMO - ${def.title}`,
    sections: [
      {
        children: [
          new Paragraph({ text: 'EDU CLOUD STORAGE • DATA DEMO', heading: HeadingLevel.HEADING_2 }),
          new Paragraph({ text: def.title, heading: HeadingLevel.HEADING_1 }),
          new Paragraph({
            children: [new TextRun({ text: 'Label DEMO: dokumen ini adalah data pengujian dan bukan dokumen resmi.', bold: true })],
            spacing: { after: 200 },
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              ['Nama file', def.fileName],
              ['Bucket', def.bucket],
              ['Folder', def.folder],
              ['Jenis', def.type.toUpperCase()],
            ].map(
              ([label, value]) =>
                new TableRow({
                  children: [
                    new TableCell({ children: [new Paragraph({ children: [new TextRun({ text: label, bold: true })] })] }),
                    new TableCell({ children: [new Paragraph(value)] }),
                  ],
                }),
            ),
          }),
          new Paragraph({ text: 'Ringkasan', heading: HeadingLevel.HEADING_2, spacing: { before: 300 } }),
          new Paragraph({ text: def.detail, spacing: { after: 160 } }),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            children: [
              new TextRun({
                text: 'Dokumen demo dibuat otomatis untuk pengujian EDU CLOUD STORAGE. Isi dokumen bersifat fiktif.',
                italics: true,
                color: '0F766E',
              }),
            ],
          }),
        ],
      },
    ],
  });
  return Packer.toBuffer(document);
}

async function buildXlsx(def: DemoFileDefinition): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'EDU CLOUD STORAGE';
  workbook.title = `DEMO - ${def.title}`;
  const sheet = workbook.addWorksheet('Data Demo');

  sheet.columns = [
    { header: 'No', key: 'no', width: 8 },
    { header: 'Komponen', key: 'component', width: 34 },
    { header: 'Keterangan', key: 'note', width: 58 },
  ];
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };

  sheet.addRow({ no: 'DEMO', component: def.title, note: 'Data pengujian — bukan data resmi' });
  sheet.addRow({ no: 1, component: 'Nama file', note: def.fileName });
  sheet.addRow({ no: 2, component: 'Bucket', note: def.bucket });
  sheet.addRow({ no: 3, component: 'Folder', note: def.folder });
  sheet.addRow({ no: 4, component: 'Ringkasan', note: def.detail });

  if (def.fileName.includes('Nilai')) {
    sheet.addRow({});
    sheet.addRow({ no: 'NIM', component: 'Nama Mahasiswa', note: 'Nilai Akhir' });
    [
      ['2401001', 'Ayu Lestari', 92],
      ['2401002', 'Bima Pratama', 85],
      ['2401003', 'Citra Maharani', 88],
      ['2401004', 'Dimas Saputra', 79],
      ['2401005', 'Eka Wulandari', 90],
    ].forEach((row) => sheet.addRow({ no: row[0], component: row[1], note: row[2] }));
  }

  if (def.fileName.includes('Keuangan')) {
    sheet.addRow({});
    sheet.addRow({ no: 'Kode', component: 'Uraian', note: 'Nominal (Rp)' });
    [
      ['DEMO-01', 'Konsumsi kegiatan akademik', 2500000],
      ['DEMO-02', 'Honor narasumber', 4000000],
      ['DEMO-03', 'ATK dan cetak dokumen', 750000],
    ].forEach((row) => sheet.addRow({ no: row[0], component: row[1], note: row[2] }));
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function buildJpg(def: DemoFileDefinition): Buffer {
  const width = 1000;
  const height = 620;
  const data = Buffer.alloc(width * height * 4);
  const glyphs: Record<string, string[]> = {
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const blend = y / height;
      data[index] = Math.round(15 + blend * 10);
      data[index + 1] = Math.round(118 - blend * 32);
      data[index + 2] = Math.round(110 - blend * 25);
      data[index + 3] = 255;
    }
  }

  // Bingkai dokumen
  const drawRect = (x0: number, y0: number, w: number, h: number, rgb: [number, number, number]) => {
    for (let y = y0; y < y0 + h && y < height; y += 1) {
      for (let x = x0; x < x0 + w && x < width; x += 1) {
        if (x < 0 || y < 0) continue;
        const i = (y * width + x) * 4;
        data[i] = rgb[0];
        data[i + 1] = rgb[1];
        data[i + 2] = rgb[2];
        data[i + 3] = 255;
      }
    }
  };

  drawRect(90, 110, 820, 400, [248, 250, 252]);
  drawRect(90, 110, 820, 16, [204, 251, 241]);

  // Teks piksel "DEMO"
  const scale = 18;
  const word = 'DEMO';
  const totalWidth = word.length * 5 * scale + (word.length - 1) * scale;
  let cursorX = Math.round((width - totalWidth) / 2);
  const cursorY = 230;
  for (const char of word) {
    const glyph = glyphs[char];
    glyph.forEach((row, gy) => {
      row.split('').forEach((cell, gx) => {
        if (cell === '1') drawRect(cursorX + gx * scale, cursorY + gy * scale, scale - 1, scale - 1, [15, 118, 110]);
      });
    });
    cursorX += 6 * scale;
  }

  // Garis dekoratif di bawah judul
  drawRect(290, 390, 420, 8, [153, 246, 228]);
  drawRect(330, 420, 340, 8, [203, 213, 225]);
  drawRect(370, 450, 260, 8, [203, 213, 225]);

  const jpegImage = jpeg.encode({ width, height, data }, 88);
  void def;
  return Buffer.from(jpegImage.data);
}

export async function buildDemoAsset(def: DemoFileDefinition): Promise<Buffer> {
  switch (def.type) {
    case 'pdf':
      return buildPdf(def);
    case 'docx':
      return buildDocx(def);
    case 'xlsx':
      return buildXlsx(def);
    case 'jpg':
      return buildJpg(def);
  }
}

/** Membuat aset demo yang belum ada di server/demo-assets. */
export async function ensureDemoAssets(force = false): Promise<void> {
  await fsp.mkdir(DEMO_ASSETS_DIR, { recursive: true });
  for (const def of DEMO_FILES) {
    const target = path.join(DEMO_ASSETS_DIR, def.fileName);
    if (!force && fs.existsSync(target) && fs.statSync(target).size > 0) continue;
    const buffer = await buildDemoAsset(def);
    await fsp.writeFile(target, buffer);
  }
}

export async function readDemoAsset(fileName: string): Promise<Buffer> {
  return fsp.readFile(path.join(DEMO_ASSETS_DIR, fileName));
}
