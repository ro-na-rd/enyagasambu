/* Minimal DOCX generator using only Node.js built-ins (zlib for ZIP).
   Produces a valid .docx package with a branded header, title, sections,
   tables, and blank lines. */

const { getOrgDetails, readJpegSize } = require('./branding');

const EMU_PER_POINT = 12700;

function escapeXml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function textRun(text, { bold = false, size = 20, color = '000000', italic = false } = {}) {
  const rPr = [];
  if (bold) rPr.push('<b/>');
  if (italic) rPr.push('<i/>');
  rPr.push(`<sz w:val="${size * 2}"/>`);
  rPr.push(`<color w:val="${color}"/>`);
  const rPrXml = rPr.length ? `<w:rPr>${rPr.join('')}</w:rPr>` : '';
  return `<w:r>${rPrXml}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
}

function paragraph(runs, { heading = false, level = 1, before = 0, after = 0, align = '', bottomBorder = false } = {}) {
  const pStyle = heading ? `<w:pStyle w:val="Heading${level}"/>` : '';
  const alignXml = align ? `<w:jc w:val="${align}"/>` : '';
  const beforeXml = before ? `<w:spacing w:before="${before}"/>` : '';
  const afterXml = after ? `<w:spacing w:after="${after}"/>` : '';
  const borderXml = bottomBorder
    ? '<w:pBdr><w:bottom w:val="single" w:sz="6" w:space="4" w:color="C6CBD6"/></w:pBdr>'
    : '';
  const pPr = `<w:pPr>${pStyle}${alignXml}${beforeXml}${afterXml}${borderXml}</w:pPr>`;
  const runsXml = Array.isArray(runs) ? runs.join('') : runs;
  return `<w:p>${pPr}${runsXml}</w:p>`;
}

function imageParagraph({ relId, widthEmu, heightEmu }) {
  const drawing =
    `<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">` +
    `<wp:extent cx="${widthEmu}" cy="${heightEmu}"/>` +
    '<wp:effectExtent l="0" t="0" r="0" b="0"/>' +
    '<wp:docPr id="1" name="E-Nyagasambu logo"/>' +
    '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
    '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
    '<pic:pic>' +
    '<pic:nvPicPr><pic:cNvPr id="1" name="e-nyagasambu-logo.jpg"/><pic:cNvPicPr/></pic:nvPicPr>' +
    `<pic:blipFill><a:blip r:embed="${relId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${widthEmu}" cy="${heightEmu}"/></a:xfrm>` +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
    '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing>';
  return `<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:after="120"/></w:pPr><w:r>${drawing}</w:r></w:p>`;
}

function tableCell(text, { bold = false, width = 32, shade = false } = {}) {
  const shadeXml = shade ? '<w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/>' : '';
  const borders = '<w:tcBorders><w:top w:val="single" w:sz="4" w:color="E5E7EB"/><w:bottom w:val="single" w:sz="4" w:color="E5E7EB"/><w:left w:val="nil"/><w:right w:val="nil"/></w:tcBorders>';
  const pPr = `<w:pPr><w:shd w:val="clear" w:color="auto" w:fill="F3F4F6"/></w:pPr>`;
  const runs = String(text)
    .split('\n')
    .map((line, index) => `${index ? '<w:r><w:br/></w:r>' : ''}${textRun(line, { bold, size: 20 })}`)
    .join('');
  const inner = shade ? `<w:p>${pPr}${runs}</w:p>` : `<w:p>${runs}</w:p>`;
  return `<w:tc>${borders}${shadeXml}<w:tcW w:w="${width * 100}" w:type="dxa"/><w:vAlign w:val="center"/>${inner}</w:tc>`;
}

