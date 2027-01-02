/* QuestDojo RPG — worksheet files: a real .pdf and a real .docx, made in the browser with no library.
   PDF: every page is drawn on a canvas (same layout as the preview) and stored as one picture per page.
   Word: editable text in tables. Same approach as the Equamon worksheets (views-worksheet.js there).
   SheetFile.pdf(c, qs) / SheetFile.docx(c, qs) -> Promise<Blob> */
var SheetFile = (function () {
  'use strict';
  var ROWS = 17, FONT = '"IBM Plex Sans Thai","Noto Sans Thai",Tahoma,sans-serif', PT = 25.4 / 72;
  var SITE = 'questdojorpg.mathaday.app';
  var enc = function (s) { return new TextEncoder().encode(s); };
  var sym = function (q) { return Speed.opById[q.op].sym; };
  function chunks(list, n) { var r = []; for (var i = 0; i < list.length; i += n) r.push(list.slice(i, i + n)); return r; }

  // ---------- PDF (units on the canvas: mm) ----------
  function sheet() {
    var k = 200 / 25.4, c = document.createElement('canvas'); c.width = Math.round(210 * k); c.height = Math.round(297 * k);
    var g = c.getContext('2d'); g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, 210, 297); return { c: c, g: g };
  }
  // size in points; returns the width drawn
  function text(g, s, x, y, pt, o) {
    o = o || {}; var size = pt * PT, set = function () { g.font = (o.w || 400) + ' ' + size + 'px ' + FONT; };
    set(); while (o.max && g.measureText(s).width > o.max && size > 1.5) { size -= 0.1; set(); }
    g.textAlign = o.align || 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = o.color || '#111'; g.fillText(s, x, y); return g.measureText(s).width;
  }
  function line(g, x1, x2, y, w, color, dash) { g.lineWidth = w; g.strokeStyle = color; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x1, y); g.lineTo(x2, y); g.stroke(); g.setLineDash([]); }
  function foot(g, c, n, all) {
    line(g, 13, 197, 283.5, 0.2, '#bbb');
    text(g, c.foot, 13, 287.5, 8, { color: '#555', max: 95 });
    text(g, L('ชุด ', 'Set ') + sheetCode(c) + ' • ' + n + '/' + all + ' • ' + SITE, 197, 287.5, 8, { color: '#555', align: 'right' });
  }
  function blanks(g, items, x, y) {   // [label, length of the dotted line]
    items.forEach(function (it) { x += text(g, it[0], x, y, 11) + 1; if (it[1]) { line(g, x, x + it[1], y + 0.6, 0.3, '#333', [0.4, 0.7]); x += it[1] + 2; } });
  }
  function questionPage(c, page, first, no, total) {
    var s = sheet(), g = s.g, top = first ? 28 : 20, rowH = (281 - top) / ROWS, gap = c.cols === 4 ? 4 : 6, w = (184 - gap * (c.cols - 1)) / c.cols, pt = c.cols === 4 ? 12.5 : 16;
    text(g, sheetTitle(c), 13, 16.5, 14, { w: 700, max: 184 });
    if (first) {
      blanks(g, [[L('ชื่อ', 'Name'), 46], [L('ชั้น', 'Class'), 13], [L('เลขที่', 'No.'), 13]], 13, 24.5);
      blanks(g, [[L('คะแนน', 'Score'), 11], ['/' + total, 0], [' ' + L('เวลา', 'Time'), 13]], 139, 24.5);
    }
    g.font = '400 ' + pt * PT + 'px ' + FONT; var two = g.measureText('00').width, sp = c.cols === 4 ? 0.8 : 1.2;
    page.forEach(function (q, i) {
      var x = 13 + (i % c.cols) * (w + gap), end = x + w, y = top + (Math.floor(i / c.cols) + 0.5) * rowH, base = y + pt * PT * 0.35;
      text(g, no + i + 1 + '.', x + 7, base, 9, { align: 'right', color: '#555' }); x += 7 + sp;
      var num = function (n) { g.font = '400 ' + pt * PT + 'px ' + FONT; var nw = Math.max(two, g.measureText(n).width); text(g, String(n), x + nw, base, pt, { align: 'right' }); x += nw + sp; };
      num(q.x); x += text(g, sym(q), x, base, pt) + sp; num(q.y); x += text(g, '=', x, base, pt) + sp;
      line(g, x, Math.max(x + 8, end), y + 3, 0.3, '#333');
    });
    return s;
  }
  function keyPage(c, page, no, wide) {
    var s = sheet(), g = s.g, cols = wide ? 3 : 5, w = 184 / cols;
    text(g, L('เฉลย ', 'Answers: ') + sheetTitle(c), 13, 16.5, 14, { w: 700, max: 184 });
    page.forEach(function (q, i) {
      var x = 13 + (i % cols) * w, y = 23.5 + Math.floor(i / cols) * 5.15;
      x += text(g, no + i + 1 + '.', x, y, 7, { color: '#666' }) + 0.8; x += text(g, Speed.text(q) + ' = ', x, y, 8.5); text(g, String(q.ans), x, y, 8.5, { w: 700 });
    });
    return s;
  }
  function makers(c, qs) {
    var wide = sheetMaxCols(c) === 2, per = c.cols * ROWS, keyPer = wide ? 150 : 250;
    return chunks(qs, per).map(function (p, n) { return function () { return questionPage(c, p, n === 0, n * per, qs.length); }; })
      .concat(c.key ? chunks(qs, keyPer).map(function (p, n) { return function () { return keyPage(c, p, n * keyPer, wide); }; }) : []);
  }
  function jpeg(c) { return new Promise(function (ok, no) { c.toBlob(function (b) { b ? ok(b.arrayBuffer()) : no(new Error('canvas')); }, 'image/jpeg', 0.9); }); }
  async function pdf(c, qs) {
    try { await Promise.all([400, 700].map(function (w) { return document.fonts.load(w + ' 20px "IBM Plex Sans Thai"', 'กข12×'); })); } catch (e) { /* offline: the system font is used */ }
    var parts = [], at = [], size = 0, kids = [], n = 3, pages = makers(c, qs);
    var put = function (d) { var u = typeof d === 'string' ? enc(d) : d; parts.push(u); size += u.length; };
    var obj = function (id, list) { at[id] = size; put(id + ' 0 obj\n'); list.forEach(put); put('\nendobj\n'); };
    put('%PDF-1.4\n');
    for (var i = 0; i < pages.length; i++) {
      var s = pages[i](); foot(s.g, c, i + 1, pages.length);
      var jpg = new Uint8Array(await jpeg(s.c)), page = n++, img = n++, con = n++, draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
      kids.push(page + ' 0 R');
      obj(page, ['<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ' + img + ' 0 R>>>>/Contents ' + con + ' 0 R>>']);
      obj(img, ['<</Type/XObject/Subtype/Image/Width ' + s.c.width + '/Height ' + s.c.height + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>stream\n', jpg, '\nendstream']);
      obj(con, ['<</Length ' + draw.length + '>>stream\n' + draw + '\nendstream']);
      s.c.width = s.c.height = 0;   // phones run out of canvas memory otherwise
    }
    obj(1, ['<</Type/Catalog/Pages 2 0 R>>']);
    obj(2, ['<</Type/Pages/Count ' + kids.length + '/Kids[' + kids.join(' ') + ']>>']);
    var x = size, rows = ''; for (i = 1; i < n; i++) rows += String(at[i]).padStart(10, '0') + ' 00000 n \n';
    put('xref\n0 ' + n + '\n0000000000 65535 f \n' + rows + 'trailer\n<</Size ' + n + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }

  // ---------- zip (a .docx is a zip) ----------
  var CRC = []; for (var ci = 0; ci < 256; ci++) { var cv = ci; for (var ck = 0; ck < 8; ck++) cv = cv & 1 ? 0xEDB88320 ^ (cv >>> 1) : cv >>> 1; CRC[ci] = cv >>> 0; }
  async function deflate(d) {
    if (!window.CompressionStream) return null;
    try { return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); } catch (e) { return null; }   // older browser: stored as is
  }
  async function zip(files, type) {
    var out = [], dir = [], at = 0;
    for (var i = 0; i < files.length; i++) {
      var nm = enc(files[i][0]), d = enc(files[i][1]), crc = 0xFFFFFFFF;
      for (var j = 0; j < d.length; j++) crc = CRC[(crc ^ d[j]) & 255] ^ (crc >>> 8);
      crc = (crc ^ 0xFFFFFFFF) >>> 0;
      var small = await deflate(d), z = small || d;
      var head = function (central) {
        var v = new DataView(new ArrayBuffer(central ? 46 : 30)), p = 0;
        var s = function (x, l) { if (l === 2) v.setUint16(p, x, true); else v.setUint32(p, x, true); p += l; };
        s(central ? 0x02014b50 : 0x04034b50, 4); if (central) s(20, 2);
        s(20, 2); s(0x800, 2); s(small ? 8 : 0, 2); s(0, 2); s(0x21, 2); s(crc, 4); s(z.length, 4); s(d.length, 4); s(nm.length, 2); s(0, 2);
        if (central) { s(0, 2); s(0, 2); s(0, 2); s(0, 4); s(at, 4); }
        return new Uint8Array(v.buffer);
      };
      dir.push(head(true), nm); var h = head(false); out.push(h, nm, z); at += h.length + nm.length + z.length;
    }
    var len = dir.reduce(function (s, x) { return s + x.length; }, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, len, true); e.setUint32(16, at, true);
    return new Blob(out.concat(dir, [new Uint8Array(e.buffer)]), { type: type });
  }

  // ---------- Word ----------
  var mm = function (x) { return Math.round(x * 56.6929); }, WF = 'TH SarabunPSK';
  var xe = function (s) { return String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var rpr = function (pt, b, color) { return '<w:rPr><w:rFonts w:ascii="' + WF + '" w:hAnsi="' + WF + '" w:eastAsia="' + WF + '" w:cs="' + WF + '"/>' + (b ? '<w:b/><w:bCs/>' : '') + (color ? '<w:color w:val="' + color + '"/>' : '') + '<w:sz w:val="' + pt * 2 + '"/><w:szCs w:val="' + pt * 2 + '"/></w:rPr>'; };
  var run = function (s, pt, b, color) { return '<w:r>' + rpr(pt, b, color) + '<w:t xml:space="preserve">' + xe(s) + '</w:t></w:r>'; };
  var para = function (inner, o) { o = o || {}; return '<w:p><w:pPr>' + (o.brk ? '<w:pageBreakBefore/>' : '') + (o.tab ? '<w:tabs><w:tab w:val="right" w:pos="' + mm(o.tab) + '"/></w:tabs>' : '') + '<w:spacing w:before="0" w:after="' + (o.after || 0) + '" w:line="240" w:lineRule="auto"/><w:jc w:val="' + (o.align || 'left') + '"/></w:pPr>' + inner + '</w:p>'; };
  var tiny = '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>';
  var cell = function (w, inner, rule) { return '<w:tc><w:tcPr><w:tcW w:w="' + mm(w) + '" w:type="dxa"/>' + (rule ? '<w:tcBorders><w:bottom w:val="single" w:sz="6" w:space="0" w:color="444444"/></w:tcBorders>' : '') + '<w:vAlign w:val="bottom"/></w:tcPr>' + inner + '</w:tc>'; };
  var row = function (h, cells) { return '<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="' + mm(h) + '" w:hRule="exact"/></w:trPr>' + cells + '</w:tr>'; };
  var table = function (cols, rows) { return '<w:tbl><w:tblPr><w:tblW w:w="' + mm(cols.reduce(function (a, b) { return a + b; }, 0)) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>' + cols.map(function (c) { return '<w:gridCol w:w="' + mm(c) + '"/>'; }).join('') + '</w:tblGrid>' + rows + '</w:tbl>'; };
  var TAB = '<w:r><w:tab/></w:r>', dots = function (n) { return ' ' + '.'.repeat(n) + ' '; };
  async function docx(c, qs) {
    var title = sheetTitle(c), per = c.cols * ROWS, body = '', pt = c.cols === 4 ? 16 : 20, W = 180 / c.cols;
    // the widest question decides the space for the sum; what is left is the answer line
    var longest = Math.max.apply(null, qs.map(function (q) { return Speed.text(q).length + 2; }));
    var noW = c.cols === 2 ? 10 : 8, gap = [6, 3, 2][c.cols - 2], sumW = Math.min(W - noW - gap - 9, longest * pt * PT * 0.43 + 2), ansW = W - noW - sumW - gap, cols = [];
    for (var k = 0; k < c.cols; k++) cols.push(noW, sumW, ansW, gap);
    chunks(qs, per).forEach(function (pg, n) {
      body += para(run(title, 20, true), { brk: n > 0, after: n ? 60 : 0 });
      if (!n) body += para(run(L('ชื่อ', 'Name') + dots(56) + L('ชั้น', 'Class') + dots(14) + L('เลขที่', 'No.') + dots(10), 16) + TAB + run(L('คะแนน', 'Score') + dots(8) + '/ ' + qs.length + '  ' + L('เวลา', 'Time') + dots(12), 16), { tab: 180 });
      body += table(cols, chunks(pg, c.cols).map(function (r, ri) {
        var cells = ''; for (var i = 0; i < c.cols; i++) { var q = r[i], no = n * per + ri * c.cols + i + 1;
          cells += q ? cell(noW, para(run(no + '.', 12, false, '555555'), { align: 'right' })) + cell(sumW, para(run(Speed.text(q) + ' =', pt), { align: 'right' })) + cell(ansW, para(run('', pt)), true) + cell(gap, para(''))
            : [noW, sumW, ansW, gap].map(function (w) { return cell(w, para('')); }).join(''); }
        return row(13.8, cells);
      }).join('')) + tiny;
    });
    if (c.key) {
      var kc = sheetMaxCols(c) === 2 ? 3 : 5, keyPer = kc * 40, kw = []; for (k = 0; k < kc; k++) kw.push(180 / kc);
      chunks(qs, keyPer).forEach(function (pg, n) {
        body += para(run(L('เฉลย ', 'Answers: ') + title, 20, true), { brk: true, after: 60 });
        body += table(kw, chunks(pg, kc).map(function (r, ri) {
          return row(6, kw.map(function (w, i) { var q = r[i]; return cell(w, para(q ? run(n * keyPer + ri * kc + i + 1 + '. ', 10, false, '666666') + run(Speed.text(q) + ' = ', 13) + run(q.ans, 13, true) : '')); }).join(''));
        }).join('')) + tiny;
      });
    }
    var field = function (f) { return '<w:r>' + rpr(11, false, '666666') + '<w:fldChar w:fldCharType="begin"/></w:r><w:r>' + rpr(11, false, '666666') + '<w:instrText xml:space="preserve"> ' + f + ' </w:instrText></w:r><w:r>' + rpr(11, false, '666666') + '<w:fldChar w:fldCharType="separate"/></w:r>' + run('1', 11, false, '666666') + '<w:r>' + rpr(11, false, '666666') + '<w:fldChar w:fldCharType="end"/></w:r>'; };
    var footer = para(run(c.foot, 11, false, '666666') + TAB + run(L('ชุด ', 'Set ') + sheetCode(c) + ' • ', 11, false, '666666') + field('PAGE') + run('/', 11, false, '666666') + field('NUMPAGES') + run(' • ' + SITE, 11, false, '666666'), { tab: 180 });
    var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
    var X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PK = 'http://schemas.openxmlformats.org/package/2006/', DOC = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
    return zip([
      ['[Content_Types].xml', X + '<Types xmlns="' + PK + 'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="' + DOC + 'document.main+xml"/><Override PartName="/word/footer1.xml" ContentType="' + DOC + 'footer+xml"/></Types>'],
      ['_rels/.rels', X + '<Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="word/document.xml"/></Relationships>'],
      ['word/_rels/document.xml.rels', X + '<Relationships xmlns="' + PK + 'relationships"><Relationship Id="rId1" Type="' + REL + '/footer" Target="footer1.xml"/></Relationships>'],
      ['word/footer1.xml', X + '<w:ftr ' + NS + '>' + footer + '</w:ftr>'],
      ['word/document.xml', X + '<w:document ' + NS + '><w:body>' + body + '<w:sectPr><w:footerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="' + mm(12) + '" w:right="' + mm(15) + '" w:bottom="' + mm(13) + '" w:left="' + mm(15) + '" w:header="' + mm(6) + '" w:footer="' + mm(6) + '" w:gutter="0"/></w:sectPr></w:body></w:document>']
    ], DOC + 'document');
  }
  return { pdf: pdf, docx: docx };
})();
