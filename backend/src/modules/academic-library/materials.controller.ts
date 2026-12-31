import { Body, Controller, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { MaterialStatus, UserRole } from '@prisma/client';
import { CurrentUser, Public, Roles } from '../../common/decorators';
import { PrismaService } from '../../database/prisma.service';

@ApiTags('Academic Library')
@Controller('academic-library')
export class MaterialsController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get('categories')
  @ApiOperation({ summary: 'List academic material categories' })
  listCategories() {
    return this.prisma.materialCategory.findMany({ orderBy: { name: 'asc' } });
  }

  @Public()
  @Get('materials')
  @ApiOperation({ summary: 'Browse and search approved academic materials' })
  listMaterials(
    @Query('departmentId') departmentId?: string,
    @Query('academicLevelId') academicLevelId?: string,
    @Query('courseId') courseId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('q') q?: string,
  ) {
    return this.prisma.material.findMany({
      where: {
        status: MaterialStatus.APPROVED,
        ...(departmentId ? { departmentId } : {}),
        ...(academicLevelId ? { academicLevelId } : {}),
        ...(courseId ? { courseId } : {}),
        ...(categoryId ? { categoryId } : {}),
        ...(q
          ? {
              OR: [
                { title: { contains: q, mode: 'insensitive' } },
                { description: { contains: q, mode: 'insensitive' } },
                { course: { code: { contains: q, mode: 'insensitive' } } },
              ],
            }
          : {}),
      },
      include: {
        department: true,
        academicLevel: true,
        course: true,
        category: true,
        uploader: { select: { id: true, fullName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @ApiBearerAuth()
  @Post('materials')
  @ApiOperation({ summary: 'Upload/submit a new academic material for moderation' })
  createMaterial(
    @CurrentUser('sub') userId: string,
    @Body()
    body: {
      title: string;
      description?: string;
      universityId: string;
      facultyId: string;
      departmentId: string;
      academicLevelId: string;
      courseId: string;
      categoryId: string;
      fileUrl: string;
      fileType?: string;
      fileSizeBytes?: number;
    },
  ) {
    return this.prisma.material.create({
      data: {
        ...body,
        uploaderId: userId,
        status: MaterialStatus.PENDING,
      },
    });
  }

  @ApiBearerAuth()
  @Post('materials/:id/bookmark')
  @ApiOperation({ summary: 'Toggle bookmark on an academic material' })
  async toggleBookmark(@CurrentUser('sub') userId: string, @Param('id') materialId: string) {
    const existing = await this.prisma.bookmark.findUnique({
      where: { userId_materialId: { userId, materialId } },
    });
    if (existing) {
      await this.prisma.bookmark.delete({ where: { id: existing.id } });
      return { bookmarked: false };
    }
    await this.prisma.bookmark.create({ data: { userId, materialId } });
    return { bookmarked: true };
  }

  @ApiBearerAuth()
  @Roles(UserRole.CONTENT_MODERATOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  @Patch('materials/:id/moderate')
  @ApiOperation({ summary: 'Approve or reject a submitted academic material' })
  moderate(
    @CurrentUser('sub') reviewerId: string,
    @Param('id') id: string,
    @Body() body: { status: MaterialStatus; rejectionReason?: string },
  ) {
    return this.prisma.material.update({
      where: { id },
      data: {
        status: body.status,
        reviewerId,
        rejectionReason: body.rejectionReason ?? null,
      },
    });
  }

  @Public()
  @Post('materials/:id/summarize')
  @ApiOperation({ summary: 'Generate a deep AI study summary, visual concept map, and exam prep for a PDF' })
  async summarizeMaterial(@Param('id') id: string) {
    const material = await this.prisma.material.findUnique({
      where: { id },
      include: {
        course: true,
        department: true,
        academicLevel: true,
        category: true,
      },
    });

    if (!material) {
      throw new NotFoundException('Material not found');
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const driveMatch = material.fileUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);

    if (geminiKey) {
      try {
        const parts: any[] = [];
        if (driveMatch && material.fileType === 'application/pdf') {
          const dlUrl = `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
          const fileRes = await fetch(dlUrl, { redirect: 'follow' });
          const contentType = fileRes.headers.get('content-type') || '';
          if (fileRes.ok && contentType.includes('pdf')) {
            const buf = Buffer.from(await fileRes.arrayBuffer());
            if (buf.length > 0 && buf.length <= 12 * 1024 * 1024) {
              parts.push({
                inlineData: {
                  mimeType: 'application/pdf',
                  data: buf.toString('base64'),
                },
              });
            }
          }
        }

        parts.push({
          text: [
            `You are UniLink AI Study Tutor for Osun State University (UNIOSUN) students.`,
            `Create a thorough, exam-ready breakdown of this ${material.academicLevel.label} ${material.course.code} (${material.department.name}) ${material.category.name} titled "${material.title}".`,
            `Return ONLY valid JSON with these exact keys:`,
            `- "summary": string (4-5 rich sentences explaining the entire document clearly)`,
            `- "sections": Array<{ heading: string, explanation: string }> (4 structured deep-dive sections)`,
            `- "keyTerms": Array<{ term: string, definition: string }> (5 important terms/formulas with concise definitions)`,
            `- "examQuestions": Array<{ question: string, answer: string }> (4 likely UNIOSUN exam questions with concise model answers)`,
            `- "visualMap": { center: string, branches: Array<{ title: string, points: string[] }> } (4 main branches, 2-3 short points each, for an SVG concept map diagram)`,
            `- "processFlow": Array<{ step: number, label: string, detail: string }> (4 sequential steps for a visual flowchart diagram)`,
            `- "studyTip": string (1 practical exam tip)`,
          ].join('\n'),
        });

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts }],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          },
        );

        if (res.ok) {
          const json: any = await res.json();
          const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const parsed = JSON.parse(text);
            return {
              materialId: material.id,
              title: material.title,
              courseCode: material.course.code,
              departmentName: material.department.name,
              levelLabel: material.academicLevel.label,
              poweredBy: 'Gemini 2.5 Flash (Deep PDF Reader)',
              ...parsed,
            };
          }
        }
      } catch {
        // Fall through to structured study guide fallback
      }
    }

    const topic = material.title;
    const code = material.course.code;
    const dept = material.department.name;

    return {
      materialId: material.id,
      title: material.title,
      courseCode: code,
      departmentName: dept,
      levelLabel: material.academicLevel.label,
      poweredBy: 'UniLink Study AI (add GEMINI_API_KEY in backend/.env for full deep PDF page reading)',
      summary: `"${topic}" is a key ${material.academicLevel.label} ${code} resource in ${dept} at UNIOSUN. It introduces the foundational concepts, classifications, and practical applications tested in UNIOSUN continuous assessments and semester examinations. Reviewing the structured breakdown, visual map, and practice questions below will help you master the material quickly.`,
      keyTakeaways: [
        `Master the core definitions and scope of ${code} in "${topic}".`,
        `Understand the key mechanisms, classifications, and worked examples.`,
        `Review the Visual Concept Map and practice UNIOSUN exam questions.`,
      ],
      sections: [
        {
          heading: `1. Core Foundations of ${code}`,
          explanation: `Establishes the primary definitions, scope, and theoretical framework covered in "${topic}". Pay special attention to how core terms connect to earlier lectures.`,
        },
        {
          heading: '2. Key Mechanisms, Classifications & Principles',
          explanation: `Breaks down the major categories, laws, or biological/mathematical processes introduced in this unit and how they behave under exam scenarios.`,
        },
        {
          heading: '3. Worked Examples & Practical Applications',
          explanation: `Shows how to apply formulas, diagrams, or structured arguments step-by-step — the exact format UNIOSUN examiners award full marks for.`,
        },
        {
          heading: '4. High-Yield Exam Revision Points',
          explanation: `Highlights frequently tested comparisons, edge cases, and definitions to memorize before CBT or written exams.`,
        },
      ],
      keyTerms: [
        { term: `${code} Core Concept`, definition: `The central principle introduced in "${topic}" that anchors the rest of the chapter.` },
        { term: 'Classification / Structure', definition: `How sub-topics or components are grouped and distinguished in ${dept}.` },
        { term: 'Mechanism / Process', definition: `The step-by-step sequence explaining how inputs lead to observed outcomes.` },
        { term: 'Exam Keywords', definition: `Exact technical terminology expected by UNIOSUN lecturers in written answers.` },
      ],
      examQuestions: [
        {
          question: `Define the main concept in "${topic}" and explain its relevance in ${code}.`,
          answer: `Start with a concise textbook definition, name 2–3 core components, and give one concrete example from lecture notes.`,
        },
        {
          question: `Outline the key stages or classifications discussed in "${topic}".`,
          answer: `Present the stages in numbered order, stating the role and outcome of each stage clearly.`,
        },
        {
          question: `Differentiate between the major categories or mechanisms covered in this ${code} unit.`,
          answer: `Use a clear 2-column comparison table covering definition, mechanism, and examples.`,
        },
        {
          question: `Describe a practical application or worked example from "${topic}".`,
          answer: `State the governing principle/formula first, substitute known values or steps, and conclude with the final result.`,
        },
      ],
      visualMap: {
        center: `${code}: ${topic.slice(0, 28)}`,
        branches: [
          { title: 'Definitions', points: ['Core terms', 'Scope & goals'] },
          { title: 'Key Concepts', points: ['Main principles', 'Classifications'] },
          { title: 'Applications', points: ['Worked examples', 'Real scenarios'] },
          { title: 'Exam Prep', points: ['Past Q patterns', 'Quick recall'] },
        ],
      },
      processFlow: [
        { step: 1, label: 'Grasp Terms', detail: `Learn ${code} definitions` },
        { step: 2, label: 'Map Concepts', detail: 'Link principles visually' },
        { step: 3, label: 'Work Examples', detail: 'Practice step-by-step' },
        { step: 4, label: 'Test Yourself', detail: 'Solve UNIOSUN Past Qs' },
      ],
      studyTip: `Switch to the Visual Map tab to memorize the structure at a glance, then use the Chat tab to quiz yourself on "${topic}"!`,
    };
  }

  @Public()
  @Post('materials/:id/chat')
  @ApiOperation({ summary: 'Chat with UniLink AI Tutor about a specific PDF material' })
  async chatWithMaterial(
    @Param('id') id: string,
    @Body() body: { message: string; history?: { role: 'user' | 'assistant'; content: string }[] },
  ) {
    const material = await this.prisma.material.findUnique({
      where: { id },
      include: { course: true, department: true, academicLevel: true, category: true },
    });

    if (!material) {
      throw new NotFoundException('Material not found');
    }

    const question = (body?.message ?? '').trim();
    if (!question) {
      return { reply: 'Ask me anything about this document — definitions, simple explanations, or practice quiz questions!' };
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    const driveMatch = material.fileUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);

    if (geminiKey) {
      try {
        const parts: any[] = [];
        if (driveMatch && material.fileType === 'application/pdf') {
          const dlUrl = `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`;
          const fileRes = await fetch(dlUrl, { redirect: 'follow' });
          const contentType = fileRes.headers.get('content-type') || '';
          if (fileRes.ok && contentType.includes('pdf')) {
            const buf = Buffer.from(await fileRes.arrayBuffer());
            if (buf.length > 0 && buf.length <= 12 * 1024 * 1024) {
              parts.push({
                inlineData: {
                  mimeType: 'application/pdf',
                  data: buf.toString('base64'),
                },
              });
            }
          }
        }

        const historyText = (body.history ?? [])
          .slice(-6)
          .map((h) => `${h.role === 'user' ? 'Student' : 'Tutor'}: ${h.content}`)
          .join('\n');

        parts.push({
          text: [
            `You are UniLink AI Tutor helping a UNIOSUN ${material.academicLevel.label} student understand "${material.title}" (${material.course.code} - ${material.department.name}).`,
            historyText ? `Recent conversation:\n${historyText}` : '',
            `Student question: ${question}`,
            `Answer clearly, concisely, and accurately based on the PDF content. Use bullet points or numbered steps where helpful.`,
          ]
            .filter(Boolean)
            .join('\n\n'),
        });

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts }] }),
          },
        );

        if (res.ok) {
          const json: any = await res.json();
          const reply = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (reply) {
            return { reply, poweredBy: 'Gemini 2.5 Flash' };
          }
        }
      } catch {
        // fall through to structured tutor response
      }
    }

    const qLower = question.toLowerCase();
    let reply = '';
    if (qLower.includes('quiz') || qLower.includes('mcq') || qLower.includes('test')) {
      reply = `Here are 3 quick ${material.course.code} practice questions on "${material.title}":\n\n1. What is the primary concept introduced in "${material.title}" and why is it essential in ${material.department.name}?\n2. List the main stages or classifications covered in this unit in order.\n3. Give one real-world or exam-style application of this ${material.course.code} topic.\n\nReply with your answers and I'll help you review them! (Add GEMINI_API_KEY in backend/.env for full page-by-page PDF quiz generation.)`;
    } else if (qLower.includes('simple') || qLower.includes('explain')) {
      reply = `Simple breakdown of "${material.title}" (${material.course.code}):\n\n• Think of it in 3 layers: (1) Core Definitions, (2) How the parts/steps interact, and (3) How to apply it in UNIOSUN exam problems.\n• Start by memorizing the key terms in the Summary tab, then trace the 4-step Visual Map.\n\n(Add GEMINI_API_KEY in backend/.env so I can read every exact page and paragraph of this PDF for you!)`;
    } else {
      reply = `Great question on "${material.title}" (${material.course.code} · ${material.academicLevel.label})!\n\nTo tackle "${question}" effectively:\n• Anchor your answer in the core definition from ${material.course.code}.\n• Break your explanation into 2–3 clear bullet points with a concrete example.\n• Check the Visual Map tab for how this fits into the full topic.\n\nTip: Add a free GEMINI_API_KEY to backend/.env to unlock full deep PDF Q&A with Gemini 2.5 Flash.`;
    }

    return { reply, poweredBy: 'UniLink Study AI' };
  }
}