function table(rows, { labelWidth = 32, valueWidth = 68 } = {}) {
  const rowXml = rows.map(([k, v]) => {
    return `<w:tr>${tableCell(k, { bold: true, width: labelWidth, shade: true })}${tableCell(v, { width: valueWidth })}</w:tr>`;
  }).join('');
  return `<w:tbl><w:tblPr><w:tblW w:w="100%" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4" w:color="E5E7EB"/><w:left w:val="single" w:sz="4" w:color="E5E7EB"/><w:bottom w:val="single" w:sz="4" w:color="E5E7EB"/><w:right w:val="single" w:sz="4" w:color="E5E7EB"/><w:insideH w:val="single" w:sz="4" w:color="E5E7EB"/><w:insideV w:val="single" w:sz="4" w:color="E5E7EB"/></w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="${labelWidth * 100}"/><w:gridCol w:w="${valueWidth * 100}"/></w:tblGrid>${rowXml}</w:tbl>`;
}

function blankLine() {
  return `<w:p><w:pPr><w:spacing w:before="200" w:after="0"/><w:pbdr><w:bottom w:val="single" w:sz="4" w:space="1" w:color="9CA3AF"/></w:pbdr></w:pPr><w:r><w:t xml:space="preserve"></w:t></w:r></w:p>`;
}

function buildDocx({ reference, sections, org, logo }) {
  const brand = org || getOrgDetails();
  const logoSize = logo ? readJpegSize(logo) : null;
  const stamp = new Date().toISOString().slice(0, 10);

  const bodyParts = [];
  if (logoSize) {
    const heightEmu = Math.round(70 * EMU_PER_POINT);
    const widthEmu = Math.round((logoSize.width / logoSize.height) * heightEmu);
    bodyParts.push(imageParagraph({ relId: 'rIdImg1', widthEmu, heightEmu }));
  }
  bodyParts.push(paragraph(textRun(brand.name, { bold: true, size: 34, color: '0F1E42' }), { align: 'center', after: 40 }));
  if (brand.tagline) {
    bodyParts.push(paragraph(textRun(brand.tagline, { size: 18, color: '5C6478' }), { align: 'center', after: 40 }));
  }
  bodyParts.push(paragraph(
    textRun(`Tel: ${brand.phone}   |   Email: ${brand.email}`, { size: 18, color: '5C6478' }),
    { align: 'center', after: 200, bottomBorder: true }
  ));
  bodyParts.push(paragraph(textRun('TAX ADVISORY REQUEST', { bold: true, size: 28, color: '0F1E42' }), { after: 80 }));
  bodyParts.push(paragraph(textRun(`Reference: ${reference}`, { color: '5C6478', size: 20 }), { after: 60 }));
  bodyParts.push(paragraph(textRun(`Issued: ${stamp}`, { color: '5C6478', size: 20 }), { after: 240 }));

  sections.forEach((s) => {
    bodyParts.push(paragraph(textRun(s.title, { bold: true, size: 24, color: '1D4ED8' }), { heading: true, level: 2, before: 280, after: 100 }));
    bodyParts.push(table(s.rows));
    if (s.blankLines) {
      for (let i = 0; i < s.blankLines; i++) {
        bodyParts.push(blankLine());
      }
    }
    bodyParts.push(paragraph('', { after: 150 }));
  });

  bodyParts.push(paragraph(
    textRun(`This document is the property of ${brand.name}.`, { size: 16, color: '5C6478', italic: true }),
    { align: 'center', before: 240, after: 0, bottomBorder: false }
  ));

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
  <w:body>
    ${bodyParts.join('')}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1247" w:right="1247" w:bottom="1247" w:left="1247" w:header="720" w:footer="720" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;

  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${logoSize ? '  <Relationship Id="rIdImg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/image1.jpeg"/>' : ''}
</Relationships>`;

  const coreProps = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/">
  <dc:title>${escapeXml(`${brand.name} Tax Advisory Request ${reference}`)}</dc:title>
  <dc:creator>${escapeXml(brand.name)}</dc:creator>
</cp:coreProperties>`;

  const files = {
    '[Content_Types].xml': contentTypes,
    '_rels/.rels': rels,
    'word/_rels/document.xml.rels': docRels,
    'word/document.xml': documentXml,
    'docProps/core.xml': coreProps,
  };
  if (logoSize) files['word/media/image1.jpeg'] = logo;

  // Build ZIP with proper offsets
  let offset = 0;
  const localParts = [];
  const centralParts = [];
  let count = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const entry = buildZipEntry(name, data, offset);
    localParts.push(entry.local);
    centralParts.push(entry.central);
    offset += entry.localSize;
    count++;
  }
  const centralDirOffset = offset; // start of central directory
  const centralDir = Buffer.concat(centralParts);
  offset += centralDir.length;
  const eocd = buildEocd(count, centralDir.length, centralDirOffset);

  return Buffer.concat([Buffer.concat(localParts), centralDir, eocd]);
}

