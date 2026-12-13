/**
 * Generates a valid, standards-compliant PDF 1.4 document buffer in pure JS
 * so seeded academic materials preview and download as real PDFs.
 */
function escapePdfText(str) {
  return String(str)
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

export function generateStudyPdf({ title, subject, unit, category, lines }) {
  const safeLines = [
    `STUDYVAULT ACADEMIC ARCHIVE`,
    `------------------------------------------------------------`,
    `Document: ${title}`,
    `Subject : ${subject}`,
    `Unit    : ${unit || 'All Units'}`,
    `Category: ${category}`,
    `------------------------------------------------------------`,
    '',
    ...lines,
  ];

  const streamLines = [
    'BT',
    '/F1 18 Tf',
    '50 760 Td',
    `(${escapePdfText(safeLines[0])}) Tj`,
    '/F1 11 Tf',
    '0 -22 Td',
  ];

  for (let i = 1; i < safeLines.length; i++) {
    const line = safeLines[i];
    if (i === 2) {
      streamLines.push('/F1 13 Tf');
    } else if (i === 7) {
      streamLines.push('/F1 11 Tf');
    }
    streamLines.push(`(${escapePdfText(line)}) Tj`);
    streamLines.push('0 -18 Td');
  }
  streamLines.push('ET');

  const streamContent = streamLines.join('\n');
  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(streamContent, 'utf8')} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
