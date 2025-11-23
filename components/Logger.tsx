import React, { useEffect, useRef } from 'react';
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
            <div key={log.id} className={`flex items-start gap-2 p-2 rounded border ${getColor(log.type)}`}>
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

export default Logger;