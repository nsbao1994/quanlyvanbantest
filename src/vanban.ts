// Dựng file Word theo thể thức văn bản hành chính (Nghị định 30/2020/NĐ-CP).
// Số đo lấy theo Phụ lục I; hãy đối chiếu lại bản hiện hành trước khi dùng chính thức.
export type Org = { org: string; parent: string; place: string; abbr: string; signer: string };
export type Spec = { kind: string; title: string; subject: string; body: string[]; recipients: string[] };

export async function buildPlainDocx(text: string): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun } = await import('docx');
  const lines = String(text || '').split('\n');
  const paras = lines.map(line => new Paragraph({
    spacing: { after: 120, line: 276 },
    children: [new TextRun({ text: line, font: 'Times New Roman', size: 28 })],
  }));
  const doc = new Document({
    styles: { default: { document: { run: { font: 'Times New Roman', size: 28 } } } },
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 1134 } } },
      children: paras.length ? paras : [new Paragraph('')],
    }],
  });
  return Packer.toBlob(doc);
}

export async function buildDocx(s: Spec, o: Org): Promise<Blob> {
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, AlignmentType, BorderStyle, WidthType } = await import('docx');
  const F = 'Times New Roman', C = AlignmentType.CENTER;
  const nb = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const NB = { top: nb, bottom: nb, left: nb, right: nb };
  const line = { style: BorderStyle.SINGLE, size: 6, space: 1, color: '000000' };
  const run = (t: string, z: number, b?: boolean, i?: boolean) => new TextRun({ text: t, font: F, size: z, bold: b, italics: i });
  const P = (t: string, z = 28, x: { b?: boolean; i?: boolean; al?: any; after?: number } = {}) =>
    new Paragraph({ alignment: x.al, spacing: { after: x.after ?? 0 }, children: [run(t, z, x.b, x.i)] });
  const ruled = (t: string, z: number, ind: number) =>
    new Paragraph({ alignment: C, indent: { left: ind, right: ind }, spacing: { after: 60 }, border: { bottom: line }, children: [run(t, z, true)] });
  const table = (w: number[], rows: any[][][]) => new Table({
    width: { size: w[0] + w[1], type: WidthType.DXA }, columnWidths: w,
    borders: { ...NB, insideHorizontal: nb, insideVertical: nb },
    rows: rows.map(r => new TableRow({ children: r.map((k, i) => new TableCell({ width: { size: w[i], type: WidthType.DXA }, borders: NB, children: k })) })),
  });

  const org = (o.org || '').trim(), parent = (o.parent || '').trim(), place = (o.place || '').trim(), abbr = (o.abbr || '').trim();
  const head = table([3900, 5171], [
    [[...(parent ? [P(parent.toUpperCase(), 26, { al: C })] : []), ruled((org || 'TÊN CƠ QUAN').toUpperCase(), 26, 700)],
     [P('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', 26, { b: true, al: C }), ruled('Độc lập - Tự do - Hạnh phúc', 28, 900)]],
    [[P(`Số: ........ /${abbr || '......'}`, 26, { al: C }), ...(s.kind === 'cong_van' && s.subject ? [P(s.subject, 24, { al: C })] : [])],
     [P(`${place || '......'}, ngày ... tháng ... năm ${new Date().getFullYear()}`, 28, { i: true, al: C })]],
  ]);

  const kids: any[] = [head, P('', 28, { after: 120 })];
  if (s.kind !== 'cong_van') {
    if (s.title) kids.push(P(s.title.toUpperCase(), 28, { b: true, al: C }));
    if (s.subject) kids.push(P(s.subject, 28, { b: true, al: C, after: 200 }));
  }
  for (const t0 of s.body) {
    const t = String(t0).trim();
    if (!t) continue;
    const heading = /^([IVX]+\.|\d+\.)\s/.test(t) && t.length < 90 && !t.endsWith('.');
    kids.push(new Paragraph({
      alignment: /^Kính gửi/i.test(t) ? C : heading ? undefined : AlignmentType.JUSTIFIED,
      indent: heading || /^Kính gửi/i.test(t) ? undefined : { firstLine: 720 },
      spacing: { after: 120, line: 300 }, keepNext: heading,
      children: [run(t, 28, heading)],
    }));
  }
  const recs = s.recipients?.length ? s.recipients : ['- Như trên;', '- Lưu: VT.'];
  kids.push(P('', 28, { after: 120 }), table([4500, 4571], [[
    [P('Nơi nhận:', 24, { b: true, i: true }), ...recs.map(r => P(r.trim().startsWith('-') ? r.trim() : '- ' + r.trim(), 22))],
    [P((o.signer || 'CHỨC VỤ NGƯỜI KÝ').trim().toUpperCase(), 28, { b: true, al: C }), P(''), P(''), P(''), P('[Họ và tên]', 28, { b: true, al: C })],
  ]]));

  const doc = new Document({
    styles: { default: { document: { run: { font: F, size: 28 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1134, bottom: 1134, left: 1701, right: 1134 } } }, children: kids }],
  });
  return Packer.toBlob(doc);
}
