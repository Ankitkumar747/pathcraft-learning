export interface LandingTemplateCard {
  id: string;
  title: string;
  mode: 'skill' | 'academic';
  category: string;
  skillLevel: string;
  description: string;
  stageCount: number;
  topicCount: number;
}

export interface LandingProductPreview extends LandingTemplateCard {
  stages: Array<{ id: string; title: string; topicTitle: string }>;
}

export const LANDING_FEATURED_TEMPLATES: LandingTemplateCard[] = [
  {
    id: 'tpl_skill_frontend',
    title: 'Frontend Web Development Mastery',
    mode: 'skill',
    category: 'Web Development',
    skillLevel: 'Beginner',
    description:
      'Go from semantic HTML and modern CSS layouts to JavaScript, TypeScript, and production React applications.',
    stageCount: 4,
    topicCount: 10,
  },
  {
    id: 'tpl_acad_dsa',
    title: 'Data Structures & Algorithms — Academic Syllabus',
    mode: 'academic',
    category: 'Computer Science Core',
    skillLevel: 'Academic',
    description:
      'Complete semester-aligned university DSA syllabus with optional prerequisite bridge topics, mathematical proofs, and implementation labs.',
    stageCount: 5,
    topicCount: 10,
  },
  {
    id: 'tpl_skill_backend',
    title: 'Backend Engineering with Node.js & APIs',
    mode: 'skill',
    category: 'Backend & APIs',
    skillLevel: 'Beginner',
    description:
      'Learn HTTP protocols, Node.js, REST API architecture, relational databases, authentication, and scalable backend services.',
    stageCount: 4,
    topicCount: 9,
  },
  {
    id: 'tpl_acad_os',
    title: 'Operating Systems — Academic Syllabus',
    mode: 'academic',
    category: 'Computer Science Core',
    skillLevel: 'Academic',
    description:
      'University Operating Systems curriculum covering process scheduling, synchronization, deadlocks, virtual memory, and file systems.',
    stageCount: 5,
    topicCount: 10,
  },
  {
    id: 'tpl_skill_fullstack',
    title: 'Complete Full Stack Web Development Roadmap 2026',
    mode: 'skill',
    category: 'Web Development',
    skillLevel: 'Beginner',
    description:
      'A progressive 15-phase curriculum from internet fundamentals to production-ready full-stack applications, with focused lessons and project milestones.',
    stageCount: 15,
    topicCount: 62,
  },
  {
    id: 'tpl_acad_dbms',
    title: 'Database Management Systems (DBMS) — Academic Syllabus',
    mode: 'academic',
    category: 'Computer Science Core',
    skillLevel: 'Academic',
    description:
      'Complete university DBMS curriculum covering ER diagrams, relational algebra, SQL, normalization theory, B+ Trees, and ACID recovery.',
    stageCount: 5,
    topicCount: 10,
  },
];

export const LANDING_PRODUCT_PREVIEW: LandingProductPreview = {
  ...LANDING_FEATURED_TEMPLATES[0],
  stages: [
    {
      id: 'fe_stg_1',
      title: 'Web Foundations & Responsive Layout',
      topicTitle: 'Semantic HTML5 & Document Structure',
    },
    {
      id: 'fe_stg_2',
      title: 'JavaScript Core & Browser APIs',
      topicTitle: 'Modern JavaScript (ES6+) Fundamentals',
    },
    {
      id: 'fe_stg_3',
      title: 'TypeScript & React Component Architecture',
      topicTitle: 'TypeScript for Frontend Engineers',
    },
    {
      id: 'fe_stg_4',
      title: 'Routing, State & Production Delivery',
      topicTitle: 'Client-Side Routing & Global State',
    },
  ],
};
