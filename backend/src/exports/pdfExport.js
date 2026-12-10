/* Minimal PDF generator using only Node.js built-ins.
   Produces a valid PDF-1.4 document with a branded header, wrapped text,
   sections and page footers. */

const { getOrgDetails, readJpegSize } = require('./branding');

const PAGE_W = 595.28; // A4 width in points
const PAGE_H = 841.89; // A4 height in points
const MARGIN = 50;
const LABEL_W = 150;
const GAP = 10;
const VALUE_X = MARGIN + LABEL_W + GAP;
const VALUE_W = PAGE_W - MARGIN - VALUE_X;
const FOOTER_H = 36;
const BOTTOM = MARGIN + FOOTER_H;
const LOGO_H = 54;

const FONT_R = '/F1';
const FONT_B = '/F2';

const NAVY = [0.059, 0.118, 0.259];
const ORANGE = [0.91, 0.365, 0.016];
const GRAY = [0.36, 0.39, 0.45];

const pad = (n) => String(n).padStart(2, '0');

function escapePdfString(value) {
  return String(value)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
    .replace(/[\r\n]+/g, ' ');
}

function toLatin1(value) {
  return Buffer.from(String(value).replace(/[^\x00-\xFF]/g, '?'), 'latin1');
}

// Helvetica averages close to half an em per glyph; good enough for right
// aligning short footer lines without shipping font metrics.
function approxWidth(text, size) {
  return String(text).length * size * 0.5;
}

function wrapText(text, fontSize, width) {
  const maxChars = Math.max(8, Math.floor(width / (fontSize * 0.52)));
  const lines = [];
  for (const rawLine of String(text).split(/\r?\n/)) {
    const words = rawLine.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let line = '';
    for (const word of words) {
      if (!line) {
        line = word;
      } else if (`${line} ${word}`.length <= maxChars) {
        line += ` ${word}`;
      } else {
        lines.push(line);
        line = word;
      }
      while (line.length > maxChars) {
        lines.push(line.slice(0, maxChars));
        line = line.slice(maxChars);
      }
    }
    if (line) lines.push(line);
  }
  return lines.length ? lines : [''];
}

