/**
 * AgroCalc 2.0 - Zero-dependency PDF 1.4 & Excel (.xls SpreadsheetML) Exporter
 * Generates valid downloadable .pdf and .xls files offline without external CDNs.
 */
(function (global) {
  'use strict';

  function sanitizePdfAscii(str) {
    // PDF Type1 Helvetica uses WinAnsi/ASCII; transliterate/strip non-Latin1 safely while keeping ASCII legible
    return String(str ?? '')
      .replace(/₹/g, 'Rs.')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function wrapLine(text, maxChars = 86) {
    const clean = sanitizePdfAscii(text);
    if (!clean) return [''];
    const words = clean.split(' ');
    const lines = [];
    let current = '';
    for (const w of words) {
      if ((current + ' ' + w).trim().length > maxChars) {
        if (current) lines.push(current);
        current = w.length > maxChars ? w.slice(0, maxChars) : w;
      } else {
        current = (current + ' ' + w).trim();
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function buildPdfBlob(title, subtitle, sections) {
    const pageLines = [];
    pageLines.push({ text: title || 'AgroCalc Report', bold: true, size: 15 });
    if (subtitle) pageLines.push({ text: subtitle, bold: false, size: 10 });
    pageLines.push({ text: 'Generated: ' + new Date().toLocaleString('en-IN'), bold: false, size: 9 });
    pageLines.push({ text: '------------------------------------------------------------------------------------', bold: false, size: 9 });

    for (const sec of sections || []) {
      if (sec.heading) {
        pageLines.push({ text: '', bold: false, size: 8 });
        pageLines.push({ text: sec.heading, bold: true, size: 12 });
      }
      for (const row of sec.rows || []) {
        const lineText = typeof row === 'string' ? row : `${row[0]}: ${row[1]}`;
        for (const wrapped of wrapLine(lineText, 86)) {
          pageLines.push({ text: wrapped, bold: false, size: 10 });
        }
      }
    }

    // Paginate at ~48 lines per A4 page
    const linesPerPage = 46;
    const pages = [];
    for (let i = 0; i < pageLines.length; i += linesPerPage) {
      pages.push(pageLines.slice(i, i + linesPerPage));
    }
    if (pages.length === 0) pages.push([{ text: 'AgroCalc Report', bold: true, size: 14 }]);

    const objects = [];
    const addObj = (body) => {
      objects.push(body);
      return objects.length;
    };

    const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
    const pagesPlaceholderId = addObj(''); // filled later

    const pageIds = [];
    for (const pLines of pages) {
      let stream = 'BT\n';
      let y = 790;
      for (const item of pLines) {
        const fontRef = item.bold ? '/F2' : '/F1';
        stream += `${fontRef} ${item.size} Tf\n`;
        stream += `1 0 0 1 44 ${y} Tm\n`;
        stream += `(${sanitizePdfAscii(item.text)}) Tj\n`;
        y -= item.size + 5;
      }
      stream += 'ET\n';

      const contentId = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
      const pageId = addObj(
        `<< /Type /Page /Parent ${pagesPlaceholderId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentId} 0 R >>`
      );
      pageIds.push(pageId);
    }

    objects[pagesPlaceholderId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
    const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesPlaceholderId} 0 R >>`);

    let pdf = '%PDF-1.4\n';
    const offsets = [0];
    for (let i = 0; i < objects.length; i++) {
      offsets.push(pdf.length);
      pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    }
    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objects.length + 1}\n`;
    pdf += '0000000000 65535 f \n';
    for (let i = 1; i <= objects.length; i++) {
      pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

    return new Blob([pdf], { type: 'application/pdf' });
  }

  function escapeXml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildExcelBlob(sheetName, headers, rows) {
    const safeSheet = escapeXml((sheetName || 'AgroCalc').slice(0, 31));
    const headerCells = headers
      .map((h) => `<Cell ss:StyleID="hdr"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`)
      .join('');
    const dataRows = rows
      .map((r) => {
        const cells = r
          .map((val) => {
            const raw = String(val ?? '');
            const isNum = typeof val === 'number' && Number.isFinite(val);
            const cleanText = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
            return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(isNum ? String(val) : cleanText)}</Data></Cell>`;
          })
          .join('');
        return `<Row>${cells}</Row>`;
      })
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="hdr">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#15803D" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="${safeSheet}">
    <Table>
      <Row>${headerCells}</Row>
      ${dataRows}
    </Table>
  </Worksheet>
</Workbook>`;

    return new Blob(['\ufeff', xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  function collectActiveToolReport(detail = document.getElementById('tool-view-content')) {
    if (!detail) return null;
    const isVisibleResult = (node) => {
      for (let element = node; element && element !== detail; element = element.parentElement) {
        if (element.hidden || element.dataset.resultValid === 'false' || global.getComputedStyle(element).display === 'none') return false;
      }
      return true;
    };
    const title = detail.querySelector('h3')?.textContent?.trim() || 'AgroCalc Calculation';
    const inputs = [];
    detail.querySelectorAll('.form-group').forEach((grp) => {
      const lbl = grp.querySelector('label')?.textContent?.replace(/:$/, '').trim();
      const inp = grp.querySelector('input, select, textarea');
      if (lbl && inp) {
        const val = inp.tagName === 'SELECT'
          ? (inp.options[inp.selectedIndex]?.textContent || inp.value)
          : inp.value;
        inputs.push([lbl, val]);
      }
    });

    const outputs = [];
    const hero = [...detail.querySelectorAll('.res-hero-main, .output-hero-val, .res-hero-val, #calc-result')]
      .find(isVisibleResult);
    const heroMain = hero?.textContent?.trim();
    const heroSub = hero?.parentElement.querySelector('.res-hero-sub, .output-hero-label')?.textContent?.trim();
    const usable = (value) => value && !/^(?:—+|--+|NaN|Infinity|undefined)$/i.test(value);
    if (usable(heroMain)) outputs.push([heroSub || 'Result', heroMain]);

    detail.querySelectorAll('.breakdown-table-row, .breakdown-item').forEach((row) => {
      if (!isVisibleResult(row)) return;
      const k = row.querySelector('.breakdown-row-label, .breakdown-label')?.textContent?.trim();
      const v = row.querySelector('.breakdown-row-val, .breakdown-val')?.textContent?.trim();
      if (k && usable(v)) outputs.push([k, v]);
    });

    return outputs.length ? { title, inputs, outputs } : null;
  }

  function exportActiveToolPDF() {
    const report = collectActiveToolReport();
    if (!report) return;
    const blob = buildPdfBlob(report.title, 'AgroCalc Calculation Report (https://agrocalcc.pages.dev)', [
      { heading: 'Inputs', rows: report.inputs },
      { heading: 'Results', rows: report.outputs }
    ]);
    const slug = (global.STATE?.currentTool || 'calculation').replace(/[^a-z0-9-_]/gi, '_');
    triggerDownload(blob, `${slug}_report.pdf`);
    global.AgroLegacy?.showToast('📄 PDF report downloaded!');
  }

  function exportActiveToolExcel() {
    const report = collectActiveToolReport();
    if (!report) return;
    const rows = [
      ...report.inputs.map(([k, v]) => ['Input', k, v]),
      ...report.outputs.map(([k, v]) => ['Result', k, v])
    ];
    const blob = buildExcelBlob('Calculation', ['Section', 'Field', 'Value'], rows);
    const slug = (global.STATE?.currentTool || 'calculation').replace(/[^a-z0-9-_]/gi, '_');
    triggerDownload(blob, `${slug}_report.xls`);
    global.AgroLegacy?.showToast('📊 Excel report downloaded!');
  }

  global.AgroExports = {
    buildPdfBlob,
    buildExcelBlob,
    triggerDownload,
    collectActiveToolReport,
    exportActiveToolPDF,
    exportActiveToolExcel
  };
})(window);
