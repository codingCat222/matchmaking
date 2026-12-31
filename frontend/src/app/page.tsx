import { BookOpen, Heart, ShieldCheck, Sparkles, Users } from 'lucide-react';
import Link from 'next/link';
import { UniLinkLogo } from '@/components/shared/unilink-logo';

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <header className="max-w-6xl w-full mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <UniLinkLogo size={42} />
          <span className="text-2xl font-extrabold tracking-tight text-[#171525]">
            Uni<span className="text-[#6C5CE7]">Link</span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            href="/login"
            className="px-5 py-2.5 rounded-full text-sm font-bold text-[#171525] hover:bg-white/60 transition"
          >
            Sign in
          </Link>
          <Link
            href="/register"
            className="px-5 py-2.5 rounded-full text-sm font-bold bg-[#13111C] text-white hover:bg-[#252136] transition shadow-lg shadow-[#13111C]/15"
          >
            Join UNIOSUN
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 lg:py-20 grid lg:grid-cols-2 gap-12 items-center">
        <div>
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/85 border border-[#6C5CE7]/15 text-xs font-bold text-[#6C5CE7] shadow-sm mb-6">
            <Sparkles className="w-3.5 h-3.5" />
            Built for Osun State University (UNIOSUN)
          </span>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#171525] leading-[1.1]">
            Find your <span className="text-[#6C5CE7]">Matches</span>, study circle &amp; campus
            community.
          </h1>
          <p className="mt-6 text-base sm:text-lg text-[#65607C] leading-relaxed max-w-xl">
            UniLink brings together student networking across 100L–500L, intelligent compatibility
            matchmaking for friendship and dating, real-time chat, and a verified UNIOSUN academic
            library.
          </p>

          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              href="/login"
              className="px-7 py-4 rounded-full bg-[#6C5CE7] text-white font-bold text-sm shadow-sm hover:bg-[#5848D6] transition"
            >
              Launch UniLink App
            </Link>
            <Link
              href="/register"
              className="px-7 py-4 rounded-full bg-white text-[#171525] font-bold text-sm border border-[#6C5CE7]/15 shadow-sm hover:bg-[#F6F4FF] transition"
            >
              Create Student Account
            </Link>
          </div>

          <div className="mt-10 grid grid-cols-3 gap-4 max-w-md">
            <div className="bg-white/80 rounded-2xl p-4 border border-white shadow-sm">
              <p className="text-xl font-extrabold text-[#6C5CE7]">100–500L</p>
              <p className="text-xs text-[#65607C] mt-0.5">Cross-level discovery</p>
            </div>
            <div className="bg-white/80 rounded-2xl p-4 border border-white shadow-sm">
              <p className="text-xl font-extrabold text-[#6C5CE7]">Smart %</p>
              <p className="text-xs text-[#65607C] mt-0.5">Weighted matching</p>
            </div>
            <div className="bg-white/80 rounded-2xl p-4 border border-white shadow-sm">
              <p className="text-xl font-extrabold text-[#171525]">Library</p>
              <p className="text-xs text-[#65607C] mt-0.5">Notes &amp; past Qs</p>
            </div>
          </div>
        </div>

        {/* Visual Preview Card */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-[32px] p-5 shadow-xl shadow-[#6C5CE7]/10 border border-white space-y-4">
            <div className="relative h-56 rounded-3xl overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&auto=format&fit=crop&q=80"
                alt="Adaeze"
                className="w-full h-full object-cover"
              />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-[#6C5CE7] text-white text-xs font-bold">
                94% Match
              </span>
              <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/50 backdrop-blur-md text-white text-[11px] font-semibold flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Verified
              </span>
              <div className="absolute inset-x-0 bottom-0 p-4 bg-black/55 text-white">
                <p className="font-bold text-base">Adaeze, 21</p>
                <p className="text-xs text-white/80">200L · Software Engineering</p>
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

          <div className="space-y-4 pt-8">
            <div className="bg-[#13111C] text-white rounded-[28px] p-5 shadow-xl">
              <Heart className="w-7 h-7 text-[#FF3B5C] fill-[#FF3B5C] mb-3" />
              <p className="font-extrabold text-lg">It&apos;s a Match!</p>
              <p className="text-xs text-white/70 mt-1">
                Mutual interest unlocks instant private messaging and study-buddy invites.
              </p>
            </div>
            <div className="bg-white rounded-[28px] p-5 shadow-xl shadow-[#6C5CE7]/10 border border-white">
              <BookOpen className="w-7 h-7 text-[#6C5CE7] mb-3" />
              <p className="font-bold text-base text-[#171525]">UNIOSUN Academic Library</p>
              <p className="text-xs text-[#65607C] mt-1">
                Browse SEN, CSC, EEE, LAW &amp; MAC lecture notes, PDFs, and past questions.
              </p>
            </div>
            <div className="bg-white rounded-[28px] p-5 shadow-xl shadow-[#6C5CE7]/10 border border-white flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#ECE8FF] flex items-center justify-center text-[#6C5CE7]">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <p className="font-bold text-sm text-[#171525]">Study Groups</p>
                <p className="text-xs text-[#65607C]">Collaborate by course &amp; level</p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