function buildPdf({ reference, sections, org, logo }) {
  const brand = org || getOrgDetails();
  const logoSize = logo ? readJpegSize(logo) : null;
  const pages = [];
  let ops = [];
  let y = PAGE_H - MARGIN;

  const drawText = (x, yy, text, font, size, color = [0, 0, 0]) => {
    ops.push('BT');
    ops.push(`${font} ${size} Tf`);
    ops.push(`${color[0]} ${color[1]} ${color[2]} rg`);
    ops.push(`1 0 0 1 ${x.toFixed(2)} ${yy.toFixed(2)} Tm`);
    ops.push(`(${escapePdfString(text)}) Tj`);
    ops.push('ET');
  };

  const drawTextRight = (text, yy, font, size, color = [0, 0, 0]) => {
    drawText(PAGE_W - MARGIN - approxWidth(text, size), yy, text, font, size, color);
  };

  const drawRule = (yy, color = [0.78, 0.8, 0.84]) => {
    ops.push(`${color[0]} ${color[1]} ${color[2]} RG 0.6 w`);
    ops.push(`${MARGIN} ${yy.toFixed(2)} m ${PAGE_W - MARGIN} ${yy.toFixed(2)} l S`);
  };

  const drawLogo = (x, bottom, width, height) => {
    ops.push('q');
    ops.push(`${width.toFixed(2)} 0 0 ${height.toFixed(2)} ${x.toFixed(2)} ${bottom.toFixed(2)} cm`);
    ops.push('/LogoImg Do');
    ops.push('Q');
  };

  const startPage = () => {
    ops = [];
    y = PAGE_H - MARGIN;
    if (pages.length > 0) {
      drawText(MARGIN, y - 2, brand.name, FONT_B, 10, NAVY);
      drawTextRight(reference, y - 2, FONT_R, 8.5, GRAY);
      y -= 10;
      drawRule(y);
      y -= 22;
    }
  };

  const flushPage = () => {
    pages.push(ops.join('\n'));
    startPage();
  };

  const ensureSpace = (height) => {
    if (y - height < BOTTOM) flushPage();
  };

  const headerBlock = () => {
    const logoWidth = logoSize ? (logoSize.width / logoSize.height) * LOGO_H : 0;
    const textX = logoSize ? MARGIN + logoWidth + 18 : MARGIN;
    if (logoSize) drawLogo(MARGIN, y - LOGO_H, logoWidth, LOGO_H);

    drawText(textX, y - 15, brand.name, FONT_B, 17, NAVY);
    if (brand.tagline) drawText(textX, y - 29, brand.tagline, FONT_R, 9, GRAY);
    drawText(textX, y - 42, `Tel: ${brand.phone}  |  Email: ${brand.email}`, FONT_R, 9, GRAY);
    y -= Math.max(LOGO_H, 48) + 16;
    drawRule(y);
    y -= 26;
  };

  const titleBlock = () => {
    drawText(MARGIN, y, 'Tax Advisory Request', FONT_B, 18, NAVY);
    y -= 20;
    drawText(MARGIN, y, `Reference: ${reference}`, FONT_R, 10, GRAY);
    const issued = `Issued: ${new Date().toISOString().slice(0, 10)}`;
    drawTextRight(issued, y, FONT_R, 9, GRAY);
    y -= 12;
    drawText(MARGIN, y, 'Prepared for the client named in this document', FONT_R, 9, ORANGE);
    y -= 24;
  };

  const drawRow = (labelText, valueText) => {
    const lines = wrapText(valueText, 10, VALUE_W);
    let first = true;
    for (const line of lines) {
      ensureSpace(14);
      if (first) {
        drawText(MARGIN, y, labelText, FONT_B, 9, [0.25, 0.28, 0.33]);
        first = false;
      }
      drawText(VALUE_X, y, line, FONT_R, 10, [0, 0, 0]);
      y -= 13;
    }
    y -= 3;
  };

  startPage();
  headerBlock();
  titleBlock();

  sections.forEach((section) => {
    ensureSpace(46);
    drawText(MARGIN, y, section.title, FONT_B, 12, [0.1, 0.15, 0.3]);
    y -= 6;
    drawRule(y, [0.72, 0.76, 0.84]);
    y -= 15;

    section.rows.forEach(([labelText, valueText]) => {
      drawRow(labelText, valueText);
    });

    if (section.blankLines) {
      for (let i = 0; i < section.blankLines; i++) {
        ensureSpace(20);
        drawRule(y, [0.78, 0.8, 0.84]);
        y -= 18;
      }
    }
    y -= 8;
  });

  // Keep the ops of the page in progress; flushPage() would start a new page.
  if (ops.length) pages.push(ops.join('\n'));
  if (!pages.length) pages.push('');

  const footer = (pageNumber) => {
    const lines = [
      `${brand.name}  |  Tel: ${brand.phone}  |  Email: ${brand.email}  |  ${brand.website}`,
      `Tax Advisory Request ${reference}  |  Page ${pageNumber} of ${pages.length}`,
      `This document is the property of ${brand.name}.`,
    ];
    const body = [
      `${MARGIN} ${MARGIN - 4} m ${PAGE_W - MARGIN} ${MARGIN - 4} l ${'0.78 0.8 0.84 RG'} 0.6 w S`,
    ];
    lines.forEach((text, index) => {
      body.push('BT');
      body.push(`${index === 0 ? FONT_B : FONT_R} ${index === 0 ? 8 : 7.5} Tf`);
      body.push(`${GRAY[0]} ${GRAY[1]} ${GRAY[2]} rg`);
      body.push(`1 0 0 1 ${MARGIN} ${MARGIN - 16 - index * 10} Tm`);
      body.push(`(${escapePdfString(text)}) Tj`);
      body.push('ET');
    });
    return body.join('\n');
  };

  // 1 Catalog, 2 Pages, 3 Helvetica, 4 Helvetica-Bold, optional 5 logo.
  const objects = [];
  objects[0] = { text: '<< /Type /Catalog /Pages 2 0 R >>' };
  objects[2] = { text: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>' };
  objects[3] = { text: '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>' };

  let contentStart = 5;
  if (logoSize) {
    objects[4] = {
      head:
        `<< /Type /XObject /Subtype /Image /Width ${logoSize.width} /Height ${logoSize.height} ` +
        `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.length} >>\nstream\n`,
      binary: logo,
      tail: '\nendstream',
    };
    contentStart = 6;
  }

  const xobject = logoSize ? ' /XObject << /LogoImg 5 0 R >>' : '';
  const kids = [];
  pages.forEach((content, index) => {
    const contentNum = contentStart + index * 2;
    const pageNum = contentNum + 1;
    const combined = `${content}\n${footer(index + 1)}`;
    objects[contentNum - 1] = {
      text: `<< /Length ${toLatin1(combined).length} >>\nstream\n${combined}\nendstream`,
    };
    kids.push(`${pageNum} 0 R`);
    objects[pageNum - 1] = {
      text:
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
        `/Resources << /ProcSet [/PDF /Text /ImageC] /Font << /F1 3 0 R /F2 4 0 R >>${xobject} >> ` +
        `/Contents ${contentNum} 0 R >>`,
    };
  });
  objects[1] = { text: `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${pages.length} >>` };

  const header = '%PDF-1.4\n';
  const parts = [toLatin1(header)];
  const offsets = [];
  let offset = toLatin1(header).length;

  for (let i = 0; i < objects.length; i++) {
    offsets.push(offset);
    const obj = objects[i];
    const prefix = toLatin1(`${i + 1} 0 obj\n`);
    parts.push(prefix);
    offset += prefix.length;
    if (obj.binary) {
      const head = toLatin1(obj.head);
      parts.push(head);
      offset += head.length;
      parts.push(obj.binary);
      offset += obj.binary.length;
      const tail = toLatin1(`${obj.tail}\nendobj\n`);
      parts.push(tail);
      offset += tail.length;
    } else {
      const body = toLatin1(`${obj.text}\nendobj\n`);
      parts.push(body);
      offset += body.length;
    }
  }

  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += '0000000000 65535 f \n';
  for (const objOffset of offsets) {
    xref += `${String(objOffset).padStart(10, '0')} 00000 n \n`;
  }
  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${offset}\n%%EOF\n`;
  parts.push(toLatin1(xref), toLatin1(trailer));

  return Buffer.concat(parts);
}

module.exports = { buildPdf };
