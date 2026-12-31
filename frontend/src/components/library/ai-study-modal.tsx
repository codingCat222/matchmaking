'use client';

import {
  BookOpen,
  BrainCircuit,
  Download,
  GitBranch,
  MessageCircle,
  Send,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';

export interface DeepAiSummary {
  materialId: string;
  title: string;
  courseCode: string;
  departmentName?: string;
  levelLabel?: string;
  poweredBy: string;
  summary: string;
  sections?: { heading: string; explanation: string }[];
  keyTerms?: { term: string; definition: string }[];
  examQuestions?: { question: string; answer: string }[];
  visualMap?: {
    center: string;
    branches: { title: string; points: string[] }[];
  };
  processFlow?: { step: number; label: string; detail: string }[];
  studyTip?: string;
}

interface TutorMsg {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_PROMPTS = [
  'Explain this simply',
  'Quiz me with 3 MCQs',
  'List key definitions',
  'What comes out in UNIOSUN exams?',
];

export function AiStudyModal({
  data,
  onClose,
}: {
  data: DeepAiSummary;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'summary' | 'visuals' | 'chat'>('summary');
  const [chatHistory, setChatHistory] = useState<TutorMsg[]>([
    {
      role: 'assistant',
      content: `Hi! I'm your UniLink AI Study Tutor for "${data.title}" (${data.courseCode}). Ask me to simplify any concept, explain a formula, or quiz you for your UNIOSUN test!`,
    },
  ]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const sendQuestion = async (text: string) => {
    const q = text.trim();
    if (!q || sending) return;
    setDraft('');
    const nextHistory: TutorMsg[] = [...chatHistory, { role: 'user', content: q }];
    setChatHistory(nextHistory);
    setSending(true);
    try {
      const res = await apiRequest<{ reply: string }>(
        `/academic-library/materials/${data.materialId}/chat`,
        {
          method: 'POST',
          skipAuth: true,
          body: JSON.stringify({ message: q, history: nextHistory }),
        },
      );
      setChatHistory((prev) => [...prev, { role: 'assistant', content: res.reply }]);
    } catch {
      setChatHistory((prev) => [
        ...prev,
        { role: 'assistant', content: 'Sorry, I could not reach the AI tutor right now. Try again.' },
      ]);
    } finally {
      setSending(false);
    }
  };

  const downloadVisualSvg = () => {
    if (!svgRef.current) return;
    const svgData = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.courseCode.replace(/\s+/g, '_')}_visual_map.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const branches = data.visualMap?.branches ?? [
    { title: 'Definitions', points: ['Core terms', 'Key scope'] },
    { title: 'Principles', points: ['Core laws', 'Structures'] },
    { title: 'Examples', points: ['Worked steps', 'Applications'] },
    { title: 'Exam Focus', points: ['Past Qs', 'Key recall'] },
  ];

  // Fixed 4-corner layout coordinates for a crisp, clean white & purple SVG concept map
  const branchCoords = [
    { x: 20, y: 24, lineX: 210, lineY: 84 },
    { x: 510, y: 24, lineX: 510, lineY: 84 },
    { x: 20, y: 246, lineX: 210, lineY: 296 },
    { x: 510, y: 246, lineX: 510, lineY: 296 },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] rounded-[32px] bg-white border border-[#6C5CE7]/25 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-[#ECE8FF] space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-extrabold">
                <BrainCircuit className="w-3.5 h-3.5" /> Study Studio · {data.courseCode}
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-[#171525] mt-1.5 truncate">
                {data.title}
              </h2>
              <p className="text-[11px] font-semibold text-[#65607C]">{data.poweredBy}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#F6F4FF] text-[#171525] hover:bg-[#ECE8FF] flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Tab Bar */}
          <div className="inline-flex bg-[#F6F4FF] p-1 rounded-full border border-[#6C5CE7]/15">
            {[
              { id: 'summary' as const, label: 'Deep Summary', icon: BookOpen },
              { id: 'visuals' as const, label: 'Visual Map', icon: GitBranch },
              { id: 'chat' as const, label: 'Chat with PDF', icon: MessageCircle },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    'px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition',
                    tab === item.id
                      ? 'bg-[#6C5CE7] text-white'
                      : 'text-[#65607C] hover:text-[#171525]',
                  )}
                >
                  <Icon className="w-3.5 h-3.5" /> {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* TAB 1: DEEP SUMMARY */}
          {tab === 'summary' && (
            <div className="space-y-5">
              <div className="rounded-2xl bg-[#F6F4FF] p-4 border border-[#6C5CE7]/15">
                <p className="text-[11px] font-extrabold uppercase text-[#6C5CE7] mb-1">
                  Executive Summary
                </p>
                <p className="text-sm text-[#171525] leading-relaxed">{data.summary}</p>
              </div>

              {data.sections && data.sections.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-xs font-extrabold uppercase text-[#171525]">
                    Detailed Breakdown
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-3">
                    {data.sections.map((sec, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[#6C5CE7]/15 bg-white p-4 space-y-1"
                      >
                        <p className="text-xs font-extrabold text-[#6C5CE7]">{sec.heading}</p>
                        <p className="text-xs text-[#65607C] leading-relaxed">{sec.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.keyTerms && data.keyTerms.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase text-[#171525]">
                    Key Terms &amp; Definitions
                  </h3>
                  <div className="space-y-2">
                    {data.keyTerms.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl bg-[#F6F4FF] px-4 py-3 text-xs text-[#171525]"
                      >
                        <span className="font-extrabold text-[#6C5CE7]">{item.term}: </span>
                        <span>{item.definition}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.examQuestions && data.examQuestions.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-extrabold uppercase text-[#171525]">
                    Likely UNIOSUN Exam Questions &amp; Model Answers
                  </h3>
                  <div className="space-y-2.5">
                    {data.examQuestions.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[#6C5CE7]/15 p-4 space-y-1.5"
                      >
                        <p className="text-xs sm:text-sm font-extrabold text-[#171525]">
                          <span className="text-[#6C5CE7] mr-1.5">Q{idx + 1}.</span>
                          {item.question}
                        </p>
                        <p className="text-xs text-[#65607C] leading-relaxed">
                          <span className="font-bold text-[#6C5CE7]">Answer guide: </span>
                          {item.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {data.studyTip && (
                <div className="rounded-2xl bg-[#6C5CE7] text-white p-4">
                  <p className="text-[11px] font-extrabold uppercase opacity-85">Study Tip</p>
                  <p className="text-xs sm:text-sm font-semibold mt-1">{data.studyTip}</p>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: VISUAL CONCEPT MAP & PROCESS FLOW (IMAGE VISUALIZATION) */}
          {tab === 'visuals' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-[#171525]">
                    Visual Concept Map
                  </h3>
                  <p className="text-xs text-[#65607C]">
                    High-clarity study diagram of the key ideas in {data.courseCode}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={downloadVisualSvg}
                  className="px-3.5 py-2 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold hover:bg-[#dfd8ff] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" /> Save Diagram
                </button>
              </div>

              <div className="rounded-[24px] border border-[#6C5CE7]/20 bg-[#F6F4FF] p-3 overflow-x-auto">
                <svg
                  ref={svgRef}
                  viewBox="0 0 720 380"
                  className="w-full min-w-[540px] h-auto"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <rect width="720" height="380" rx="20" fill="#F6F4FF" />

                  {/* Connectors from Center to 4 Branches */}
                  {branches.slice(0, 4).map((_, i) => {
                    const pos = branchCoords[i];
                    return (
                      <line
                        key={`line-${i}`}
                        x1="360"
                        y1="190"
                        x2={pos.lineX}
                        y2={pos.lineY}
                        stroke="#6C5CE7"
                        strokeWidth="2.5"
                        strokeDasharray="6 4"
                      />
                    );
                  })}

                  {/* 4 Branch Cards */}
                  {branches.slice(0, 4).map((b, i) => {
                    const pos = branchCoords[i];
                    return (
                      <g key={`branch-${i}`}>
                        <rect
                          x={pos.x}
                          y={pos.y}
                          width="190"
                          height="112"
                          rx="18"
                          fill="#FFFFFF"
                          stroke="#6C5CE7"
                          strokeWidth="1.5"
                        />
                        <rect
                          x={pos.x}
                          y={pos.y}
                          width="190"
                          height="32"
                          rx="18"
                          fill="#ECE8FF"
                        />
                        <text
                          x={pos.x + 14}
                          y={pos.y + 21}
                          fontSize="12"
                          fontWeight="800"
                          fill="#6C5CE7"
                          fontFamily="system-ui, sans-serif"
                        >
                          {b.title.slice(0, 22)}
                        </text>
                        {(b.points ?? []).slice(0, 3).map((pt, pIdx) => (
                          <text
                            key={pIdx}
                            x={pos.x + 14}
                            y={pos.y + 54 + pIdx * 20}
                            fontSize="11"
                            fontWeight="600"
                            fill="#171525"
                            fontFamily="system-ui, sans-serif"
                          >
                            • {pt.slice(0, 25)}
                          </text>
                        ))}
                      </g>
                    );
                  })}

                  {/* Center Main Topic Node */}
                  <rect
                    x="245"
                    y="148"
                    width="230"
                    height="84"
                    rx="24"
                    fill="#6C5CE7"
                  />
                  <text
                    x="360"
                    y="182"
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="800"
                    fill="#FFFFFF"
                    fontFamily="system-ui, sans-serif"
                  >
                    {data.courseCode}
                  </text>
                  <text
                    x="360"
                    y="204"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#ECE8FF"
                    fontFamily="system-ui, sans-serif"
                  >
                    {(data.visualMap?.center ?? data.title).slice(0, 30)}
                  </text>
                </svg>
              </div>

              {/* Visual Process Flow Steps */}
              {data.processFlow && data.processFlow.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-extrabold text-[#171525]">
                    Step-by-Step Visual Flow
                  </h3>
                  <div className="grid sm:grid-cols-4 gap-3">
                    {data.processFlow.map((step) => (
                      <div
                        key={step.step}
                        className="rounded-2xl bg-white border border-[#6C5CE7]/20 p-4 text-center space-y-1.5"
                      >
                        <div className="w-8 h-8 rounded-full bg-[#6C5CE7] text-white text-xs font-extrabold flex items-center justify-center mx-auto">
                          {step.step}
                        </div>
                        <p className="text-xs font-extrabold text-[#171525]">{step.label}</p>
                        <p className="text-[11px] text-[#65607C]">{step.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CHAT WITH PDF */}
          {tab === 'chat' && (
            <div className="flex flex-col h-[460px]">
              {/* Quick Prompts */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp}
                    type="button"
                    onClick={() => sendQuestion(qp)}
                    className="px-3.5 py-1.5 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/20 text-[#6C5CE7] text-xs font-bold shrink-0 hover:bg-[#ECE8FF]"
                  >
                    {qp}
                  </button>
                ))}
              </div>

              {/* Chat Thread */}
              <div className="flex-1 overflow-y-auto space-y-3 pr-1">
                {chatHistory.map((m, idx) => (
                  <div
                    key={idx}
                    className={cn('flex', m.role === 'user' ? 'justify-end' : 'justify-start')}
                  >
                    <div
                      className={cn(
                        'max-w-[82%] px-4 py-3 rounded-2xl text-xs sm:text-sm whitespace-pre-line leading-relaxed',
                        m.role === 'user'
                          ? 'bg-[#6C5CE7] text-white rounded-br-sm'
                          : 'bg-[#F6F4FF] text-[#171525] rounded-bl-sm border border-[#6C5CE7]/15',
                      )}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}
                {sending && (
                  <div className="flex justify-start">
                    <div className="px-4 py-2.5 rounded-2xl bg-[#F6F4FF] text-xs font-bold text-[#6C5CE7]">
                      UniLink AI is thinking...
                    </div>
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuestion(draft);
                }}
                className="mt-3 pt-3 border-t border-[#ECE8FF] flex items-center gap-2"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={`Ask anything about ${data.courseCode}...`}
                  className="flex-1 bg-[#F6F4FF] rounded-full px-5 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  className="w-11 h-11 rounded-full bg-[#6C5CE7] text-white flex items-center justify-center hover:bg-[#5848D6] disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
