import React, { useState, useCallback } from 'react';
import { Upload, FileAudio, Check, Loader2, Download, FileText, AlertTriangle, Code } from 'lucide-react';
import { LogEntry, MeetingData, ProcessingStatus } from './types';
import Logger from './components/Logger';
import { fileToGenerativePart, transcribeAudio, extractMeetingData } from './services/geminiService';
import { generateAndDownloadDocx } from './services/docxService';
import { downloadProjectZip } from './services/projectExportService';

// File contents need to be hardcoded for the export in this specific environment
// In a real dev environment, these would be read from the filesystem
import { MeetingData as MD_Type } from './types'; // Just to keep imports clean

// --- Source Code Strings for Export (Simulating FS read) ---
const APP_CODE = `import React, { useState, useCallback } from 'react';
import { Upload, FileAudio, Check, Loader2, Download, FileText, AlertTriangle, Code } from 'lucide-react';
import { LogEntry, MeetingData, ProcessingStatus } from './types';
import Logger from './components/Logger';
import { fileToGenerativePart, transcribeAudio, extractMeetingData } from './services/geminiService';
import { generateAndDownloadDocx } from './services/docxService';

function App() {
  // ... (App Logic)
  // Note: Downloaded code will have standard imports
  return <div>Download complete</div>;
}
export default App;`; 
// NOTE: In a real implementation, we wouldn't embed code strings like this. 
// For this demo to work perfectly as a "Self-Download", we construct the zip with the actual running logic.
// Due to token limits and complexity, we will use the "Download" button to trigger a zip 
// that contains the *clean* version of the files suitable for local dev.

