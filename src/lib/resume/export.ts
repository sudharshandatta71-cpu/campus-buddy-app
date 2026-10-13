"use client";

import { TEMPLATES, contactLine, type Resume, type ResumeTemplate } from "@/lib/resume/types";

const hexToRgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};

const fileName = (r: Resume, ext: string) => `${(r.name || "resume").trim().replace(/\s+/g, "_")}_Resume.${ext}`;

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ── PDF (real, selectable text — ATS friendly) ───────────────────
export async function exportResumePdf(r: Resume, template: ResumeTemplate) {
  const { jsPDF } = await import("jspdf");
  const t = TEMPLATES[template];
  const accent = hexToRgb(t.accent);
  const heading = hexToRgb(t.heading);
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 42;
  const width = W - M * 2;
  let y = M;

  const ensure = (h: number) => {
    if (y + h > H - M) {
      doc.addPage();
      y = M;
    }
  };
  const font = (style: "normal" | "bold" | "italic", size: number, color: readonly [number, number, number] = [34, 34, 34]) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);
  };
  const para = (text: string, size = 10, style: "normal" | "bold" | "italic" = "normal", indent = 0, gap = 2) => {
    font(style, size);
    const lines = doc.splitTextToSize(text, width - indent) as string[];
    lines.forEach((line) => {
      ensure(size + gap);
      doc.text(line, M + indent, y);
      y += size + gap;
    });
  };
  const bullets = (items: string[]) =>
    items.forEach((b) => {
      font("normal", 10);
      const lines = doc.splitTextToSize(b, width - 14) as string[];
      lines.forEach((line, i) => {
        ensure(12.5);
        if (i === 0) doc.text("•", M + 3, y);
        doc.text(line, M + 14, y);
        y += 12.5;
      });
    });
  const section = (title: string) => {
    ensure(34);
    y += 8;
    font("bold", 11, heading);
    doc.text(template === "minimal" ? title : title.toUpperCase(), M, y);
    y += 4;
    doc.setDrawColor(accent[0], accent[1], accent[2]);
    doc.setLineWidth(template === "modern" ? 1.2 : 0.6);
    doc.line(M, y, W - M, y);
    y += 13;
  };
  const row = (left: string, right: string, size = 10.5) => {
    ensure(size + 4);
    font("bold", size);
    const rightW = right ? doc.getTextWidth(right) + 8 : 0;
    const leftLines = doc.splitTextToSize(left, width - rightW) as string[];
    doc.text(leftLines[0] ?? "", M, y);
    if (right) {
      font("normal", 9.5, [90, 90, 90]);
      doc.text(right, W - M, y, { align: "right" });
    }
    y += size + 3;
    leftLines.slice(1).forEach((l) => {
      font("bold", size);
      ensure(size + 3);
      doc.text(l, M, y);
      y += size + 3;
    });
  };

  // Header
  font("bold", 22, template === "modern" ? accent : [20, 20, 20]);
  doc.text(r.name || "Your Name", template === "classic" ? W / 2 : M, y + 6, { align: template === "classic" ? "center" : "left" });
  y += 24;
  if (r.title) {
    font("normal", 11.5, [80, 80, 80]);
    doc.text(r.title, template === "classic" ? W / 2 : M, y, { align: template === "classic" ? "center" : "left" });
    y += 15;
  }
  // Contact & links on one wrapped line, links clickable.
  const parts = [...contactLine(r).map((text) => ({ text, url: "" })), ...r.links.map((l) => ({ text: l.label || l.url, url: l.url }))];
  font("normal", 9.5, [60, 60, 60]);
  const sep = "  |  ";
  const total = parts.reduce((w, p, i) => w + doc.getTextWidth(p.text) + (i ? doc.getTextWidth(sep) : 0), 0);
  let x = template === "classic" && total < width ? (W - total) / 2 : M;
  parts.forEach((p, i) => {
    const piece = (i ? sep : "") + p.text;
    if (x + doc.getTextWidth(piece) > W - M) {
      y += 13;
      x = M;
    }
    if (i) {
      doc.text(sep, x, y);
      x += doc.getTextWidth(sep);
    }
    if (p.url) {
      doc.setTextColor(accent[0], accent[1], accent[2]);
      doc.textWithLink(p.text, x, y, { url: /^https?:/.test(p.url) ? p.url : `https://${p.url}` });
      doc.setTextColor(60, 60, 60);
    } else doc.text(p.text, x, y);
    x += doc.getTextWidth(p.text);
  });
  y += 8;

  if (r.summary) {
    section("Summary");
    para(r.summary, 10, "normal", 0, 3);
  }
  if (r.education.length) {
    section("Education");
    r.education.forEach((e) => {
      row(`${e.degree}${e.institution ? ` — ${e.institution}` : ""}`, e.dates);
      const meta = [e.location, e.score].filter(Boolean).join("  ·  ");
      if (meta) para(meta, 9.5, "normal");
      if (e.details) para(e.details, 9.5, "italic");
      y += 4;
    });
  }
  if (r.skills.length) {
    section("Skills");
    r.skills.forEach((s) => {
      font("bold", 10);
      const label = `${s.group}: `;
      const lw = doc.getTextWidth(label);
      ensure(13);
      doc.text(label, M, y);
      font("normal", 10);
      const lines = doc.splitTextToSize(s.items.join(", "), width - lw) as string[];
      lines.forEach((l, i) => {
        if (i) ensure(13);
        doc.text(l, M + (i ? 0 : lw), y);
        y += 13;
      });
    });
  }
  if (r.experience.length) {
    section("Experience");
    r.experience.forEach((e) => {
      row(`${e.role}${e.organization ? ` — ${e.organization}` : ""}`, e.dates);
      if (e.location) para(e.location, 9.5, "italic");
      bullets(e.bullets ?? []);
      y += 4;
    });
  }
  if (r.projects.length) {
    section("Projects");
    r.projects.forEach((p) => {
      row(`${p.name}${p.tech ? ` | ${p.tech}` : ""}`, p.link ? "" : "");
      if (p.link) {
        font("normal", 9, accent);
        ensure(11);
        doc.textWithLink(p.link, M, y, { url: /^https?:/.test(p.link) ? p.link : `https://${p.link}` });
        y += 11;
      }
      bullets(p.bullets ?? []);
      y += 4;
    });
  }
  if (r.certifications.length) {
    section("Certifications");
    bullets(r.certifications.map((c) => [c.name, c.issuer, c.date].filter(Boolean).join(" — ")));
  }
  if (r.achievements.length) {
    section("Achievements");
    bullets(r.achievements);
  }
  if (r.activities.length) {
    section("Leadership & Activities");
    bullets(r.activities);
  }

  doc.setProperties({ title: `${r.name} — Resume`, author: r.name, subject: r.title, creator: "Campus Buddy" });
  doc.save(fileName(r, "pdf"));
}

