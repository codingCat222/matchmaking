'use client';

import { Flame, Heart, MessageCircle, Plus, Send, ShieldCheck, ThumbsUp, UserPlus, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { UniLinkPreloader } from '@/components/shared/unilink-logo';
import { apiRequest } from '@/lib/api-client';
import { getStoredUser } from '@/lib/auth';
import { playMatchSound, playNotificationSound } from '@/lib/sounds';
import { cn } from '@/lib/utils';

interface StudentCard {
  userId: string;
  fullName: string;
  age: number | null;
  avatarUrl: string | null;
  departmentName: string;
  departmentCode: string;
  academicLevel: number;
  isOnline: boolean;
  isVerified: boolean;
}

interface PostComment {
  id: string;
  content: string;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    isStudentVerified: boolean;
    profile?: {
      avatarUrl?: string | null;
      department?: { name: string; code: string };
      academicLevel?: { levelNumber: number };
    };
  };
}

interface FeedPost {
  id: string;
  content: string;
  tag: string | null;
  createdAt: string;
  author: {
    id: string;
    fullName: string;
    isStudentVerified: boolean;
    profile?: {
      avatarUrl?: string | null;
      department?: { name: string; code: string };
      academicLevel?: { levelNumber: number };
    };
  };
  reactions?: { userId: string }[];
  comments?: PostComment[];
  _count: { reactions: number; comments: number };
}

interface AutoMatchRec {
  compatibilityScore: number;
  aiReason?: string;
  icebreaker?: string;
  student: {
    userId: string;
    fullName: string;
    age: number;
    avatarUrl: string | null;
    bio: string | null;
    departmentName: string;
    facultyName: string;
    academicLevel: number;
    isVerified: boolean;
    interests: string[];
  };
}