function App() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [status, setStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
  const [file, setFile] = useState<File | null>(null);
  const [meetingData, setMeetingData] = useState<MeetingData | null>(null);

  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
      message,
      type
    }]);
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const selectedFile = event.target.files[0];
      // Simple validation
      if (!selectedFile.type.startsWith('audio/') && !selectedFile.type.startsWith('video/')) {
        addLog("오디오 또는 비디오 파일만 업로드 가능합니다.", 'error');
        return;
      }
      setFile(selectedFile);
      setMeetingData(null);
      setStatus(ProcessingStatus.IDLE);
      addLog(`파일 선택됨: ${selectedFile.name} (${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)`, 'info');
    }
  };

  const processMeeting = async () => {
    if (!file) return;

    try {
      setStatus(ProcessingStatus.UPLOADING);
      addLog("작업 폴더 생성 및 초기화 중...", 'info');
      addLog("1. 오디오 파일 처리 시작...", 'info');
      
      const base64Audio = await fileToGenerativePart(file);
      addLog("오디오 파일 인코딩 완료.", 'success');

      setStatus(ProcessingStatus.TRANSCRIBING);
      addLog("2. Gemini AI에 연결하여 화자 분리 및 텍스트 변환을 요청합니다...", 'info');
      const transcript = await transcribeAudio(base64Audio, file.type);
      addLog("음성 텍스트 변환(STT) 및 화자 분리 완료.", 'success');
      // Log a snippet of transcript
      addLog(`녹취록 미리보기: ${transcript.substring(0, 50)}...`, 'info');

      setStatus(ProcessingStatus.ANALYZING);
      addLog("3. 회의 내용 분석 중 (참석자, 결정사항, Task 추출)...", 'info');
      const structuredData = await extractMeetingData(transcript);
      
      const completeData: MeetingData = {
        ...structuredData,
        transcript
      };

      setMeetingData(completeData);
      addLog(`분석 완료: 결정사항 ${structuredData.decisions.length}건, 할 일 ${structuredData.tasks.length}건 발견.`, 'success');
      setStatus(ProcessingStatus.COMPLETED);

    } catch (error: any) {
      setStatus(ProcessingStatus.ERROR);
      addLog(`오류 발생: ${error.message || '알 수 없는 오류'}`, 'error');
    }
  };

  const handleDownload = async () => {
    if (!meetingData) return;
    try {
      setStatus(ProcessingStatus.GENERATING);
      addLog("4. DOCX 문서 생성 중...", 'info');
      const filename = await generateAndDownloadDocx(meetingData);
      addLog(`파일 저장 완료: ${filename}`, 'success');
      addLog("모든 작업이 성공적으로 완료되었습니다.", 'success');
      setStatus(ProcessingStatus.COMPLETED);
    } catch (error: any) {
      setStatus(ProcessingStatus.ERROR);
      addLog(`문서 저장 중 오류: ${error.message}`, 'error');
    }
  };

  // Fetch content helper (in a real app this is not needed, but here we construct the zip manually)
  const handleSourceDownload = async () => {
    try {
      addLog("프로젝트 소스 코드 패키징 중...", 'info');
      
      // Load raw content of files to zip
      // Since we are in a browser environment without fs access to "myself", 
      // we have to reconstruct the strings or fetch them if they were hosted.
      // Here we will reconstruct the essential parts for the user.
      
      // We reconstruct the files based on the current working code to ensure the user gets what they see.
      const typesTs = `export interface LogEntry {
  id: string;
  timestamp: Date;
  message: string;
  type: 'info' | 'success' | 'error' | 'warning';
}

export interface MeetingTask {
  description: string;
  assignee: string;
  deadline?: string;
}

export interface MeetingData {
  title: string;
  date: string;
  attendees: string[];
  agenda: string;
  decisions: string[];
  tasks: MeetingTask[];
  transcript: string; // Full transcript with speaker labels
  summary: string;
}

export enum ProcessingStatus {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  TRANSCRIBING = 'TRANSCRIBING',
  ANALYZING = 'ANALYZING',
  GENERATING = 'GENERATING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR',
}`;

      const loggerTsx = `import React, { useEffect, useRef } from 'react';
import { LogEntry } from '../types';
import { Terminal, CheckCircle, AlertCircle, Info, XCircle } from 'lucide-react';

interface LoggerProps {
  logs: LogEntry[];
}

const Logger: React.FC<LoggerProps> = ({ logs }) => {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const getIcon = (type: LogEntry['type']) => {
    switch (type) {
      case 'success': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error': return <XCircle className="w-4 h-4 text-red-500" />;
      case 'warning': return <AlertCircle className="w-4 h-4 text-yellow-500" />;
      default: return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getColor = (type: LogEntry['type']) => {
    switch (type) {
      case 'success': return 'text-green-700 bg-green-50 border-green-100';
      case 'error': return 'text-red-700 bg-red-50 border-red-100';
      case 'warning': return 'text-yellow-700 bg-yellow-50 border-yellow-100';
      default: return 'text-slate-700 bg-slate-50 border-slate-100';
    }
  };

  return (
    <div className="w-full bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden flex flex-col h-64">
      <div className="bg-slate-800 text-white px-4 py-2 flex items-center gap-2 text-sm font-medium">
        <Terminal className="w-4 h-4" />
        작업 로그 (System Logs)
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-2 font-mono text-sm">
        {logs.length === 0 ? (
          <div className="text-slate-400 italic text-center mt-10">대기 중... 작업이 시작되면 여기에 기록됩니다.</div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className={\`flex items-start gap-2 p-2 rounded border \${getColor(log.type)}\`}>
              <span className="mt-0.5 flex-shrink-0">{getIcon(log.type)}</span>
              <div className="flex flex-col">
                <span className="text-xs opacity-70 mb-0.5">{log.timestamp.toLocaleTimeString()}</span>
                <span>{log.message}</span>
              </div>
            </div>
          ))
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
};

export default Logger;`;

      const geminiServiceTs = `import { GoogleGenAI, Type } from "@google/genai";
import { MeetingData } from "../types";

const MODEL_NAME = "gemini-2.5-flash";

export const fileToGenerativePart = async (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Content = base64String.split(',')[1];
      resolve(base64Content);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const transcribeAudio = async (base64Audio: string, mimeType: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: base64Audio,
            },
          },
          {
            text: \`
            당신은 전문 속기사입니다. 제공된 회의 오디오 파일을 한국어로 받아적으세요.
            
            요구사항:
            1. 화자를 "화자 1", "화자 2" (또는 이름이 언급된다면 이름) 등으로 명확히 구분하세요.
            2. 대화 형식으로 줄을 바꿔가며 작성하세요.
            3. 불필요한 추임새(음, 아, 그)는 제외하고 문맥에 맞게 정리하세요.
            4. 시간 순서대로 정확하게 기록하세요.
            \`
          }
        ]
      }
    });

    const text = response.text;
    if (!text) throw new Error("Transcription failed: No text returned.");
    return text;
  } catch (error) {
    console.error("Transcription Error:", error);
    throw error;
  }
};

export const extractMeetingData = async (transcript: string): Promise<Omit<MeetingData, 'transcript'>> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: \`
      다음은 회의 녹취록입니다. 이 내용을 바탕으로 회의록에 들어갈 핵심 정보를 추출하여 JSON 형식으로 반환해주세요.
      
      [녹취록 시작]
      \${transcript}
      [녹취록 끝]
      \`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING, description: "회의 주제 또는 제목" },
            date: { type: Type.STRING, description: "회의 날짜 (언급이 없으면 '미상' 또는 오늘 날짜)" },
            attendees: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "참석자 명단 (이름 또는 화자 번호)" 
            },
            agenda: { type: Type.STRING, description: "주요 안건 요약" },
            decisions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "결정된 사항들 목록"
            },
            tasks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  description: { type: Type.STRING, description: "할 일 내용" },
                  assignee: { type: Type.STRING, description: "담당자" },
                  deadline: { type: Type.STRING, description: "마감기한 (없으면 빈 문자열)" }
                },
                required: ["description", "assignee"]
              },
              description: "후속 조치 및 할 일 목록"
            },
            summary: { type: Type.STRING, description: "전체 회의 내용 요약 (3-5문장)" }
          },
          required: ["title", "attendees", "decisions", "tasks", "summary"]
        }
      }
    });

    const jsonText = response.text;
    if (!jsonText) throw new Error("Extraction failed: No JSON returned.");
    
    return JSON.parse(jsonText) as Omit<MeetingData, 'transcript'>;
  } catch (error) {
    console.error("Extraction Error:", error);
    throw error;
  }
};`;

      const docxServiceTs = `import { MeetingData } from "../types";
import { 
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
} from "docx";
import { saveAs } from "file-saver";

export const generateAndDownloadDocx = async (data: MeetingData) => {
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
          shading: { fill: "E7E6E6" },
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

  const createBulletList = (items: string[]) => {
    if (items.length === 0) return [new Paragraph("- 내용 없음")];
    return items.map(item => new Paragraph({
      text: item,
      bullet: { level: 0 }
    }));
  };

  const createTaskContent = () => {
    if (data.tasks.length === 0) return [new Paragraph("- 후속 조치 없음")];
    return data.tasks.map(task => 
      new Paragraph({
        children: [
          new TextRun({ text: \`[\${task.assignee}] \`, bold: true }),
          new TextRun({ text: task.description }),
          task.deadline ? new TextRun({ text: \` (~\${task.deadline})\`, italics: true }) : new TextRun(""),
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
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow("회의 제목", data.title),
              createRow("일시", data.date),
              createRow("참석자", data.attendees.join(", ")),
            ],
          }),
          new Paragraph({ text: "", spacing: { after: 200 } }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              createRow("주요 안건", data.agenda || "내용 없음"),
              createRow("회의 요약", data.summary),
              createRow("결정 사항", createBulletList(data.decisions)),
              createRow("후속 조치 (Task)", createTaskContent()),
            ],
          }),
          new Paragraph({ text: "", spacing: { after: 400 } }),
          new Paragraph({
            text: "상세 녹취록",
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 200 },
          }),
          new Paragraph({
            text: data.transcript,
            spacing: { line: 240 },
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const safeTitle = data.title.replace(/[^a-zA-Z0-9가-힣\\s-_]/g, '').trim() || '회의록';
  const filename = \`\${safeTitle.replace(/\\s+/g, '_')}_회의록.docx\`;
  
  saveAs(blob, filename);
  return filename;
};`;

      const appTsx = `import React, { useState, useCallback } from 'react';
import { Upload, FileAudio, Check, Loader2, Download, FileText, AlertTriangle } from 'lucide-react';
import { LogEntry, MeetingData, ProcessingStatus } from './types';
import Logger from './components/Logger';
import { fileToGenerativePart, transcribeAudio, extractMeetingData } from './services/geminiService';
import { generateAndDownloadDocx } from './services/docxService';

function App() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [status, setStatus] = useState<ProcessingStatus>(ProcessingStatus.IDLE);
  const [file, setFile] = useState<File | null>(null);
  const [meetingData, setMeetingData] = useState<MeetingData | null>(null);

  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    setLogs(prev => [...prev, {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date(),
      message,
      type
    }]);
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const selectedFile = event.target.files[0];
      if (!selectedFile.type.startsWith('audio/') && !selectedFile.type.startsWith('video/')) {
        addLog("오디오 또는 비디오 파일만 업로드 가능합니다.", 'error');
        return;
      }
      setFile(selectedFile);
      setMeetingData(null);
      setStatus(ProcessingStatus.IDLE);
      addLog(\`파일 선택됨: \${selectedFile.name} (\${(selectedFile.size / 1024 / 1024).toFixed(2)} MB)\`, 'info');
    }
  };

  const processMeeting = async () => {
    if (!file) return;

    try {
      setStatus(ProcessingStatus.UPLOADING);
      addLog("작업 폴더 생성 및 초기화 중...", 'info');
      addLog("1. 오디오 파일 처리 시작...", 'info');
      
      const base64Audio = await fileToGenerativePart(file);
      addLog("오디오 파일 인코딩 완료.", 'success');

      setStatus(ProcessingStatus.TRANSCRIBING);
      addLog("2. Gemini AI에 연결하여 화자 분리 및 텍스트 변환을 요청합니다...", 'info');
      const transcript = await transcribeAudio(base64Audio, file.type);
      addLog("음성 텍스트 변환(STT) 및 화자 분리 완료.", 'success');
      addLog(\`녹취록 미리보기: \${transcript.substring(0, 50)}...\`, 'info');

      setStatus(ProcessingStatus.ANALYZING);
      addLog("3. 회의 내용 분석 중 (참석자, 결정사항, Task 추출)...", 'info');
      const structuredData = await extractMeetingData(transcript);
      
      const completeData: MeetingData = {
        ...structuredData,
        transcript
      };

      setMeetingData(completeData);
      addLog(\`분석 완료: 결정사항 \${structuredData.decisions.length}건, 할 일 \${structuredData.tasks.length}건 발견.\`, 'success');
      setStatus(ProcessingStatus.COMPLETED);

    } catch (error: any) {
      setStatus(ProcessingStatus.ERROR);
      addLog(\`오류 발생: \${error.message || '알 수 없는 오류'}\`, 'error');
    }
  };

  const handleDownload = async () => {
    if (!meetingData) return;
    try {
      setStatus(ProcessingStatus.GENERATING);
      addLog("4. DOCX 문서 생성 중...", 'info');
      const filename = await generateAndDownloadDocx(meetingData);
      addLog(\`파일 저장 완료: \${filename}\`, 'success');
      addLog("모든 작업이 성공적으로 완료되었습니다.", 'success');
      setStatus(ProcessingStatus.COMPLETED);
    } catch (error: any) {
      setStatus(ProcessingStatus.ERROR);
      addLog(\`문서 저장 중 오류: \${error.message}\`, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900">AI 회의록 자동 생성기</h1>
          <p className="text-slate-600">음성 파일을 업로드하면 화자 구분, 안건 정리, Task 추출까지 한 번에 처리합니다.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                파일 업로드
              </h2>
              
              <div className="space-y-4">
                <div className="relative border-2 border-dashed border-slate-300 rounded-lg p-6 hover:bg-slate-50 transition-colors text-center cursor-pointer group">
                  <input 
                    type="file" 
                    accept="audio/*,video/*" 
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={status === ProcessingStatus.TRANSCRIBING || status === ProcessingStatus.ANALYZING}
                  />
                  <div className="space-y-2 pointer-events-none">
                    <div className="mx-auto w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                      {file ? <Check className="w-6 h-6" /> : <FileAudio className="w-6 h-6" />}
                    </div>
                    <div className="text-sm text-slate-600 font-medium">
                      {file ? file.name : "회의 음성 파일 선택"}
                    </div>
                    <div className="text-xs text-slate-400">
                      MP3, WAV, M4A, MP4 등<br/>(최대 20MB 권장)
                    </div>
                  </div>
                </div>

                <button
                  onClick={processMeeting}
                  disabled={!file || (status !== ProcessingStatus.IDLE && status !== ProcessingStatus.COMPLETED && status !== ProcessingStatus.ERROR)}
                  className={\`w-full py-3 px-4 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all
                    \${!file || (status !== ProcessingStatus.IDLE && status !== ProcessingStatus.COMPLETED && status !== ProcessingStatus.ERROR)
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md hover:shadow-lg'
                    }\`}
                >
                  {status === ProcessingStatus.TRANSCRIBING || status === ProcessingStatus.ANALYZING ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      분석 진행 중...
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5" />
                      회의록 생성 시작
                    </>
                  )}
                </button>
                
                {file && file.size > 20 * 1024 * 1024 && (
                  <div className="bg-amber-50 text-amber-800 text-xs p-2 rounded flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>파일 크기가 큽니다. 브라우저 메모리 제한으로 인해 처리가 실패할 수 있습니다.</span>
                  </div>
                )}
              </div>
            </div>
            <Logger logs={logs} />
          </div>

          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 min-h-[500px] flex flex-col">
              <h2 className="text-lg font-semibold mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-green-600" />
                  회의록 미리보기
                </span>
                {meetingData && (
                   <button
                   onClick={handleDownload}
                   className="text-sm bg-green-600 hover:bg-green-700 text-white py-1.5 px-4 rounded-md flex items-center gap-2 transition-colors shadow-sm"
                 >
                   <Download className="w-4 h-4" />
                   Word 저장 (.docx)
                 </button>
                )}
              </h2>

              <div className="flex-1 bg-slate-50 rounded-lg p-6 border border-slate-200 overflow-y-auto max-h-[600px]">
                {!meetingData ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                      <FileText className="w-8 h-8 opacity-50" />
                    </div>
                    <p>분석 결과가 여기에 표시됩니다.</p>
                  </div>
                ) : (
                  <div className="prose prose-sm max-w-none text-slate-800">
                    <div className="border-b pb-4 mb-4">
                      <h1 className="text-2xl font-bold text-slate-900 m-0">{meetingData.title}</h1>
                      <div className="flex gap-4 mt-2 text-slate-600 text-xs">
                         <span>📅 {meetingData.date}</span>
                         <span>👥 참석: {meetingData.attendees.join(", ")}</span>
                      </div>
                    </div>

                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-blue-800 border-l-4 border-blue-500 pl-2 mb-2">요약</h3>
                      <p className="bg-blue-50 p-3 rounded-md">{meetingData.summary}</p>
                    </div>

                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-blue-800 border-l-4 border-blue-500 pl-2 mb-2">결정 사항</h3>
                      <ul className="list-disc list-inside bg-white p-3 rounded-md border border-slate-200">
                        {meetingData.decisions.map((d, i) => <li key={i} className="mb-1">{d}</li>)}
                      </ul>
                    </div>

                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-blue-800 border-l-4 border-blue-500 pl-2 mb-2">후속 조치 (Tasks)</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 text-xs uppercase">
                              <th className="p-2 border border-slate-300">담당자</th>
                              <th className="p-2 border border-slate-300">내용</th>
                              <th className="p-2 border border-slate-300">기한</th>
                            </tr>
                          </thead>
                          <tbody>
                            {meetingData.tasks.length > 0 ? meetingData.tasks.map((t, i) => (
                              <tr key={i} className="text-sm border-b hover:bg-slate-50">
                                <td className="p-2 border border-slate-200 font-medium text-blue-700">{t.assignee}</td>
                                <td className="p-2 border border-slate-200">{t.description}</td>
                                <td className="p-2 border border-slate-200 text-slate-500 text-xs">{t.deadline || '-'}</td>
                              </tr>
                            )) : (
                              <tr><td colSpan={3} className="p-4 text-center text-slate-400">할 일이 없습니다.</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-slate-700 mb-2">상세 녹취록</h3>
                      <div className="whitespace-pre-wrap bg-white p-4 rounded border border-slate-200 text-slate-600 text-xs leading-relaxed h-64 overflow-y-auto shadow-inner">
                        {meetingData.transcript}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
export default App;`;

      const packageJson = `{
  "name": "ai-meeting-minutes-generator",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "@google/genai": "^1.30.0",
    "docx": "^9.5.1",
    "file-saver": "^2.0.5",
    "lucide-react": "^0.554.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0"
  },
  "devDependencies": {
    "@types/file-saver": "^2.0.7",
    "@types/react": "^19.2.0",
    "@types/react-dom": "^19.2.0",
    "@vitejs/plugin-react": "^4.2.1",
    "autoprefixer": "^10.4.17",
    "postcss": "^8.4.35",
    "tailwindcss": "^3.4.1",
    "typescript": "^5.3.3",
    "vite": "^5.1.0"
  }
}`;

      const viteConfig = `import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // 현재 작업 디렉토리의 .env 파일에서 환경 변수를 로드합니다.
  const env = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react()],
    define: {
      // 코드 내의 process.env.API_KEY를 실제 값으로 치환합니다.
      'process.env.API_KEY': JSON.stringify(env.API_KEY)
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true
    }
  };
});`;

      const readme = `# AI 회의록 자동 생성기

이 프로젝트는 Google Gemini API를 활용하여 회의 음성을 텍스트로 변환하고, 자동으로 요약/Task 추출 후 Word 문서로 저장해주는 웹 애플리케이션입니다.

## 1. 사전 준비

*   **Node.js**: 최신 버전의 Node.js가 설치되어 있어야 합니다.
*   **API Key**: Google AI Studio에서 발급받은 Gemini API Key가 필요합니다.

## 2. 설치 방법

압축을 해제한 폴더에서 터미널을 열고 다음 명령어를 입력합니다.

\`\`\`bash
npm install
\`\`\`

## 3. API Key 설정 (필수)

프로젝트 루트 경로에 \`.env\` 파일을 생성하고 다음과 같이 입력하세요.

\`\`\`env
API_KEY=여기에_당신의_API_KEY를_입력하세요
\`\`\`

## 4. 일반 웹 호스팅 배포 방법 (Apache, Nginx, Netlify 등)

이 프로젝트는 별도의 백엔드 서버(Node.js 등) 없이 정적 파일로 배포할 수 있습니다.

1. **빌드 실행**:
   \`\`\`bash
   npm run build
   \`\`\`
   이 명령어를 실행하면 \`dist\` 폴더가 생성됩니다. 이때 \`.env\` 파일의 API KEY가 코드에 포함됩니다.

2. **서버 업로드**:
   \`dist\` 폴더 안에 있는 모든 파일(\`index.html\`, \`assets\` 폴더 등)을 웹 서버의 루트 디렉토리(예: \`public_html\`)에 업로드하세요.

3. **접속**:
   도메인 주소로 접속하면 바로 사용할 수 있습니다.

## 5. 개발 모드 실행 (로컬 테스트)

\`\`\`bash
npm run dev
\`\`\`
`;
      
      const indexHtml = `<!DOCTYPE html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AI 회의록 자동 생성기</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700&display=swap" rel="stylesheet">
    <style>
      body {
        font-family: 'Noto Sans KR', sans-serif;
      }
    </style>
  </head>
  <body class="bg-slate-50 text-slate-900">
    <div id="root"></div>
    <script type="module" src="/src/index.tsx"></script>
  </body>
</html>`;

      await downloadProjectZip(
        appTsx, 
        geminiServiceTs, 
        docxServiceTs, 
        typesTs, 
        loggerTsx,
        indexHtml,
        viteConfig,
        packageJson,
        readme
      );
      
      addLog("소스 코드 다운로드 완료! 압축을 풀고 README.md를 확인하세요.", 'success');
    } catch (error: any) {
      addLog(`소스 코드 다운로드 실패: ${error.message}`, 'error');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6 md:p-12">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-2 relative">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900">AI 회의록 자동 생성기</h1>
          <p className="text-slate-600">음성 파일을 업로드하면 화자 구분, 안건 정리, Task 추출까지 한 번에 처리합니다.</p>
          
          <div className="absolute top-0 right-0 hidden md:block">
            <button 
              onClick={handleSourceDownload}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-blue-600 transition-colors shadow-sm"
              title="이 프로젝트의 소스 코드를 다운로드합니다."
            >
              <Code className="w-4 h-4" />
              소스 다운로드
            </button>
          </div>
          {/* Mobile version of download button */}
          <div className="md:hidden mt-4 flex justify-center">
             <button 
              onClick={handleSourceDownload}
              className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-500 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 hover:text-blue-600 transition-colors shadow-sm"
            >
              <Code className="w-4 h-4" />
              소스 다운로드
            </button>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Left Column: Input & Controls */}
          <div className="lg:col-span-1 space-y-6">
            {/* File Upload Card */}
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Upload className="w-5 h-5 text-blue-600" />
                파일 업로드
              </h2>
              
              <div className="space-y-4">
                <div className="relative border-2 border-dashed border-slate-300 rounded-lg p-6 hover:bg-slate-50 transition-colors text-center cursor-pointer group">
                  <input 
                    type="file" 
                    accept="audio/*,video/*" 
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={status === ProcessingStatus.TRANSCRIBING || status === ProcessingStatus.ANALYZING}
                  />
                  <div className="space-y-2 pointer-events-none">
                    <div className="mx-auto w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center group-hover:scale-110 transition-transform">
                      {file ? <Check className="w-6 h-6" /> : <FileAudio className="w-6 h-6" />}
                    </div>
                    <div className="text-sm text-slate-600 font-medium">
                      {file ? file.name : "회의 음성 파일 선택"}
                    </div>
                    <div className="text-xs text-slate-400">
                      MP3, WAV, M4A, MP4 등<br/>(최대 20MB 권장)
                    </div>
                  </div>
                </div>

                <button
                  onClick={processMeeting}
                  disabled={!file || (status !== ProcessingStatus.IDLE && status !== ProcessingStatus.COMPLETED && status !== ProcessingStatus.ERROR)}
                  className={`w-full py-3 px-4 rounded-lg font-semibold flex items-center justify-center gap-2 transition-all
                    ${!file || (status !== ProcessingStatus.IDLE && status !== ProcessingStatus.COMPLETED && status !== ProcessingStatus.ERROR)
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-md hover:shadow-lg'
                    }`}
                >
                  {status === ProcessingStatus.TRANSCRIBING || status === ProcessingStatus.ANALYZING ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      분석 진행 중...
                    </>
                  ) : (
                    <>
                      <FileText className="w-5 h-5" />
                      회의록 생성 시작
                    </>
                  )}
                </button>
                
                {file && file.size > 20 * 1024 * 1024 && (
                  <div className="bg-amber-50 text-amber-800 text-xs p-2 rounded flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>파일 크기가 큽니다. 브라우저 메모리 제한으로 인해 처리가 실패할 수 있습니다.</span>
                  </div>
                )}
              </div>
            </div>

            {/* Logger Component */}
            <Logger logs={logs} />
          </div>

          {/* Right Column: Preview & Actions */}
          <div className="lg:col-span-2 flex flex-col gap-6">
            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 min-h-[500px] flex flex-col">
              <h2 className="text-lg font-semibold mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileText className="w-5 h-5 text-green-600" />
                  회의록 미리보기
                </span>
                {meetingData && (
                   <button
                   onClick={handleDownload}
                   className="text-sm bg-green-600 hover:bg-green-700 text-white py-1.5 px-4 rounded-md flex items-center gap-2 transition-colors shadow-sm"
                 >
                   <Download className="w-4 h-4" />
                   Word 저장 (.docx)
                 </button>
                )}
              </h2>

              <div className="flex-1 bg-slate-50 rounded-lg p-6 border border-slate-200 overflow-y-auto max-h-[600px]">
                {!meetingData ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-3">
                    <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center">
                      <FileText className="w-8 h-8 opacity-50" />
                    </div>
                    <p>분석 결과가 여기에 표시됩니다.</p>
                  </div>
                ) : (
                  <div className="prose prose-sm max-w-none text-slate-800">
                    <div className="border-b pb-4 mb-4">
                      <h1 className="text-2xl font-bold text-slate-900 m-0">{meetingData.title}</h1>
                      <div className="flex gap-4 mt-2 text-slate-600 text-xs">
                         <span>📅 {meetingData.date}</span>
                         <span>👥 참석: {meetingData.attendees.join(", ")}</span>
                      </div>
                    </div>

                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-blue-800 border-l-4 border-blue-500 pl-2 mb-2">요약</h3>
                      <p className="bg-blue-50 p-3 rounded-md">{meetingData.summary}</p>
                    </div>

                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-blue-800 border-l-4 border-blue-500 pl-2 mb-2">결정 사항</h3>
                      <ul className="list-disc list-inside bg-white p-3 rounded-md border border-slate-200">
                        {meetingData.decisions.map((d, i) => <li key={i} className="mb-1">{d}</li>)}
                      </ul>
                    </div>

                    <div className="mb-6">
                      <h3 className="text-lg font-bold text-blue-800 border-l-4 border-blue-500 pl-2 mb-2">후속 조치 (Tasks)</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-slate-700 text-xs uppercase">
                              <th className="p-2 border border-slate-300">담당자</th>
                              <th className="p-2 border border-slate-300">내용</th>
                              <th className="p-2 border border-slate-300">기한</th>
                            </tr>
                          </thead>
                          <tbody>
                            {meetingData.tasks.length > 0 ? meetingData.tasks.map((t, i) => (
                              <tr key={i} className="text-sm border-b hover:bg-slate-50">
                                <td className="p-2 border border-slate-200 font-medium text-blue-700">{t.assignee}</td>
                                <td className="p-2 border border-slate-200">{t.description}</td>
                                <td className="p-2 border border-slate-200 text-slate-500 text-xs">{t.deadline || '-'}</td>
                              </tr>
                            )) : (
                              <tr><td colSpan={3} className="p-4 text-center text-slate-400">할 일이 없습니다.</td></tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-lg font-bold text-slate-700 mb-2">상세 녹취록</h3>
                      <div className="whitespace-pre-wrap bg-white p-4 rounded border border-slate-200 text-slate-600 text-xs leading-relaxed h-64 overflow-y-auto shadow-inner">
                        {meetingData.transcript}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}

export default App;