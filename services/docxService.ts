import { MeetingData } from "../types";

// Use dynamic imports to avoid loading heavy libraries at startup, which can cause crashes in some browser environments.
export const generateAndDownloadDocx = async (data: MeetingData) => {
  const { 
    Document, 
    Packer, 
    Paragraph, 
    TextRun, 
    HeadingLevel, 
    Table, 
    TableRow, 
    TableCell, 
    WidthType, 
    BorderStyle 
  } = await import("docx");
  
  // Fix: Handle file-saver import for different module formats (CommonJS/ESM)
  const fileSaverModule = await import("file-saver");
  const saveAs = (fileSaverModule as any).default || fileSaverModule.saveAs;

  if (typeof saveAs !== 'function') {
    throw new Error("문서 저장 기능을 불러오는데 실패했습니다 (saveAs function missing).");
  }

  const tableBorder = {
    style: BorderStyle.SINGLE,
    size: 1,
    color: "000000",
  };

  const createRow = (header: string, content: string | any[]) => {
    const contentCellChildren = Array.isArray(content) ? content : [new Paragraph({ text: content })];

    return new TableRow({
      children: [
        new TableCell({
          width: { size: 20, type: WidthType.PERCENTAGE },
          children: [new Paragraph({ text: header, style: "Strong" })],
          shading: { fill: "E7E6E6" }, // Light gray background for headers
          verticalAlign: "center",
          borders: {
            top: tableBorder,
            bottom: tableBorder,
            left: tableBorder,
            right: tableBorder,
          },
        }),
        new TableCell({
          width: { size: 80, type: WidthType.PERCENTAGE },
          children: contentCellChildren,
          verticalAlign: "center",
          borders: {
            top: tableBorder,
            bottom: tableBorder,
            left: tableBorder,
            right: tableBorder,
          },
        }),
      ],
    });
  };

  // Helper to bullet points
  const createBulletList = (items: string[]) => {
    if (items.length === 0) return [new Paragraph("- 내용 없음")];
    return items.map(item => new Paragraph({
      text: item,
      bullet: { level: 0 }
    }));
  };

  // Helper for Tasks table inside the cell
  const createTaskContent = () => {
    if (data.tasks.length === 0) return [new Paragraph("- 후속 조치 없음")];

    // Create a simple text representation for tasks inside the main table
    return data.tasks.map(task => 
      new Paragraph({
        children: [
          new TextRun({ text: `[${task.assignee}] `, bold: true }),
          new TextRun({ text: task.description }),
          task.deadline ? new TextRun({ text: ` (~${task.deadline})`, italics: true }) : new TextRun(""),
        ],
        bullet: { level: 0 }
      })
    );
  };

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            text: "회 의 록",
            heading: HeadingLevel.TITLE,
            alignment: "center",
            spacing: { after: 400 },
          }),
          
          // Meta Info Table
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow("회의 제목", data.title),
              createRow("일시", data.date),
              createRow("참석자", data.attendees.join(", ")),
            ],
          }),

          new Paragraph({ text: "", spacing: { after: 200 } }), // Spacer

          // Main Content Table
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow("주요 안건", data.agenda || "내용 없음"),
              createRow("회의 요약", data.summary),
              createRow("결정 사항", createBulletList(data.decisions)),
              createRow("후속 조치 (Task)", createTaskContent()),
            ],
          }),

          new Paragraph({ text: "", spacing: { after: 400 } }), // Spacer
          
          new Paragraph({
            text: "상세 녹취록",
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 200 },
          }),

          new Paragraph({
            text: data.transcript,
            spacing: { line: 240 }, // 1.2 spacing
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  
  // Sanitize filename to prevent errors
  const safeTitle = data.title.replace(/[^a-zA-Z0-9가-힣\s-_]/g, '').trim() || '회의록';
  const filename = `${safeTitle.replace(/\s+/g, '_')}_회의록.docx`;
  
  saveAs(blob, filename);
  return filename;
};