export default function HomePage() {
  const router = useRouter();
  const me = getStoredUser();
  const [mode, setMode] = useState<'FRIENDSHIP' | 'DATING'>('FRIENDSHIP');
  const [students, setStudents] = useState<StudentCard[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loadingHome, setLoadingHome] = useState(true);
  const [newPost, setNewPost] = useState('');
  const [posting, setPosting] = useState(false);
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [submittingComment, setSubmittingComment] = useState<Record<string, boolean>>({});
  const [feedError, setFeedError] = useState('');
  const [welcomeMatch, setWelcomeMatch] = useState<AutoMatchRec | null>(null);
  const [connectingMatch, setConnectingMatch] = useState(false);
  const [loadingAiMatch, setLoadingAiMatch] = useState(false);

  const dismissWelcomeMatch = () => {
    setWelcomeMatch(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('unilink_welcome_match_data');
      localStorage.removeItem('unilink_show_welcome_match');
    }
  };

  const triggerAiMatch = async () => {
    setLoadingAiMatch(true);
    try {
      const match = await apiRequest<AutoMatchRec | null>(
        `/matchmaking/ai-match?mode=${mode}`,
      );
      if (match) {
        setWelcomeMatch(match);
        playMatchSound();
      }
    } catch {
      // handled gracefully
    } finally {
      setLoadingAiMatch(false);
    }
  };

  const loadData = async (showLoader = false) => {
    if (showLoader) setLoadingHome(true);
    setFeedError('');
    try {
      const [discResult, postsResult] = await Promise.allSettled([
        apiRequest<{ items: StudentCard[] }>('/discovery/students?limit=8'),
        apiRequest<FeedPost[]>('/posts', { skipAuth: true }),
      ]);

      if (discResult.status === 'fulfilled') {
        setStudents(discResult.value?.items ?? []);
      } else if ((discResult.reason as any)?.status === 401) {
        router.replace('/login');
        return;
      }

      if (postsResult.status === 'fulfilled') {
        setPosts(postsResult.value ?? []);
      }

      if (discResult.status === 'rejected' && postsResult.status === 'rejected') {
        setFeedError('Could not load campus feed. Tap Retry to reload.');
      }
    } finally {
      setLoadingHome(false);
    }
  };

  useEffect(() => {
    loadData(true);

    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('unilink_welcome_match_data');
      if (cached) {
        try {
          setWelcomeMatch(JSON.parse(cached) as AutoMatchRec);
          return;
        } catch {
          localStorage.removeItem('unilink_welcome_match_data');
        }
      }

      if (localStorage.getItem('unilink_show_welcome_match') === 'true') {
        apiRequest<AutoMatchRec | null>('/matchmaking/ai-match')
          .then((match) => {
            if (match) setWelcomeMatch(match);
          })
          .catch(() => {});
      }
    }
  }, []);

  const handleConnectWelcomeMatch = async () => {
    if (!welcomeMatch) return;
    setConnectingMatch(true);
    try {
      const conv = await apiRequest<{ id: string }>(
        `/chat/direct/${welcomeMatch.student.userId}`,
        { method: 'POST' },
      );
      if (welcomeMatch.icebreaker) {
        await apiRequest(`/chat/conversations/${conv.id}/messages`, {
          method: 'POST',
          body: JSON.stringify({ content: welcomeMatch.icebreaker }),
        }).catch(() => {});
      }
      dismissWelcomeMatch();
      router.push(`/messages?conversationId=${conv.id}`);
    } catch {
      const targetId = welcomeMatch.student.userId;
      dismissWelcomeMatch();
      router.push(`/students/${targetId}`);
    } finally {
      setConnectingMatch(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPost.trim()) return;
    setPosting(true);
    setFeedError('');
    try {
      await apiRequest('/posts', {
        method: 'POST',
        body: JSON.stringify({
          content: newPost.trim(),
          tag: mode === 'FRIENDSHIP' ? 'Campus Life' : 'Connections',
        }),
      });
      setNewPost('');
      await loadData();
    } catch (err: any) {
      setFeedError(err?.message || 'Could not publish post. Please sign in again.');
    } finally {
      setPosting(false);
    }
  };

  const handleReact = async (postId: string) => {
    setFeedError('');
    try {
      await apiRequest(`/posts/${postId}/react`, { method: 'POST' });
      playNotificationSound();
      await loadData();
    } catch (err: any) {
      setFeedError(err?.message || 'Could not like post. Try signing in again.');
    }
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const content = (commentDrafts[postId] ?? '').trim();
    if (!content) return;
    setSubmittingComment((prev) => ({ ...prev, [postId]: true }));
    setFeedError('');
    try {
      await apiRequest(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content }),
      });
      playNotificationSound();
      setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
      setOpenComments((prev) => ({ ...prev, [postId]: true }));
      await loadData();
    } catch (err: any) {
      setFeedError(err?.message || 'Could not post comment. Try signing in again.');
    } finally {
      setSubmittingComment((prev) => ({ ...prev, [postId]: false }));
    }
  };

  if (loadingHome) {
    return <UniLinkPreloader message="Loading your UNIOSUN feed & matches..." />;
  }

  return (
    <div className="space-y-7 pt-2">
      {/* Headline */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#171525]">
            Let&apos;s find your <span className="text-[#6C5CE7]">Matches</span>
          </h1>
          <p className="text-sm text-[#65607C] mt-1">
            Connect across departments, levels &amp; study circles at UNIOSUN.
          </p>
        </div>

        {/* Segmented Toggle */}
        <div className="inline-flex bg-[#F6F4FF] p-1.5 rounded-full border border-[#6C5CE7]/15 self-start">
          <button
            onClick={() => setMode('FRIENDSHIP')}
            className={cn(
              'px-5 py-2 rounded-full text-xs font-bold transition-all',
              mode === 'FRIENDSHIP'
                ? 'bg-[#6C5CE7] text-white'
                : 'text-[#65607C] hover:text-[#171525]',
            )}
          >
            Make Friends
          </button>
          <button
            onClick={() => setMode('DATING')}
            className={cn(
              'px-5 py-2 rounded-full text-xs font-bold transition-all',
              mode === 'DATING'
                ? 'bg-[#6C5CE7] text-white'
                : 'text-[#65607C] hover:text-[#171525]',
            )}
          >
            Search Partners
          </button>
        </div>
      </div>

      {/* Story Circles Row */}
      <div className="flex items-center gap-4 overflow-x-auto no-scrollbar pb-1">
        <Link href="/profile" className="flex flex-col items-center gap-1.5 shrink-0 group">
          <div className="relative w-16 h-16 rounded-full bg-white border-2 border-dashed border-[#6C5CE7]/50 flex items-center justify-center text-[#6C5CE7] group-hover:bg-[#ECE8FF] transition">
            <Plus className="w-6 h-6" />
          </div>
          <span className="text-xs font-semibold text-[#65607C]">My Story</span>
        </Link>

        {students.map((s) => (
          <Link
            key={s.userId}
            href={`/students/${s.userId}`}
            className="flex flex-col items-center gap-1.5 shrink-0 group"
          >
            <div className="relative p-[2.5px] rounded-full bg-[#6C5CE7]">
              <img
                src={
                  s.avatarUrl ||
                  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80'
                }
                alt={s.fullName}
                className="w-15 h-15 rounded-full object-cover border-2 border-white"
              />
              {s.isOnline && (
                <span className="absolute bottom-0.5 right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              )}
            </div>
            <span className="text-xs font-semibold text-[#171525] max-w-[68px] truncate">
              {s.fullName.split(' ')[0]}
            </span>
          </Link>
        ))}
      </div>

      {feedError && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700 flex items-center justify-between gap-3">
          <span>{feedError}</span>
          <button
            type="button"
            onClick={() => loadData(true)}
            className="px-3 py-1 rounded-full bg-rose-600 text-white text-[11px] font-bold shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main 2-column Grid: Campus Feed + Quick Matchmaking CTA */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          {/* Post Composer */}
          <form
            onSubmit={handleCreatePost}
            className="bg-white rounded-[28px] p-4 shadow-sm border border-[#6C5CE7]/15 flex items-center gap-3"
          >
            <input
              value={newPost}
              onChange={(e) => setNewPost(e.target.value)}
              placeholder="Share a campus update, study question, or announcement..."
              className="flex-1 bg-[#F6F4FF] rounded-2xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]/40"
            />
            <button
              type="submit"
              disabled={posting || !newPost.trim()}
              className="w-11 h-11 rounded-2xl bg-[#6C5CE7] text-white flex items-center justify-center hover:bg-[#5848D6] transition disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          {/* Feed Posts */}
          {posts.map((post) => {
            const isLiked = Boolean(
              me && post.reactions?.some((r) => r.userId === me.id),
            );
            const commentsVisible = Boolean(openComments[post.id]);
            const comments = post.comments ?? [];

            return (
              <article
                key={post.id}
                className="bg-white rounded-[28px] p-5 shadow-sm border border-[#6C5CE7]/15 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  {/* Clickable Author -> opens their Student Profile */}
                  <Link
                    href={`/students/${post.author.id}`}
                    className="flex items-center gap-3 group"
                  >
                    <img
                      src={
                        post.author.profile?.avatarUrl ||
                        'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&auto=format&fit=crop&q=80'
                      }
                      alt={post.author.fullName}
                      className="w-11 h-11 rounded-full object-cover ring-2 ring-[#ECE8FF] group-hover:ring-[#6C5CE7] transition"
                    />
                    <div>
                      <p className="text-sm font-bold text-[#171525] group-hover:text-[#6C5CE7] flex items-center gap-1.5 transition">
                        {post.author.fullName}
                        {post.author.isStudentVerified && (
                          <ShieldCheck className="w-4 h-4 text-[#6C5CE7]" />
                        )}
                      </p>
                      <p className="text-xs text-[#65607C]">
                        {post.author.profile?.academicLevel?.levelNumber ?? 200}L ·{' '}
                        {post.author.profile?.department?.name ?? 'UNIOSUN'}
                      </p>
                    </div>
                  </Link>
                  {post.tag && (
                    <span className="px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-bold shrink-0">
                      {post.tag}
                    </span>
                  )}
                </div>

                <p className="text-sm sm:text-base text-[#171525] leading-relaxed">
                  {post.content}
                </p>

                <div className="flex items-center gap-5 pt-2 border-t border-[#F2EFFC]">
                  <button
                    type="button"
                    onClick={() => handleReact(post.id)}
                    className={cn(
                      'inline-flex items-center gap-1.5 text-xs font-bold transition',
                      isLiked ? 'text-[#6C5CE7]' : 'text-[#65607C] hover:text-[#6C5CE7]',
                    )}
                  >
                    <ThumbsUp className={cn('w-4 h-4', isLiked && 'fill-[#6C5CE7]')} />
                    {post._count.reactions} {post._count.reactions === 1 ? 'Like' : 'Likes'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#65607C] hover:text-[#6C5CE7] transition"
                  >
                    <MessageCircle className="w-4 h-4" />
                    {post._count.comments} {post._count.comments === 1 ? 'Comment' : 'Comments'}
                  </button>
                </div>

                {/* Inline Comments Section */}
                {commentsVisible && (
                  <div className="pt-3 border-t border-[#F2EFFC] space-y-3">
                    {comments.length === 0 ? (
                      <p className="text-xs text-[#65607C]">
                        No comments yet. Be the first to reply!
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {comments.map((c) => (
                          <div
                            key={c.id}
                            className="flex items-start gap-2.5 bg-[#F6F4FF] rounded-2xl p-3"
                          >
                            <Link href={`/students/${c.author.id}`} className="shrink-0">
                              <img
                                src={
                                  c.author.profile?.avatarUrl ||
                                  'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=120&auto=format&fit=crop&q=80'
                                }
                                alt={c.author.fullName}
                                className="w-8 h-8 rounded-full object-cover"
                              />
                            </Link>
                            <div className="min-w-0 flex-1">
                              <Link
                                href={`/students/${c.author.id}`}
                                className="text-xs font-extrabold text-[#171525] hover:text-[#6C5CE7]"
                              >
                                {c.author.fullName}
                                <span className="font-semibold text-[#65607C] ml-1.5">
                                  · {c.author.profile?.academicLevel?.levelNumber ?? 200}L{' '}
                                  {c.author.profile?.department?.code ?? ''}
                                </span>
                              </Link>
                              <p className="text-xs text-[#171525] mt-0.5 leading-relaxed">
                                {c.content}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      onSubmit={(e) => handleAddComment(e, post.id)}
                      className="flex items-center gap-2"
                    >
                      <input
                        value={commentDrafts[post.id] ?? ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        placeholder="Write a comment..."
                        className="flex-1 bg-[#F6F4FF] rounded-full px-4 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#6C5CE7]/40"
                      />
                      <button
                        type="submit"
                        disabled={submittingComment[post.id] || !(commentDrafts[post.id] ?? '').trim()}
                        className="px-4 py-2 rounded-full bg-[#6C5CE7] text-white text-xs font-bold hover:bg-[#5848D6] disabled:opacity-50"
                      >
                        Reply
                      </button>
                    </form>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Right Column: Matchmaking & Active Students */}
        <div className="space-y-5">
          <div className="rounded-[28px] p-6 bg-[#6C5CE7] text-white shadow-sm space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-xs font-bold">
              <Flame className="w-3.5 h-3.5" /> Daily Matchmaking
            </div>
            <h2 className="text-xl font-extrabold leading-snug">
              Discover your highest-compatibility UNIOSUN matches
            </h2>
            <p className="text-xs text-white/85 leading-relaxed">
              Ranked by shared interests, intentions, academic level, and department preferences.
            </p>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={triggerAiMatch}
                disabled={loadingAiMatch}
                className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-full bg-white text-[#6C5CE7] font-extrabold text-xs shadow-sm hover:bg-[#F6F4FF] transition disabled:opacity-60"
              >
                <Flame className="w-4 h-4" />
                {loadingAiMatch ? 'Finding Match...' : 'Instant Smart Match'}
              </button>
              <Link
                href={`/matchmaking?mode=${mode}`}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 rounded-full bg-white/15 text-white font-bold text-xs hover:bg-white/25 transition"
              >
                <Heart className="w-3.5 h-3.5 fill-white" />
                Browse Match Deck
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-[28px] p-5 shadow-sm border border-[#6C5CE7]/15 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#171525]">Nearby on Campus</h3>
              <Link href="/discover" className="text-xs font-bold text-[#6C5CE7]">
                View all
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {students.slice(0, 4).map((s) => (
                <Link
                  key={s.userId}
                  href={`/students/${s.userId}`}
                  className="relative h-36 rounded-2xl overflow-hidden group bg-[#ECE8FF] flex items-center justify-center"
                >
                  {s.avatarUrl ? (
                    <img
                      src={s.avatarUrl}
                      alt={s.fullName}
                      className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-[#6C5CE7] text-white font-extrabold text-xl flex items-center justify-center -mt-6">
                      {(s.fullName?.[0] ?? 'S').toUpperCase()}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-2.5 bg-black/55 text-white">
                    <p className="text-xs font-bold truncate">
                      {s.fullName.split(' ')[0]}, {s.age ?? 20}
                    </p>
                    <p className="text-[10px] text-white/80 truncate">
                      {s.academicLevel}L · {s.departmentCode}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
      {/* AI Auto-Match Welcome Popup Modal */}
      {welcomeMatch && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative w-full max-w-sm rounded-[32px] bg-white border border-[#6C5CE7]/20 p-6 text-center shadow-2xl space-y-4">
            <button
              type="button"
              onClick={dismissWelcomeMatch}
              aria-label="Close"
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#F6F4FF] text-[#65607C] hover:text-[#171525] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="space-y-1 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ECE8FF] text-[#6C5CE7] text-xs font-extrabold">
                <Flame className="w-3.5 h-3.5" /> {welcomeMatch.compatibilityScore}% Top Match
              </span>
              <h2 className="text-2xl font-extrabold text-[#171525]">
                UniConnect <span className="text-[#6C5CE7]">Matched You!</span>
              </h2>
            </div>

            <div className="relative h-52 rounded-[24px] overflow-hidden border border-[#6C5CE7]/15 bg-[#ECE8FF] flex items-center justify-center">
              {welcomeMatch.student.avatarUrl ? (
                <img
                  src={welcomeMatch.student.avatarUrl}
                  alt={welcomeMatch.student.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-20 h-20 rounded-full bg-[#6C5CE7] text-white font-extrabold text-3xl flex items-center justify-center -mt-8">
                  {(welcomeMatch.student.fullName?.[0] ?? 'U').toUpperCase()}
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 p-4 bg-black/55 text-white text-left">
                <p className="text-lg font-extrabold flex items-center gap-1.5">
                  {welcomeMatch.student.fullName}, {welcomeMatch.student.age}
                  {welcomeMatch.student.isVerified && (
                    <ShieldCheck className="w-4 h-4 text-[#C4B5FD]" />
                  )}
                </p>
                <p className="text-xs text-white/90">
                  {welcomeMatch.student.academicLevel}L · {welcomeMatch.student.departmentName}
                </p>
              </div>
            </div>

            {welcomeMatch.aiReason && (
              <div className="rounded-2xl bg-[#F6F4FF] p-3.5 text-left">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#6C5CE7] mb-1">
                  Why AI picked {welcomeMatch.student.fullName.split(' ')[0]}
                </p>
                <p className="text-xs text-[#171525] leading-relaxed">{welcomeMatch.aiReason}</p>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={connectingMatch}
                onClick={handleConnectWelcomeMatch}
                className="w-full py-3.5 rounded-full bg-[#6C5CE7] text-white font-bold text-sm hover:bg-[#5848D6] transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <UserPlus className="w-4 h-4" />
                {connectingMatch ? 'Connecting...' : 'Connect & Send AI Hello'}
              </button>
              <Link
                href={`/students/${welcomeMatch.student.userId}`}
                onClick={dismissWelcomeMatch}
                className="block w-full py-2.5 rounded-full bg-[#F6F4FF] text-[#6C5CE7] font-bold text-xs hover:bg-[#ECE8FF] transition"
              >
                View Full Profile
              </Link>
              <button
                type="button"
                onClick={dismissWelcomeMatch}
                className="w-full py-1.5 text-xs font-bold text-[#65607C] hover:text-[#171525]"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
