import { GoogleGenAI, Type } from "@google/genai";
import { MeetingData } from "../types";

const MODEL_NAME = "gemini-2.5-flash";

/**
 * Helper to encode file to Base64
 */
export const fileToGenerativePart = async (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      // Remove the data URL prefix (e.g., "data:audio/mp3;base64,")
      const base64Content = base64String.split(',')[1];
      resolve(base64Content);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/**
 * Step 1: Transcribe Audio with Speaker Diarization
 */
export const transcribeAudio = async (base64Audio: string, mimeType: string): Promise<string> => {
  // Initialize client inside the function to avoid top-level execution errors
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
            text: `
            당신은 전문 속기사입니다. 제공된 회의 오디오 파일을 한국어로 받아적으세요.
            
            요구사항:
            1. 화자를 "화자 1", "화자 2" (또는 이름이 언급된다면 이름) 등으로 명확히 구분하세요.
            2. 대화 형식으로 줄을 바꿔가며 작성하세요.
            3. 불필요한 추임새(음, 아, 그)는 제외하고 문맥에 맞게 정리하세요.
            4. 시간 순서대로 정확하게 기록하세요.
            `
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

/**
 * Step 2: Extract Structured Meeting Data from Transcript
 */
export const extractMeetingData = async (transcript: string): Promise<Omit<MeetingData, 'transcript'>> => {
  // Initialize client inside the function
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: `
      다음은 회의 녹취록입니다. 이 내용을 바탕으로 회의록에 들어갈 핵심 정보를 추출하여 JSON 형식으로 반환해주세요.
      
      [녹취록 시작]
      ${transcript}
      [녹취록 끝]
      `,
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
};