// ── DOCX (editable in Word / Google Docs) ────────────────────────
export async function exportResumeDocx(r: Resume, template: ResumeTemplate) {
  const d = await import("docx");
  const t = TEMPLATES[template];
  const accent = t.accent.slice(1);
  const center = template === "classic";
  const children: InstanceType<typeof d.Paragraph>[] = [];
  const RIGHT = 10_200;

  const heading = (text: string) =>
    children.push(
      new d.Paragraph({
        spacing: { before: 220, after: 90 },
        border: { bottom: { style: d.BorderStyle.SINGLE, size: template === "modern" ? 12 : 6, color: accent, space: 2 } },
        children: [new d.TextRun({ text: template === "minimal" ? text : text.toUpperCase(), bold: true, size: 22, color: t.heading.slice(1) })],
      }),
    );
  const row = (left: string, right: string) =>
    children.push(
      new d.Paragraph({
        tabStops: [{ type: d.TabStopType.RIGHT, position: RIGHT }],
        spacing: { before: 60, after: 20 },
        children: [new d.TextRun({ text: left, bold: true, size: 21 }), ...(right ? [new d.TextRun({ text: `\t${right}`, size: 19, color: "5A5A5A" })] : [])],
      }),
    );
  const text = (value: string, opts: { italic?: boolean; size?: number } = {}) =>
    children.push(new d.Paragraph({ spacing: { after: 40 }, children: [new d.TextRun({ text: value, italics: opts.italic, size: opts.size ?? 20 })] }));
  const bullet = (value: string) => children.push(new d.Paragraph({ bullet: { level: 0 }, spacing: { after: 20 }, children: [new d.TextRun({ text: value, size: 20 })] }));

  children.push(
    new d.Paragraph({
      alignment: center ? d.AlignmentType.CENTER : d.AlignmentType.LEFT,
      spacing: { after: 40 },
      children: [new d.TextRun({ text: r.name || "Your Name", bold: true, size: 44, color: template === "modern" ? accent : "141414" })],
    }),
  );
  if (r.title) {
    children.push(
      new d.Paragraph({
        alignment: center ? d.AlignmentType.CENTER : d.AlignmentType.LEFT,
        spacing: { after: 40 },
        children: [new d.TextRun({ text: r.title, size: 23, color: "505050" })],
      }),
    );
  }
  const contactRuns: (InstanceType<typeof d.TextRun> | InstanceType<typeof d.ExternalHyperlink>)[] = [];
  const parts = [...contactLine(r).map((v) => ({ v, url: "" })), ...r.links.map((l) => ({ v: l.label || l.url, url: l.url }))];
  parts.forEach((p, i) => {
    if (i) contactRuns.push(new d.TextRun({ text: "  |  ", size: 19, color: "777777" }));
    contactRuns.push(
      p.url
        ? new d.ExternalHyperlink({ link: /^https?:/.test(p.url) ? p.url : `https://${p.url}`, children: [new d.TextRun({ text: p.v, size: 19, color: accent, underline: {} })] })
        : new d.TextRun({ text: p.v, size: 19, color: "3C3C3C" }),
    );
  });
  children.push(new d.Paragraph({ alignment: center ? d.AlignmentType.CENTER : d.AlignmentType.LEFT, spacing: { after: 80 }, children: contactRuns }));

  if (r.summary) {
    heading("Summary");
    text(r.summary);
  }
  if (r.education.length) {
    heading("Education");
    r.education.forEach((e) => {
      row(`${e.degree}${e.institution ? ` — ${e.institution}` : ""}`, e.dates);
      const meta = [e.location, e.score].filter(Boolean).join("  ·  ");
      if (meta) text(meta, { size: 19 });
      if (e.details) text(e.details, { italic: true, size: 19 });
    });
  }
  if (r.skills.length) {
    heading("Skills");
    r.skills.forEach((s) =>
      children.push(
        new d.Paragraph({ spacing: { after: 30 }, children: [new d.TextRun({ text: `${s.group}: `, bold: true, size: 20 }), new d.TextRun({ text: s.items.join(", "), size: 20 })] }),
      ),
    );
  }
  if (r.experience.length) {
    heading("Experience");
    r.experience.forEach((e) => {
      row(`${e.role}${e.organization ? ` — ${e.organization}` : ""}`, e.dates);
      if (e.location) text(e.location, { italic: true, size: 19 });
      (e.bullets ?? []).forEach(bullet);
    });
  }
  if (r.projects.length) {
    heading("Projects");
    r.projects.forEach((p) => {
      row(`${p.name}${p.tech ? ` | ${p.tech}` : ""}`, "");
      if (p.link) {
        children.push(
          new d.Paragraph({
            spacing: { after: 20 },
            children: [new d.ExternalHyperlink({ link: /^https?:/.test(p.link) ? p.link : `https://${p.link}`, children: [new d.TextRun({ text: p.link, size: 18, color: accent, underline: {} })] })],
          }),
        );
      }
      (p.bullets ?? []).forEach(bullet);
    });
  }
  if (r.certifications.length) {
    heading("Certifications");
    r.certifications.forEach((c) => bullet([c.name, c.issuer, c.date].filter(Boolean).join(" — ")));
  }
  if (r.achievements.length) {
    heading("Achievements");
    r.achievements.forEach(bullet);
  }
  if (r.activities.length) {
    heading("Leadership & Activities");
    r.activities.forEach(bullet);
  }

  const doc = new d.Document({
    creator: "Campus Buddy",
    title: `${r.name} — Resume`,
    styles: { default: { document: { run: { font: t.docFont, size: 20 } } } },
    sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 820, right: 820 } } }, children }],
  });
  saveBlob(await d.Packer.toBlob(doc), fileName(r, "docx"));
}
