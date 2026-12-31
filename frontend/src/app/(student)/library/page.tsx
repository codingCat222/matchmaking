'use client';

import {
  Bookmark,
  BookOpen,
  BrainCircuit,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AiStudyModal, DeepAiSummary } from '@/components/library/ai-study-modal';
import { apiRequest } from '@/lib/api-client';
import { cn } from '@/lib/utils';

interface Material {
  id: string;
  title: string;
  description: string | null;
  fileUrl: string;
  fileType: string;
  downloadCount: number;
  viewCount: number;
  department: { name: string; code: string };
  academicLevel: { levelNumber: number; label: string };
  course: { code: string; title: string };
  category: { name: string };
  uploader: { fullName: string };
}

const LEVELS = ['ALL', '100', '200', '300', '400'];

function getDownloadUrl(fileUrl: string) {
  const m = fileUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (m) return `https://drive.google.com/uc?export=download&id=${m[1]}`;
  return fileUrl;
}

export default function LibraryPage() {
  const [materials, setMaterials] = useState<Material[]>([]);
  const [query, setQuery] = useState('');
  const [selectedLevel, setSelectedLevel] = useState('ALL');
  const [selectedCourse, setSelectedCourse] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [bookmarked, setBookmarked] = useState<Record<string, boolean>>({});
  const [readerMaterial, setReaderMaterial] = useState<Material | null>(null);
  const [aiSummary, setAiSummary] = useState<DeepAiSummary | null>(null);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const handleSummarize = async (m: Material) => {
    setSummarizingId(m.id);
    try {
      const res = await apiRequest<DeepAiSummary>(
        `/academic-library/materials/${m.id}/summarize`,
        { method: 'POST', skipAuth: true },
      );
      setAiSummary(res);
    } catch {
      // handled gracefully
    } finally {
      setSummarizingId(null);
    }
  };

  useEffect(() => {
    setLoading(true);
    const params = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    apiRequest<Material[]>(`/academic-library/materials${params}`, { skipAuth: true })
      .then((res) => setMaterials(res ?? []))
      .catch(() => setMaterials([]))
      .finally(() => setLoading(false));
  }, [query]);

  const courses = useMemo(() => {
    const set = new Set(materials.map((m) => m.course.code));
    return ['ALL', ...Array.from(set).sort()];
  }, [materials]);

  const categories = useMemo(() => {
    const set = new Set(materials.map((m) => m.category.name));
    return ['ALL', ...Array.from(set).sort()];
  }, [materials]);

  const filtered = useMemo(() => {
    return materials.filter((m) => {
      if (selectedLevel !== 'ALL' && String(m.academicLevel.levelNumber) !== selectedLevel) {
        return false;
      }
      if (selectedCourse !== 'ALL' && m.course.code !== selectedCourse) return false;
      if (selectedCategory !== 'ALL' && m.category.name !== selectedCategory) return false;
      return true;
    });
  }, [materials, selectedLevel, selectedCourse, selectedCategory]);

  const toggleBookmark = async (id: string) => {
    try {
      const res = await apiRequest<{ bookmarked: boolean }>(
        `/academic-library/materials/${id}/bookmark`,
        { method: 'POST' },
      );
      setBookmarked((prev) => ({ ...prev, [id]: res.bookmarked }));
    } catch {
      // ignore if unauthenticated
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#171525]">Academic Library</h1>
          <p className="text-sm text-[#65607C]">
            {filtered.length} UNIOSUN lecture notes, slides &amp; past examination questions ready
            to read or download.
          </p>
        </div>

        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#65607C] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search course (BIO 101, GNS 102, MTH)..."
            className="w-full pl-10 pr-4 py-3 rounded-full bg-white shadow-sm border border-[#6C5CE7]/15 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]"
          />
        </div>
      </div>

      {/* Level Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {LEVELS.map((lvl) => (
          <button
            key={lvl}
            onClick={() => setSelectedLevel(lvl)}
            className={cn(
              'px-4 py-2 rounded-full text-xs font-bold shrink-0 transition',
              selectedLevel === lvl
                ? 'bg-[#6C5CE7] text-white'
                : 'bg-[#F6F4FF] text-[#65607C] hover:bg-[#ECE8FF] hover:text-[#171525]',
            )}
          >
            {lvl === 'ALL' ? 'All Levels' : `${lvl}L`}
          </button>
        ))}

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="ml-auto px-4 py-2 rounded-full bg-white border border-[#6C5CE7]/15 text-xs font-bold text-[#171525]"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'ALL' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
      </div>

      {/* Course Code Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {courses.map((code) => (
          <button
            key={code}
            onClick={() => setSelectedCourse(code)}
            className={cn(
              'px-3.5 py-1.5 rounded-full text-xs font-bold shrink-0 border transition',
              selectedCourse === code
                ? 'bg-[#171525] text-white border-[#171525]'
                : 'bg-white text-[#171525] border-[#6C5CE7]/15 hover:border-[#6C5CE7]',
            )}
          >
            {code === 'ALL' ? 'All Courses' : code}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-56 rounded-[28px] bg-[#F6F4FF] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.slice(0, 60).map((m) => (
            <div
              key={m.id}
              className="bg-white rounded-[28px] p-5 shadow-sm border border-[#6C5CE7]/15 flex flex-col justify-between space-y-4 hover:border-[#6C5CE7]/40 transition"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-extrabold">
                    {m.course.code} · {m.academicLevel.levelNumber}L
                  </span>
                  <button
                    onClick={() => toggleBookmark(m.id)}
                    className="p-2 rounded-full hover:bg-[#F6F4FF] text-[#65607C]"
                    title="Bookmark"
                  >
                    <Bookmark
                      className={`w-4 h-4 ${bookmarked[m.id] ? 'fill-[#6C5CE7] text-[#6C5CE7]' : ''}`}
                    />
                  </button>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#F6F4FF] text-[#6C5CE7] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-extrabold text-[#171525] leading-snug line-clamp-2">
                      {m.title}
                    </h2>
                    <p className="text-xs text-[#6C5CE7] font-semibold mt-0.5">
                      {m.category.name}
                    </p>
                  </div>
                </div>

                {m.description && (
                  <p className="text-xs text-[#65607C] line-clamp-2 leading-relaxed">
                    {m.description}
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-[#F2EFFC] flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setReaderMaterial(m)}
                  className="flex-1 py-2.5 px-3 rounded-full bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" /> Read
                </button>
                <button
                  type="button"
                  disabled={summarizingId === m.id}
                  onClick={() => handleSummarize(m)}
                  className="py-2.5 px-3 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold hover:bg-[#dfd8ff] transition inline-flex items-center justify-center gap-1 disabled:opacity-60"
                  title="AI Summary"
                >
                  <BrainCircuit className="w-3.5 h-3.5" />
                  {summarizingId === m.id ? '...' : 'Study AI'}
                </button>
                <a
                  href={getDownloadUrl(m.fileUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-full bg-[#F6F4FF] text-[#6C5CE7] hover:bg-[#ECE8FF] transition inline-flex items-center justify-center"
                  title="Download"
                >
                  <Download className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && filtered.length > 60 && (
        <p className="text-center text-xs font-semibold text-[#65607C]">
          Showing first 60 of {filtered.length} materials — use the course or search filter above to
          narrow down.
        </p>
      )}

      {!loading && filtered.length === 0 && (
        <div className="bg-white rounded-[28px] border border-[#6C5CE7]/15 p-10 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-[#6C5CE7] mx-auto" />
          <p className="font-bold text-[#171525]">No materials match your filter</p>
        </div>
      )}

      {/* Built-in In-App PDF / Document Reader Modal */}
      {readerMaterial && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={() => setReaderMaterial(null)}
        >
          <div
            className="w-full max-w-4xl h-[88vh] rounded-[28px] bg-white border border-[#6C5CE7]/20 overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-[#ECE8FF] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-extrabold text-[#6C5CE7]">
                  {readerMaterial.course.code} · {readerMaterial.academicLevel.label}
                </span>
                <h2 className="text-sm sm:text-base font-extrabold text-[#171525] truncate">
                  {readerMaterial.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={summarizingId === readerMaterial.id}
                  onClick={() => handleSummarize(readerMaterial)}
                  className="px-3.5 py-2 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#dfd8ff] disabled:opacity-60"
                >
                  <BrainCircuit className="w-3.5 h-3.5" />
                  {summarizingId === readerMaterial.id ? 'Summarizing...' : 'Study AI'}
                </button>
                <a
                  href={getDownloadUrl(readerMaterial.fileUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2 rounded-full bg-[#6C5CE7] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#5848D6]"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </a>
                <a
                  href={readerMaterial.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open in new tab"
                  className="w-9 h-9 rounded-full bg-[#F6F4FF] text-[#6C5CE7] flex items-center justify-center hover:bg-[#ECE8FF]"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  type="button"
                  onClick={() => setReaderMaterial(null)}
                  className="w-9 h-9 rounded-full bg-[#F6F4FF] text-[#171525] flex items-center justify-center hover:bg-[#ECE8FF]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <iframe
              src={readerMaterial.fileUrl}
              title={readerMaterial.title}
              className="flex-1 w-full bg-[#F6F4FF]"
              allow="autoplay"
            />
          </div>
        </div>
      )}

      {/* AI Study Studio Modal (Deep Summary + Visual Map + Chat with PDF) */}
      {aiSummary && (
        <AiStudyModal data={aiSummary} onClose={() => setAiSummary(null)} />
      )}
    </div>
  );
}
