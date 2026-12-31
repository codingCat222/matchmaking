import {
  AccountStatus,
  CommunityScope,
  Gender,
  MaterialStatus,
  PrismaClient,
  ProfileVisibility,
  RelationshipIntention,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding UniLink database for Osun State University (UNIOSUN)...');

  // 1. Platform Settings (configurable matchmaking weights per SRS 6.3)
  await prisma.platformSetting.upsert({
    where: { key: 'matchmaking_weights' },
    update: {},
    create: {
      key: 'matchmaking_weights',
      value: {
        sharedInterests: 0.25,
        connectionIntentions: 0.25,
        ageCompatibility: 0.2,
        academicLevel: 0.1,
        departmentFaculty: 0.1,
        otherPreferences: 0.1,
      },
    },
  });

  // 2. University: Osun State University (UNIOSUN)
  const uniosun = await prisma.university.upsert({
    where: { shortName: 'UNIOSUN' },
    update: {},
    create: {
      name: 'Osun State University',
      shortName: 'UNIOSUN',
      emailDomain: 'uniosun.edu.ng',
      city: 'Osogbo',
      state: 'Osun State',
      country: 'Nigeria',
    },
  });

  // 3. Academic Levels
  const levelNumbers = [100, 200, 300, 400, 500];
  const levels: Record<number, { id: string; levelNumber: number; label: string }> = {};
  for (const num of levelNumbers) {
    levels[num] = await prisma.academicLevel.upsert({
      where: {
        universityId_levelNumber: { universityId: uniosun.id, levelNumber: num },
      },
      update: {},
      create: {
        universityId: uniosun.id,
        levelNumber: num,
        label: `${num} Level`,
      },
    });
  }

  // 4. Faculties & Departments
  const facultySpecs = [
    {
      name: 'Faculty of Computing and Information Technology',
      code: 'FCIT',
      departments: [
        { name: 'Software Engineering', code: 'SEN' },
        { name: 'Computer Science', code: 'CSC' },
        { name: 'Cybersecurity', code: 'CYB' },
        { name: 'Information Technology', code: 'IFT' },
      ],
    },
    {
      name: 'Faculty of Engineering and Environmental Sciences',
      code: 'FEES',
      departments: [
        { name: 'Electrical and Electronic Engineering', code: 'EEE' },
        { name: 'Mechanical Engineering', code: 'MEE' },
        { name: 'Civil Engineering', code: 'CVE' },
      ],
    },
    {
      name: 'Faculty of Basic and Applied Sciences',
      code: 'FBAS',
      departments: [
        { name: 'Biochemistry', code: 'BCH' },
        { name: 'Microbiology', code: 'MCB' },
      ],
    },
    {
      name: 'Faculty of Management Sciences',
      code: 'FMS',
      departments: [
        { name: 'Accounting', code: 'ACC' },
        { name: 'Business Administration', code: 'BUS' },
      ],
    },
    {
      name: 'Faculty of Humanities and Culture',
      code: 'FHC',
      departments: [
        { name: 'Mass Communication', code: 'MAC' },
        { name: 'English and International Studies', code: 'EIS' },
      ],
    },
    {
      name: 'Faculty of Law',
      code: 'LAW',
      departments: [{ name: 'Law', code: 'LAW' }],
    },
  ];

  const facultiesByCode: Record<string, string> = {};
  const departmentsByCode: Record<string, { id: string; facultyId: string }> = {};

  for (const fac of facultySpecs) {
    const createdFac = await prisma.faculty.upsert({
      where: {
        universityId_code: { universityId: uniosun.id, code: fac.code },
      },
      update: {},
      create: {
        universityId: uniosun.id,
        name: fac.name,
        code: fac.code,
      },
    });
    facultiesByCode[fac.code] = createdFac.id;

    for (const dept of fac.departments) {
      const createdDept = await prisma.department.upsert({
        where: {
          facultyId_code: { facultyId: createdFac.id, code: dept.code },
        },
        update: {},
        create: {
          universityId: uniosun.id,
          facultyId: createdFac.id,
          name: dept.name,
          code: dept.code,
        },
      });
      departmentsByCode[dept.code] = { id: createdDept.id, facultyId: createdFac.id };
    }
  }

  // 5. Courses
  const courseSpecs = [
    { dept: 'SEN', level: 100, code: 'SEN 101', title: 'Introduction to Software Engineering' },
    { dept: 'SEN', level: 200, code: 'SEN 201', title: 'Software Requirements & Design' },
    { dept: 'SEN', level: 300, code: 'SEN 301', title: 'Software Architecture & Patterns' },
    { dept: 'SEN', level: 400, code: 'SEN 401', title: 'Enterprise Web & Mobile Systems' },
    { dept: 'CSC', level: 100, code: 'CSC 102', title: 'Introduction to Problem Solving' },
    { dept: 'CSC', level: 200, code: 'CSC 204', title: 'Data Structures & Algorithms' },
    { dept: 'CYB', level: 200, code: 'CYB 201', title: 'Fundamentals of Cybersecurity' },
    { dept: 'EEE', level: 300, code: 'EEE 305', title: 'Digital Signal Processing' },
    { dept: 'MAC', level: 200, code: 'MAC 202', title: 'Campus Journalism & Digital Media' },
    { dept: 'LAW', level: 400, code: 'LAW 401', title: 'Constitutional & Equity Law' },
  ];

  const coursesByCode: Record<string, string> = {};
  for (const c of courseSpecs) {
    const dept = departmentsByCode[c.dept];
    const course = await prisma.course.upsert({
      where: { departmentId_code: { departmentId: dept.id, code: c.code } },
      update: {},
      create: {
        departmentId: dept.id,
        academicLevelId: levels[c.level].id,
        code: c.code,
        title: c.title,
      },
    });
    coursesByCode[c.code] = course.id;
  }

  // 6. Interests
  const interestSpecs = [
    { name: 'Music', category: 'Arts', icon: 'music' },
    { name: 'Tech & Coding', category: 'Academic', icon: 'code' },
    { name: 'Photography', category: 'Creative', icon: 'camera' },
    { name: 'Football', category: 'Sports', icon: 'trophy' },
    { name: 'Books', category: 'Lifestyle', icon: 'book' },
    { name: 'Gaming', category: 'Entertainment', icon: 'gamepad' },
    { name: 'Walks', category: 'Lifestyle', icon: 'footprints' },
    { name: 'Memes', category: 'Social', icon: 'smile' },
    { name: 'Art & Design', category: 'Creative', icon: 'palette' },
    { name: 'Movies', category: 'Entertainment', icon: 'film' },
    { name: 'Fitness', category: 'Sports', icon: 'dumbbell' },
    { name: 'Afrobeats', category: 'Arts', icon: 'headphones' },
    { name: 'Travel', category: 'Lifestyle', icon: 'compass' },
    { name: 'Entrepreneurship', category: 'Career', icon: 'briefcase' },
    { name: 'AI & Robotics', category: 'Academic', icon: 'cpu' },
    { name: 'Writing', category: 'Creative', icon: 'pen' },
  ];

  const interestsByName: Record<string, string> = {};
  for (const item of interestSpecs) {
    const created = await prisma.interest.upsert({
      where: { name: item.name },
      update: {},
      create: item,
    });
    interestsByName[item.name] = created.id;
  }

  // 7. Material Categories (SRS 8.2)
  const categoryNames = [
    'Lecture Notes',
    'PDF Textbooks',
    'Course Materials',
    'Past Examination Questions',
    'Lecture Slides',
    'Course Outlines',
    'Assignments',
    'Tutorials',
    'Study Guides',
    'Recommended Reading',
  ];
  const categoriesByName: Record<string, string> = {};
  for (const name of categoryNames) {
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const created = await prisma.materialCategory.upsert({
      where: { slug },
      update: {},
      create: { name, slug },
    });
    categoriesByName[name] = created.id;
  }

  // 8. Demo Users & Student Profiles
  const passwordHash = await bcrypt.hash('Password123!', 10);

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@uniosun.edu.ng' },
    update: {},
    create: {
      email: 'admin@uniosun.edu.ng',
      passwordHash,
      fullName: 'Dr. Adebayo Ogunbiyi',
      role: UserRole.SUPER_ADMIN,
      status: AccountStatus.ACTIVE,
      isEmailVerified: true,
      isStudentVerified: true,
      isOnline: true,
    },
  });

  const demoStudents = [
    {
      email: 'ada.okafor@students.uniosun.edu.ng',
      fullName: 'Adaeze Okafor',
      gender: Gender.FEMALE,
      dob: new Date('2005-04-12'),
      dept: 'SEN',
      level: 200,
      matric: 'UNI/2024/SEN/0014',
      intention: RelationshipIntention.BOTH,
      preferredGenders: [Gender.MALE, Gender.FEMALE],
      bio: '200L Software Engineering student at UNIOSUN. Building web apps by day, exploring Afrobeats playlists and campus photography by evening.',
      idealPartner: 'Someone curious, kind, ambitious, and always down for late-night study sessions or good conversation.',
      avatarUrl: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=600&auto=format&fit=crop&q=80',
      interests: ['Tech & Coding', 'Music', 'Photography', 'Books', 'Walks', 'Afrobeats'],
      skills: ['TypeScript', 'React', 'UI Design'],
      isOnline: true,
    },
    {
      email: 'tunde.adeyemi@students.uniosun.edu.ng',
      fullName: 'Tunde Adeyemi',
      gender: Gender.MALE,
      dob: new Date('2004-08-21'),
      dept: 'SEN',
      level: 300,
      matric: 'UNI/2023/SEN/0042',
      intention: RelationshipIntention.BOTH,
      preferredGenders: [Gender.FEMALE],
      bio: '300L Software Engineering lead at Osogbo Campus. Love mentoring 100L/200L devs, football weekends, and clean architecture.',
      idealPartner: 'Warm, driven, loves music and spontaneous campus walks.',
      avatarUrl: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&auto=format&fit=crop&q=80',
      interests: ['Tech & Coding', 'Music', 'Football', 'Walks', 'Afrobeats', 'Entrepreneurship'],
      skills: ['NestJS', 'PostgreSQL', 'Docker'],
      isOnline: true,
    },
    {
      email: 'zainab.bello@students.uniosun.edu.ng',
      fullName: 'Zainab Bello',
      gender: Gender.FEMALE,
      dob: new Date('2006-02-18'),
      dept: 'SEN',
      level: 100,
      matric: 'UNI/2025/SEN/0109',
      intention: RelationshipIntention.FRIENDSHIP,
      preferredGenders: [Gender.MALE, Gender.FEMALE],
      bio: 'Fresh 100L Software Engineering student looking to connect with senior coursemates, study partners, and creative friends across UNIOSUN!',
      idealPartner: 'Friendly mentors and study buddies who share notes and good vibes.',
      avatarUrl: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=600&auto=format&fit=crop&q=80',
      interests: ['Tech & Coding', 'Books', 'Memes', 'Art & Design', 'Music'],
      skills: ['HTML/CSS', 'Python', 'Figma'],
      isOnline: true,
    },
    {
      email: 'david.ogunleye@students.uniosun.edu.ng',
      fullName: 'David Ogunleye',
      gender: Gender.MALE,
      dob: new Date('2003-11-05'),
      dept: 'CSC',
      level: 400,
      matric: 'UNI/2022/CSC/0088',
      intention: RelationshipIntention.DATING,
      preferredGenders: [Gender.FEMALE],
      bio: 'Final-year Computer Science student researching AI & Robotics. Coffee enthusiast, bookworm, and amateur street photographer.',
      idealPartner: 'Thoughtful, expressive, enjoys books, tech talks, and creative projects.',
      avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&auto=format&fit=crop&q=80',
      interests: ['AI & Robotics', 'Photography', 'Books', 'Tech & Coding', 'Movies'],
      skills: ['Python', 'Machine Learning', 'Algorithms'],
      isOnline: false,
    },
    {
      email: 'chidinma.eze@students.uniosun.edu.ng',
      fullName: 'Chidinma Eze',
      gender: Gender.FEMALE,
      dob: new Date('2005-07-30'),
      dept: 'MAC',
      level: 200,
      matric: 'UNI/2024/MAC/0031',
      intention: RelationshipIntention.BOTH,
      preferredGenders: [Gender.MALE],
      bio: 'Mass Communication storyteller & campus radio host. Always hunting for great podcasts, travel spots, and visual stories.',
      idealPartner: 'Confident, funny, and supportive of big dreams.',
      avatarUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&auto=format&fit=crop&q=80',
      interests: ['Photography', 'Writing', 'Music', 'Travel', 'Afrobeats', 'Movies'],
      skills: ['Public Speaking', 'Content Strategy', 'Video Editing'],
      isOnline: true,
    },
    {
      email: 'samuel.akinola@students.uniosun.edu.ng',
      fullName: 'Samuel Akinola',
      gender: Gender.MALE,
      dob: new Date('2004-01-24'),
      dept: 'EEE',
      level: 300,
      matric: 'UNI/2023/EEE/0054',
      intention: RelationshipIntention.BOTH,
      preferredGenders: [Gender.FEMALE, Gender.MALE],
      bio: '300L Electrical Engineering builder. Into embedded systems, gym sessions, gaming nights, and Afrobeats.',
      idealPartner: 'Easygoing, ambitious, and fun to be around.',
      avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&auto=format&fit=crop&q=80',
      interests: ['Fitness', 'Gaming', 'Afrobeats', 'AI & Robotics', 'Football'],
      skills: ['Arduino', 'Circuit Design', 'MATLAB'],
      isOnline: true,
    },
    {
      email: 'blessing.oni@students.uniosun.edu.ng',
      fullName: 'Blessing Oni',
      gender: Gender.FEMALE,
      dob: new Date('2003-06-14'),
      dept: 'LAW',
      level: 400,
      matric: 'UNI/2022/LAW/0019',
      intention: RelationshipIntention.FRIENDSHIP,
      preferredGenders: [Gender.MALE, Gender.FEMALE],
      bio: '400L Law student at Ifetedo Campus. Moot court advocate, avid reader, and lover of quiet evening walks.',
      idealPartner: 'Intellectually curious friends and meaningful connections across faculties.',
      avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop&q=80',
      interests: ['Books', 'Writing', 'Walks', 'Travel', 'Music'],
      skills: ['Legal Research', 'Debate', 'Negotiation'],
      isOnline: false,
    },
    {
      email: 'ibrahim.yusuf@students.uniosun.edu.ng',
      fullName: 'Ibrahim Yusuf',
      gender: Gender.MALE,
      dob: new Date('2005-09-09'),
      dept: 'CYB',
      level: 200,
      matric: 'UNI/2024/CYB/0067',
      intention: RelationshipIntention.BOTH,
      preferredGenders: [Gender.FEMALE],
      bio: '200L Cybersecurity student & CTF player. Passionate about securing web apps, gaming, and late-night memes.',
      idealPartner: 'Smart, humorous, and shares a love for tech or music.',
      avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=600&auto=format&fit=crop&q=80',
      interests: ['Tech & Coding', 'Gaming', 'Memes', 'Music', 'Walks'],
      skills: ['Linux', 'Network Security', 'Python'],
      isOnline: true,
    },
  ];

  const createdUsers: Record<string, string> = {};

  for (const s of demoStudents) {
    const dept = departmentsByCode[s.dept];
    const user = await prisma.user.upsert({
      where: { email: s.email },
      update: {},
      create: {
        email: s.email,
        passwordHash,
        fullName: s.fullName,
        role: UserRole.VERIFIED_STUDENT,
        status: AccountStatus.ACTIVE,
        isEmailVerified: true,
        isStudentVerified: true,
        isOnline: s.isOnline,
        profile: {
          create: {
            gender: s.gender,
            dateOfBirth: s.dob,
            avatarUrl: s.avatarUrl,
            matricNumber: s.matric,
            universityId: uniosun.id,
            facultyId: dept.facultyId,
            departmentId: dept.id,
            academicLevelId: levels[s.level].id,
            bio: s.bio,
            idealPartner: s.idealPartner,
            hobbies: s.interests.slice(0, 3),
            skills: s.skills,
            relationshipIntention: s.intention,
            visibility: ProfileVisibility.UNIVERSITY_ONLY,
            showOnlineStatus: true,
          },
        },
        matchPreference: {
          create: {
            isEnabled: true,
            intention: s.intention,
            preferredGenders: s.preferredGenders,
            minAge: 18,
            maxAge: 28,
            preferSameDepartment: false,
            preferSameFaculty: false,
          },
        },
      },
    });

    createdUsers[s.email] = user.id;

    for (const interestName of s.interests) {
      const interestId = interestsByName[interestName];
      if (interestId) {
        await prisma.userInterest.upsert({
          where: { userId_interestId: { userId: user.id, interestId } },
          update: {},
          create: { userId: user.id, interestId },
        });
      }
    }
  }

  // 9. Pre-seed one like from Tunde -> Adaeze so Adaeze can trigger an instant "It's a Match!" when liking Tunde
  const adaId = createdUsers['ada.okafor@students.uniosun.edu.ng'];
  const tundeId = createdUsers['tunde.adeyemi@students.uniosun.edu.ng'];
  const zainabId = createdUsers['zainab.bello@students.uniosun.edu.ng'];

  if (adaId && tundeId) {
    await prisma.like.upsert({
      where: { fromUserId_toUserId: { fromUserId: tundeId, toUserId: adaId } },
      update: {},
      create: { fromUserId: tundeId, toUserId: adaId, action: 'LIKE' },
    });
  }

  // 10. Seed Academic Materials
  const existingMaterials = await prisma.material.count();
  if (existingMaterials === 0 && tundeId) {
    const senDept = departmentsByCode['SEN'];
    const cscDept = departmentsByCode['CSC'];
    await prisma.material.createMany({
      data: [
        {
          title: 'SEN 201 Complete Lecture Notes — Requirements Engineering & UML',
          description: 'Comprehensive UNIOSUN 200L Software Engineering lecture notes covering SRS, Use Cases, and Domain Modeling.',
          universityId: uniosun.id,
          facultyId: senDept.facultyId,
          departmentId: senDept.id,
          academicLevelId: levels[200].id,
          courseId: coursesByCode['SEN 201'],
          categoryId: categoriesByName['Lecture Notes'],
          uploaderId: tundeId,
          reviewerId: adminUser.id,
          fileUrl: '/sample-materials/sen201-lecture-notes.pdf',
          fileType: 'application/pdf',
          fileSizeBytes: 2450000,
          status: MaterialStatus.APPROVED,
          downloadCount: 128,
          viewCount: 312,
        },
        {
          title: 'SEN 101 Past Examination Questions (2019–2025)',
          description: 'Compiled first-semester examination past questions with worked marking guide for 100L Software Engineering.',
          universityId: uniosun.id,
          facultyId: senDept.facultyId,
          departmentId: senDept.id,
          academicLevelId: levels[100].id,
          courseId: coursesByCode['SEN 101'],
          categoryId: categoriesByName['Past Examination Questions'],
          uploaderId: tundeId,
          reviewerId: adminUser.id,
          fileUrl: '/sample-materials/sen101-past-questions.pdf',
          fileType: 'application/pdf',
          fileSizeBytes: 1840000,
          status: MaterialStatus.APPROVED,
          downloadCount: 204,
          viewCount: 489,
        },
        {
          title: 'CSC 204 Data Structures & Algorithms Study Guide',
          description: 'Trees, graphs, sorting complexity tables, and lab assignments for 200L FCIT students.',
          universityId: uniosun.id,
          facultyId: cscDept.facultyId,
          departmentId: cscDept.id,
          academicLevelId: levels[200].id,
          courseId: coursesByCode['CSC 204'],
          categoryId: categoriesByName['Study Guides'],
          uploaderId: adaId,
          reviewerId: adminUser.id,
          fileUrl: '/sample-materials/csc204-study-guide.pdf',
          fileType: 'application/pdf',
          fileSizeBytes: 3120000,
          status: MaterialStatus.APPROVED,
          downloadCount: 95,
          viewCount: 210,
        },
      ],
    });
  }

  // 11. Seed Study Groups & Communities
  const existingGroups = await prisma.studyGroup.count();
  if (existingGroups === 0 && adaId && tundeId && zainabId) {
    const senDept = departmentsByCode['SEN'];
    const sg = await prisma.studyGroup.create({
      data: {
        name: 'UNIOSUN SEN 201 & 301 Architecture Circle',
        description: 'Weekly collaborative review of software requirements, system design, and exam prep.',
        universityId: uniosun.id,
        departmentId: senDept.id,
        courseId: coursesByCode['SEN 201'],
        creatorId: tundeId,
        members: {
          create: [
            { userId: tundeId, role: 'ADMIN' },
            { userId: adaId, role: 'MEMBER' },
            { userId: zainabId, role: 'MEMBER' },
          ],
        },
      },
    });
    console.log(`Created study group: ${sg.name}`);
  }

  const existingCommunities = await prisma.community.count();
  if (existingCommunities === 0 && adaId && tundeId) {
    const senDept = departmentsByCode['SEN'];
    const comm = await prisma.community.create({
      data: {
        name: 'Software Engineering Hub — UNIOSUN',
        slug: 'uniosun-software-engineering',
        description: 'Connect across 100L to 400L Software Engineering students for hackathons, notes, and mentorship.',
        scope: CommunityScope.DEPARTMENT,
        universityId: uniosun.id,
        facultyId: senDept.facultyId,
        departmentId: senDept.id,
        creatorId: tundeId,
        members: {
          create: [
            { userId: tundeId, role: 'ADMIN' },
            { userId: adaId, role: 'MEMBER' },
          ],
        },
      },
    });

    await prisma.post.createMany({
      data: [
        {
          authorId: tundeId,
          communityId: comm.id,
          tag: 'Study',
          content: 'Just uploaded the updated SEN 201 Requirements Engineering notes and past questions to the UniLink Library! Good luck to everyone prepping for mid-semester tests.',
        },
        {
          authorId: adaId,
          communityId: comm.id,
          tag: 'Campus Life',
          content: 'If you could build one app to make life at UNIOSUN Osogbo campus easier, what would it be? Drop your ideas below!',
        },
      ],
    });
  }

  console.log('Seed complete! Demo student login: ada.okafor@students.uniosun.edu.ng / Password123!');
  console.log('Admin login: admin@uniosun.edu.ng / Password123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
