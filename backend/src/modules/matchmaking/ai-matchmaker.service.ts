import { Injectable, Logger } from '@nestjs/common';
import { RelationshipIntention } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { MatchingEngineService } from './matching-engine.service';

export interface AiMatchResult {
  compatibilityScore: number;
  aiReason: string;
  icebreaker: string;
  breakdown: any;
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

@Injectable()
export class AiMatchmakerService {
  private readonly logger = new Logger(AiMatchmakerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly matchingEngine: MatchingEngineService,
  ) {}

  async generateAiMatch(
    userId: string,
    mode?: RelationshipIntention,
  ): Promise<AiMatchResult | null> {
    const recs = await this.matchingEngine.generateRecommendations(userId, mode);
    if (!recs || recs.length === 0) return null;

    const top = recs[0];
    const me = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: {
          include: { department: true, faculty: true, academicLevel: true },
        },
        userInterests: { include: { interest: true } },
      },
    });

    const myName = me?.fullName?.split(' ')[0] ?? 'there';
    const myDept = me?.profile?.department?.name ?? 'UNIOSUN';
    const myLevel = me?.profile?.academicLevel?.levelNumber ?? 100;
    const matchFirst = top.student.fullName.split(' ')[0];
    const shared: string[] = top.breakdown?.sharedInterestNames ?? [];

    const fallback = this.buildSmartFallback(
      myName,
      myDept,
      myLevel,
      matchFirst,
      top.student.departmentName,
      top.student.academicLevel,
      top.compatibilityScore,
      shared,
    );

    const geminiKey = process.env.GEMINI_API_KEY;
    if (!geminiKey) {
      return {
        compatibilityScore: top.compatibilityScore,
        aiReason: fallback.aiReason,
        icebreaker: fallback.icebreaker,
        breakdown: top.breakdown,
        student: top.student,
      };
    }

    try {
      const prompt = [
        `You are UniLink AI Matchmaker for Osun State University (UNIOSUN).`,
        `Student A: ${myName}, ${myLevel}L ${myDept}.`,
        `Student B: ${matchFirst}, ${top.student.academicLevel}L ${top.student.departmentName} (${top.student.facultyName}).`,
        `Compatibility Score: ${top.compatibilityScore}%.`,
        `Shared interests: ${shared.length > 0 ? shared.join(', ') : 'Campus life & academics'}.`,
        `Student B bio: ${top.student.bio ?? 'UNIOSUN student'}.`,
        `Return ONLY valid JSON with two short keys: "aiReason" (1-2 friendly sentences explaining why they are a great match) and "icebreaker" (1 warm, natural opening message Student A can send to Student B).`,
      ].join('\n');

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        },
      );

      if (res.ok) {
        const json: any = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          const parsed = JSON.parse(text);
          if (parsed?.aiReason && parsed?.icebreaker) {
            return {
              compatibilityScore: top.compatibilityScore,
              aiReason: String(parsed.aiReason),
              icebreaker: String(parsed.icebreaker),
              breakdown: top.breakdown,
              student: top.student,
            };
          }
        }
      }
    } catch (err) {
      this.logger.warn(`Gemini AI fallback used: ${(err as Error).message}`);
    }

    return {
      compatibilityScore: top.compatibilityScore,
      aiReason: fallback.aiReason,
      icebreaker: fallback.icebreaker,
      breakdown: top.breakdown,
      student: top.student,
    };
  }

  private buildSmartFallback(
    myName: string,
    myDept: string,
    myLevel: number,
    matchFirst: string,
    matchDept: string,
    matchLevel: number,
    score: number,
    shared: string[],
  ) {
    const sameDept = myDept.toLowerCase() === matchDept.toLowerCase();
    const sharedText =
      shared.length > 0
        ? `shared interests in ${shared.slice(0, 2).join(' & ')}`
        : `aligned campus goals and vibes`;

    const deptReason = sameDept
      ? `You're both in ${matchDept} (${myLevel}L & ${matchLevel}L) — a great fit for coursemate connection and campus life.`
      : `Connecting ${myDept} (${myLevel}L) with ${matchDept} (${matchLevel}L) gives you fresh perspectives across UNIOSUN.`;

    const aiReason = `UniLink AI matched you with ${matchFirst} at ${score}% compatibility based on ${sharedText}. ${deptReason}`;

    const icebreaker = sameDept
      ? `Hey ${matchFirst}! UniLink AI matched us — I'm ${myName} (${myLevel}L ${myDept}). How's the semester going for you?`
      : `Hey ${matchFirst}! UniLink AI matched us across departments — I'm ${myName} from ${myDept}. Would love to connect!`;

    return { aiReason, icebreaker };
  }
}