function buildZipEntry(name, data, offset) {
  const nameBuf = Buffer.from(name, 'utf8');
  const flags = 0x0800; // UTF-8 names (no data descriptor)
  const method = 0; // stored (no compression) for simplicity
  const modifiedTime = 0;
  const modifiedDate = 33; // 1980-01-01 in DOS date format
  const crc32 = crc32Buf(data);
  const compressedSize = data.length;
  const uncompressedSize = data.length;

  const localHeader = Buffer.alloc(30 + nameBuf.length);
  localHeader.writeUInt32LE(0x04034b50, 0); // signature
  localHeader.writeUInt16LE(20, 4); // version needed
  localHeader.writeUInt16LE(flags, 6); // general purpose flag
  localHeader.writeUInt16LE(method, 8); // compression method
  localHeader.writeUInt16LE(modifiedTime, 10);
  localHeader.writeUInt16LE(modifiedDate, 12);
  localHeader.writeUInt32LE(crc32, 14);
  localHeader.writeUInt32LE(compressedSize, 18);
  localHeader.writeUInt32LE(uncompressedSize, 22);
  localHeader.writeUInt16LE(nameBuf.length, 26);
  localHeader.writeUInt16LE(0, 28); // extra field length
  nameBuf.copy(localHeader, 30);

  const centralHeader = Buffer.alloc(46 + nameBuf.length);
  centralHeader.writeUInt32LE(0x02014b50, 0);
  centralHeader.writeUInt16LE(20, 4);
  centralHeader.writeUInt16LE(20, 6);
  centralHeader.writeUInt16LE(flags, 8);
  centralHeader.writeUInt16LE(method, 10);
  centralHeader.writeUInt16LE(modifiedTime, 12);
  centralHeader.writeUInt16LE(modifiedDate, 14);
  centralHeader.writeUInt32LE(crc32, 16);
  centralHeader.writeUInt32LE(compressedSize, 20);
  centralHeader.writeUInt32LE(uncompressedSize, 24);
  centralHeader.writeUInt16LE(nameBuf.length, 28);
  centralHeader.writeUInt16LE(0, 30); // extra
  centralHeader.writeUInt16LE(0, 32); // comment
  centralHeader.writeUInt16LE(0, 34); // disk start
  centralHeader.writeUInt16LE(0, 36); // internal attr
  centralHeader.writeUInt32LE(0x20, 38); // external attr (normal file)
  centralHeader.writeUInt32LE(offset, 42); // relative offset of local header
  nameBuf.copy(centralHeader, 46);

  return {
    local: Buffer.concat([localHeader, data]),
    central: centralHeader,
    dataSize: data.length,
    localSize: 30 + nameBuf.length + data.length,
  };
}

function crc32Buf(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xEDB88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function buildEocd(count, cdSize, cdOffset) {
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(count, 8);
  eocd.writeUInt16LE(count, 10);
  eocd.writeUInt32LE(cdSize, 12);
  eocd.writeUInt32LE(cdOffset, 16);
  eocd.writeUInt16LE(0, 20);
  return eocd;
}

module.exports = { buildDocx };
