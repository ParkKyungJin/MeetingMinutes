export interface LogEntry {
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
  TRANSCRIBING = 'TRANSCRIBING', // Converting audio to text
  ANALYZING = 'ANALYZING',       // Extracting structured info
  GENERATING = 'GENERATING',     // Creating DOCX
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR',
}