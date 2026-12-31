import { BookOpen, GraduationCap, Heart, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { UniLinkLogo } from '@/components/shared/unilink-logo';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-hidden">
      <header className="max-w-6xl w-full mx-auto px-4 sm:px-6 py-4 sm:py-6 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <UniLinkLogo size={38} />
          <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#171525]">
            Uni<span className="text-[#6C5CE7]">Connect</span>
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/login"
            className="px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold text-[#171525] hover:bg-[#F6F4FF] transition"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-full text-xs sm:text-sm font-bold bg-[#6C5CE7] text-white hover:bg-[#5848D6] transition"
          >
            Join UNIOSUN
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-14 lg:py-20 grid lg:grid-cols-2 gap-10 lg:gap-12 items-center">
        <div className="space-y-5 sm:space-y-6">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F6F4FF] border border-[#6C5CE7]/15 text-[11px] sm:text-xs font-bold text-[#6C5CE7]">
            <GraduationCap className="w-4 h-4 shrink-0" />
            Built for Osun State University (UNIOSUN)
          </span>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#171525] leading-[1.12]">
            Find your <span className="text-[#6C5CE7]">Matches</span>, study circle &amp; campus
            community.
          </h1>

          <p className="text-sm sm:text-lg text-[#65607C] leading-relaxed max-w-xl">
            UniConnect brings together UNIOSUN students across 100L–600L with smart compatibility
            matchmaking, real-time chat &amp; video calls, and 430+ verified UNIOSUN lecture notes
            and past questions.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <Link
              href="/register"
              className="w-full sm:w-auto text-center px-7 py-3.5 sm:py-4 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition"
            >
              Create Student Account
            </Link>
            <Link
              href="/login"
              className="w-full sm:w-auto text-center px-7 py-3.5 sm:py-4 rounded-full bg-[#F6F4FF] text-[#171525] font-bold text-sm border border-[#6C5CE7]/15 hover:bg-[#ECE8FF] transition"
            >
              Sign in to UniConnect
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:gap-4 max-w-md pt-2">
            <div className="bg-[#F6F4FF] rounded-2xl p-3 sm:p-4 border border-[#6C5CE7]/10">
              <p className="text-base sm:text-xl font-extrabold text-[#6C5CE7]">100–600L</p>
              <p className="text-[11px] sm:text-xs text-[#65607C] mt-0.5">All levels</p>
            </div>
            <div className="bg-[#F6F4FF] rounded-2xl p-3 sm:p-4 border border-[#6C5CE7]/10">
              <p className="text-base sm:text-xl font-extrabold text-[#6C5CE7]">AI Match</p>
              <p className="text-[11px] sm:text-xs text-[#65607C] mt-0.5">Smart % fit</p>
            </div>
            <div className="bg-[#F6F4FF] rounded-2xl p-3 sm:p-4 border border-[#6C5CE7]/10">
              <p className="text-base sm:text-xl font-extrabold text-[#171525]">439+ PDFs</p>
              <p className="text-[11px] sm:text-xs text-[#65607C] mt-0.5">Notes &amp; PQs</p>
            </div>
          </div>
        </div>

        {/* Mobile-friendly Responsive Preview Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-white rounded-[28px] p-4 sm:p-5 shadow-md border border-[#6C5CE7]/15 space-y-4">
            <div className="relative h-64 sm:h-56 rounded-2xl overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&auto=format&fit=crop&q=80"
                alt="Adaeze"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#6C5CE7] text-white text-xs font-bold">
                94% Match
              </span>
              <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 text-white text-[11px] font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Verified
              </span>
              <div className="absolute inset-x-0 bottom-0 p-4 bg-black/55 text-white">
                <p className="font-bold text-base">Adaeze, 21</p>
                <p className="text-xs text-white/85">200L · Software Engineering</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {['Tech & Coding', 'Afrobeats', 'Books'].map((tag) => (
                <span
                  key={tag}
                  className="px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-semibold"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-4 sm:pt-6">
            <div className="bg-[#13111C] text-white rounded-[24px] p-5 shadow-md">
              <Heart className="w-6 h-6 text-[#FF3B5C] fill-[#FF3B5C] mb-2.5" />
              <p className="font-extrabold text-base sm:text-lg">It&apos;s a Match!</p>
              <p className="text-xs text-white/75 mt-1 leading-relaxed">
                AI matchmaking unlocks instant private messaging, voice &amp; video calls.
              </p>
            </div>
            <div className="bg-[#F6F4FF] rounded-[24px] p-5 border border-[#6C5CE7]/15">
              <BookOpen className="w-6 h-6 text-[#6C5CE7] mb-2.5" />
              <p className="font-bold text-sm sm:text-base text-[#171525]">
                UNIOSUN Academic Library + AI Tutor
              </p>
              <p className="text-xs text-[#65607C] mt-1 leading-relaxed">
                Read 439+ UNIOSUN PDFs with instant AI summaries, visual maps &amp; PDF chat.
              </p>
            </div>
            <div className="bg-white rounded-[24px] p-4 border border-[#6C5CE7]/15 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#ECE8FF] flex items-center justify-center text-[#6C5CE7] shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#171525]">All 10 UNIOSUN Faculties</p>
                <p className="text-xs text-[#65607C]">66+ departments across all campuses</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
