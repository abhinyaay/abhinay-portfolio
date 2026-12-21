// Single source of truth for site copy. Facts come from assets/Abhinay_Kumar_Resume.pdf,
// plus the newer projects, stack and learning timeline from Abhinay's previous portfolio
// (Dec 2026). Where the two disagree, the resume wins. Don't add numbers or claims beyond them.

export const person = {
  name: 'Abhinay Kumar',
  first: 'Abhinay',
  handle: 'abhinyaay',
  role: 'Full-Stack & Cloud Engineer',
  place: 'Pune, India',
  tagline: 'I keep systems up. Now I build them end to end.',
  intro:
    'Application Support Engineer for 1.5 years, now a PG-DAC graduate from C-DAC ACTS Pune. ' +
    'I build across Java/Spring Boot, Python and React, and ship with Docker, Kubernetes, Jenkins and AWS.',
  summary:
    'Computer Science graduate and PG-DAC trainee with 1.5 years of experience as an Application Support Engineer, ' +
    'now focused on full-stack development, cloud infrastructure, and AI-integrated applications. Builds end-to-end ' +
    'systems across Java/Spring Boot, Python, and React, with hands-on Linux automation, shell scripting, and ' +
    'deployment via Docker, Kubernetes, Jenkins, and AWS.',
  email: 'abhinyaay@gmail.com',
  linkedin: 'https://www.linkedin.com/in/abhinyaay',
  linkedinLabel: 'in/abhinyaay',
  github: 'https://github.com/abhinyaay',
  githubLabel: 'abhinyaay',
  resume: './assets/Abhinay_Kumar_Resume.pdf',
  mascot: 'pod-01', // the little robot in the room
  mascotLine: 'pod-01 keeps the containers up.',
};

// About: three short paragraphs in first person, built only from resume facts.
export const about = {
  title: "Who's Abhinay",
  kicker: 'Support engineer turned builder',
  paragraphs: [
    'I studied Computer Science and Engineering at the Faculty of Engineering and Technology, Agra College (2020–2024), and walked out with a B.Tech, a Best Innovator award and a habit of organising things: hackathons, workshops, a fest with 2000+ people.',
    'Then Noida. For a year and a half at Goumium IT Solutions I was the person production called: reading logs to trace failed online transactions, fixing login failures, writing shell scripts so report transfers and Linux health checks ran on their own.',
    'In 2026 I went to C-DAC ACTS, Pune for the PG-DAC. I also build full-stack and AI-integrated apps: a social learning platform with live video calls, and a RAG system that answers questions from your PDFs.',
  ],
  facts: [
    ['Based', 'Pune, India'],
    ['Last role', 'Application Support Engineer, Goumium IT Solutions'],
    ['Experience', '1.5 years in production support'],
    ['Schooling', 'PG-DAC, C-DAC ACTS Pune · B.Tech CSE, Agra College'],
    ['Focus', 'Full-stack · cloud infrastructure · AI-integrated apps'],
    ['GitHub', 'github.com/abhinyaay'],
  ],
  map: [
    { city: 'Agra', what: 'B.Tech CSE, 2020–2024' },
    { city: 'Noida', what: 'Goumium IT Solutions, 2024–2025' },
    { city: 'Pune', what: 'C-DAC ACTS, PG-DAC, 2026' },
  ],
};

export const now = {
  title: 'Right now',
  lede: 'Two clocks on the wall: Pune, where I am, and UTC, which is what the servers think it is.',
  rows: [
    ['Just finished', 'PG-DAC (Post Graduate Diploma in Advanced Computing) at C-DAC ACTS, Pune. Feb – Aug 2026.'],
    ['Building', 'Full-stack apps on Spring Boot, ASP.NET Core, FastAPI and React.'],
    ['Shipping with', 'Docker Compose, Kubernetes, Jenkins pipelines and AWS.'],
    ['Building in public', 'Orbit Learn and FixGuard, both in the open, bugs and all.'],
    ['Exploring', 'AI agents that know when to stop: grounded RAG, multi-agent pipelines, human-in-the-loop handoffs.'],
    ['Open to', 'Full-stack, cloud and DevOps roles.'],
  ],
};

export const skills = {
  title: 'The toolbox',
  lede: 'What I reach for. The first six drawers are the resume; the last two are what the newer projects are built with.',
  groups: [
    { name: 'Languages', items: ['C', 'C++', 'C#', 'Java', 'Python', 'SQL'] },
    { name: 'Frameworks & Web', items: ['Spring Boot', 'ASP.NET Core', 'FastAPI', 'React', 'JavaScript', 'HTML/CSS', 'Material UI', 'WebSocket/STOMP', 'WebRTC'] },
    { name: 'Databases', items: ['MySQL', 'Oracle', 'Redis'] },
    { name: 'Cloud & DevOps', items: ['AWS EC2', 'VPC', 'S3', 'RDS', 'IAM', 'Lambda', 'Route 53', 'CloudWatch', 'EKS', 'Docker', 'Docker Compose', 'Kubernetes', 'Jenkins', 'GitHub Actions', 'CI/CD'] },
    { name: 'Systems & Tools', items: ['Linux', 'Shell Scripting', 'Crontab', 'Git', 'GitHub', 'REST APIs', 'JWT/OAuth2', 'Firebase'] },
    { name: 'Data', items: ['NumPy', 'Pandas'] },
    // Beyond the resume: what the newer projects are built with.
    { name: 'AI & Automation', items: ['LangChain', 'Claude API', 'Google Gemini', 'ChromaDB', 'pgvector', 'Playwright', 'Selenium', 'n8n', 'OpenCV', 'MediaPipe', 'TensorFlow', 'Scikit-learn', 'Matplotlib', 'Jupyter'] },
    { name: 'Also in the drawer', items: ['TypeScript', 'Node.js', 'Next.js', 'Hibernate', 'Django', 'Flask', 'PostgreSQL', 'MongoDB', 'Terraform', 'Ansible', 'Nginx', 'Bash', 'Tailwind', 'Bootstrap', 'Vite', 'Postman', 'Vercel', 'Figma', 'Tableau'] },
  ],
};

export const experience = {
  title: 'On call',
  company: 'Goumium IT Solutions Pvt. Ltd',
  role: 'Application Support Engineer',
  when: 'April 2024 – Sep 2025',
  where: 'Noida, UP',
  lede: 'A year and a half as the person production called. Logs first, then the fix, then a script so it never needs a person again.',
  bullets: [
    'Resolved production issues and performed routine maintenance to ensure system stability and uptime.',
    'Investigated online-transaction issues by analysing system logs, and fixed user login failures by verifying background services.',
    'Developed shell scripts to automate report transfers between servers and run Linux system health checks, improving reliability.',
    'Generated payment success/failure reports for actionable insights, and monitored application performance to diagnose and fix slow responses.',
    'Implemented application changes per business requirements and handled database management, including account refreshes and cleanup of redundant data.',
  ],
  runbook: [
    { step: 'Read the logs', note: 'Trace failed online transactions back to the cause.' },
    { step: 'Check the services', note: 'Login failures usually meant a background service was down.' },
    { step: 'Automate it', note: 'Shell + crontab for report transfers and health checks.' },
    { step: 'Report it', note: 'Payment success/failure reports the business could act on.' },
  ],
  tags: ['Linux', 'Shell', 'Crontab', 'SQL', 'Log analysis', 'Monitoring'],
};

export const projects = [
  {
    id: 'orbitlearn',
    name: 'Orbit Learn',
    sub: 'Full-Stack Social Learning Platform',
    duration: '4 months',
    repo: 'https://github.com/abhinyaay/orbitlearn',
    repoLabel: 'github.com/abhinyaay/orbitlearn',
    stack: ['Spring Boot', 'ASP.NET Core', 'React', 'MySQL', 'Redis', 'Docker', 'Jenkins'],
    lede: 'A social learning platform for tech students: a feed, study groups, real-time chat, live video calls and AI tools.',
    bullets: [
      'Built a full-stack social learning platform for tech students featuring a social feed, study groups, real-time chat, and AI-powered tools.',
      'Designed a dual-stack backend combining a Spring Boot (Java 17) core with three ASP.NET Core microservices for quizzes, notifications, and analytics.',
      'Implemented real-time group chat and multi-party WebRTC video calls (STOMP/WebSocket signalling) with JWT + OAuth2 authentication, gamification (XP, leaderboards), and an admin moderation dashboard.',
      'Integrated Google Gemini to power a document-aware AI assistant and auto-graded, AI-generated quizzes.',
      'Containerised an 8-service stack (MySQL, Redis, Spring Boot, React, 3 .NET services) via Docker Compose and deployed to a cloud VM through a Jenkins CI/CD pipeline.',
    ],
    features: ['Social feed & study groups', 'Group chat + multi-party WebRTC calls', 'JWT + OAuth2 auth', 'XP & leaderboards', 'Gemini AI assistant & quizzes', 'Admin moderation dashboard'],
    // The 8 containers, for the services diagram / `docker ps` in the terminal.
    services: [
      { name: 'mysql', kind: 'db' },
      { name: 'redis', kind: 'cache' },
      { name: 'core-api', kind: 'Spring Boot · Java 17' },
      { name: 'web', kind: 'React' },
      { name: 'quiz-svc', kind: 'ASP.NET Core' },
      { name: 'notify-svc', kind: 'ASP.NET Core' },
      { name: 'analytics-svc', kind: 'ASP.NET Core' },
      { name: 'gateway', kind: 'Docker Compose network' },
    ],
    note: '8 services, one docker compose up, deployed by Jenkins.',
  },
  {
    id: 'intellidocs',
    name: 'IntelliDocs',
    sub: 'AI-Powered Multi-PDF Question Answering System',
    duration: '2 months',
    repo: 'https://github.com/abhinyaay/IntelliDocs',
    repoLabel: 'github.com/abhinyaay/IntelliDocs',
    stack: ['React', 'FastAPI', 'Python', 'LangChain', 'ChromaDB'],
    lede: 'Upload a pile of PDFs, ask a question in plain English, get an answer drawn only from what you uploaded.',
    bullets: [
      'Built a full-stack AI app enabling users to upload multiple PDFs and ask natural-language questions, answered using only the uploaded content.',
      'Built a Retrieval-Augmented Generation (RAG) pipeline: extracted PDF text with PyMuPDF, chunked it via LangChain, generated embeddings using Sentence Transformers, and stored/queried them in ChromaDB.',
      'Developed a FastAPI backend exposing REST endpoints for PDF upload and Q&A, with a React (Vite) frontend for document upload, listing, and chat.',
    ],
    pipeline: ['PDF', 'PyMuPDF', 'LangChain chunks', 'Sentence Transformers', 'ChromaDB', 'Answer'],
    demo: { video: './demos/intellidocs.mp4', poster: './demos/intellidocs.webp', caption: 'Asking four documents a question, and watching it refuse the fifth' },
  },
];

// The lab: four agent builds, each with a silent demo clip of it actually running.
// Clips are preload="none": only the poster loads until someone hovers or scrolls to it.
export const lab = {
  title: 'In the lab',
  lede: 'Agents that do the boring work, and know when to stop and hand it to a person. Each one has a clip of it actually running.',
  items: [
    {
      id: 'opsmesh',
      name: 'OpsMesh',
      tag: 'Multi-Agent',
      repo: 'https://github.com/abhinyaay/opsmesh-multi-agent',
      text: 'Five specialised agents split one support email: one reads it, one looks up the records, one decides what the business allows, one drafts, one waits for a person. Least privilege is enforced by the systems layer: no agent in the mesh can move a penny.',
      stack: ['Python', 'FastAPI', 'WebSockets', 'Pydantic', 'Claude API', 'Docker'],
      demo: { video: './demos/opsmesh.mp4', poster: './demos/opsmesh.webp', caption: 'One support email moving through five agents, live' },
    },
    {
      id: 'sitewise',
      name: 'Sitewise',
      tag: 'AI / Support',
      repo: 'https://github.com/abhinyaay/sitewise-chatbot',
      text: "A support chatbot trained on a company's own site and docs. Crawls, chunks and embeds the content, then answers from it, and escalates to a human when the question is off-topic or the source genuinely does not answer it, rather than inventing a policy.",
      stack: ['Next.js', 'TypeScript', 'Claude API', 'pgvector', 'Postgres', 'Docker'],
      demo: { video: './demos/sitewise.mp4', poster: './demos/sitewise.webp', caption: 'Two answers from the site, then an honest handoff' },
    },
    {
      id: 'prospector',
      name: 'Prospector',
      tag: 'AI Agent',
      repo: 'https://github.com/abhinyaay/prospector-agent',
      text: "Reads a prospect's website with a real browser, pulls out facts with the quote and URL attached, then drafts outreach, and refuses to queue a draft containing a number or a name the research does not support. It has no send route at all, by design.",
      stack: ['Python', 'Playwright', 'Claude API', 'FastAPI', 'HubSpot', 'Docker'],
      demo: { video: './demos/prospector.mp4', poster: './demos/prospector.webp', caption: 'A clean run, then the same run with a fabricated claim injected' },
    },
    {
      id: 'n8nhub',
      name: 'Automation Hub',
      tag: 'Workflow / Integration',
      repo: 'https://github.com/abhinyaay/n8n-automation-hub',
      text: 'One n8n workflow moving records between five systems with an LLM making the routing call in the middle: webhooks in, enrichment, classification, CRM and spreadsheet out, with retries and a dead-letter path for the ones that fail.',
      stack: ['n8n', 'Claude API', 'Webhooks', 'Google Sheets', 'HubSpot', 'Docker'],
      demo: { video: './demos/n8nhub.mp4', poster: './demos/n8nhub.webp', caption: 'Six records through five systems, then the payment provider goes down' },
    },
  ],
};

// Smaller builds: no section of their own, listed on the Projects corkboard.
export const builds = [
  {
    id: 'fixguard',
    name: 'FixGuard',
    tag: 'DevTools / Security',
    url: 'https://fixgaurd.online',
    urlLabel: 'fixgaurd.online',
    text: 'A verifiable, local-first CLI that scans, fixes and hardens your code with AI-assisted healing, OWASP checks and instant rollback. Speed is not the enemy; blind confidence is.',
    stack: ['TypeScript', 'Node.js', 'OWASP', 'AST', 'CLI'],
  },
  {
    id: 'arfitness',
    name: 'AR Fitness Trainer',
    tag: 'Computer Vision',
    url: 'https://github.com/abhinyaay/AR-Fitness-Trainer',
    urlLabel: 'repo',
    text: 'A pose-tracking trainer that watches your form through the webcam, counts reps and calls out bad technique before it becomes an injury.',
    stack: ['JavaScript', 'MediaPipe', 'TensorFlow.js', 'Canvas'],
  },
  {
    id: 'pos',
    name: 'Restaurant POS',
    tag: 'Full Stack',
    url: 'https://github.com/abhinyaay/restaurant-pos-system',
    urlLabel: 'repo',
    text: 'A Django point-of-sale built for an actual restaurant floor: live table state, order workflow, kitchen hand-off and billing that has to survive a Friday night.',
    stack: ['Django', 'Python', 'PostgreSQL', 'WebSockets', 'Bootstrap'],
  },
  {
    id: 'playback',
    name: 'Playback Speed',
    tag: 'Browser Extension',
    url: 'https://github.com/abhinyaay/playback-speed-extension',
    urlLabel: 'repo',
    text: "A lightweight extension that lifts YouTube's 2x ceiling to 4x, with keyboard control and per-site memory. Small tool, used every single day.",
    stack: ['JavaScript', 'Chrome APIs', 'Manifest V3'],
  },
];

// Career / road so far, oldest first. kind: 'track' marks a self-taught learning phase (from the newer portfolio), not a job or award.
export const timeline = [
  { when: '2020', title: 'B.Tech begins', org: 'Agra College', place: 'Agra', text: 'Computer Science and Engineering at the Faculty of Engineering and Technology.' },
  { when: '2022', title: 'Tech Leader 2022', org: 'Agra College', place: 'Agra', text: 'College award. Also: Microsoft Student Ambassador and founder of the Far-Fetchers Student Council.' },
  { when: '2022', title: 'Data Science & ML', org: 'Foundations', place: '', kind: 'track', text: 'First models: house-price prediction, a chatbot, facial-expression song suggestion, and diabetic retinopathy detection as a college mini-project.' },
  { when: '2023', title: 'Web development', org: 'Projects', place: '', kind: 'track', text: 'MERN stack, React apps and REST APIs, and a first real sense of what the word full-stack actually costs you.' },
  { when: '2023', title: 'Best Innovator 2023', org: 'Agra College', place: 'Agra', text: 'College award, alongside organising the Kalrav Hackathon and Kalrav Fest.' },
  { when: 'Apr 2024', end: 'Sep 2025', title: 'Application Support Engineer', org: 'Goumium IT Solutions', place: 'Noida, UP', text: 'Production support, log analysis, shell automation, payment reports and database management.' },
  { when: '2024', title: 'Automation & backend', org: 'Projects', place: '', kind: 'track', text: 'A Django restaurant POS with live table management, a cold-email engine, document parsers and booking bots. Python quietly doing the boring work.' },
  { when: '2024', title: 'B.Tech complete', org: 'Agra College', place: 'Agra', text: 'Degree: 71.1% (Division I).' },
  { when: '2025', title: 'Full-stack & DevOps', org: 'Self-driven', place: '', kind: 'track', text: 'Spring Boot services, React clients, Docker images, Jenkins pipelines and AWS deploys. Lambda plus S3 plus CloudWatch changes how you think about servers.' },
  { when: 'Feb 2026', end: 'Aug 2026', title: 'PG-DAC', org: 'C-DAC ACTS', place: 'Pune', text: 'Post Graduate Diploma in Advanced Computing.', now: true },
];

export const education = [
  {
    short: 'C-DAC',
    school: 'C-DAC Advanced Computing Training School (ACTS)',
    place: 'Pune',
    degree: 'PG-DAC',
    degreeLong: 'Post Graduate Diploma in Advanced Computing',
    when: 'Feb 2026 – Aug 2026',
  },
  {
    short: 'AGRA',
    school: 'Faculty of Engineering and Technology, Agra College',
    place: 'Agra',
    degree: 'B.Tech',
    degreeLong: 'B.Tech in Computer Science and Engineering',
    when: '2020 – 2024',
    score: '71.1%',
    scoreNote: 'Division I',
    coursework: ['Data Structures & Algorithms', 'Computer Networks', 'Database Management Systems', 'Discrete Mathematics'],
  },
];

export const honours = [
  { title: 'Winner', text: 'College awards including Best Innovator 2023 and Tech Leader 2022.', icon: 'trophy' },
  { title: 'Top Organizer, Kalrav Hackathon', text: 'Built a real-time student grievance redressal portal.', icon: 'flag' },
  { title: 'Microsoft Student Ambassador', text: 'Organised 10+ technical workshops on GitHub, Azure, and Python.', stat: '10+', statLabel: 'workshops', icon: 'mic' },
  { title: 'Founder, Far-Fetchers Student Council', text: 'Led 15+ campus tech and cultural events.', stat: '15+', statLabel: 'events', icon: 'star' },
  { title: 'Organizer, Kalrav Fest', text: 'Successfully managed the annual college fest with 2000+ participants.', stat: '2000+', statLabel: 'participants', icon: 'ticket' },
];

export const contact = {
  title: 'Page me',
  lede: 'Email is the fastest way to reach me. LinkedIn works too. If it is about full-stack, cloud or DevOps work, even better.',
};

// Sections in order. `id` is the DOM id of the page section AND the hash route (#/id)
// AND the room hotspot id. `object` is the thing in the 3D room that opens it.
export const sections = [
  { id: 'about', num: '01', title: "Who's Abhinay", nav: 'About', object: 'Neon sign + India map' },
  { id: 'now', num: '02', title: 'Right now', nav: 'Now', object: 'Wall clocks' },
  { id: 'skills', num: '03', title: 'The toolbox', nav: 'Skills', object: 'Pegboard of tools' },
  { id: 'experience', num: '04', title: 'On call', nav: 'Experience', object: 'Server rack' },
  { id: 'projects', num: '05', title: 'Projects', nav: 'Projects', object: 'Corkboard' },
  { id: 'orbitlearn', num: '06', title: 'Orbit Learn', nav: 'Orbit Learn', object: 'TV with a video call' },
  { id: 'intellidocs', num: '07', title: 'IntelliDocs', nav: 'IntelliDocs', object: 'Filing cabinet of PDFs' },
  { id: 'lab', num: '08', title: 'In the lab', nav: 'Lab', object: 'Wall of four monitors playing the demos' },
  { id: 'live', num: '09', title: 'Live from GitHub', nav: 'GitHub', object: 'LED ticker on the wall' },
  { id: 'career', num: '10', title: 'The road so far', nav: 'Career', object: 'Whiteboard' },
  { id: 'education', num: '11', title: 'Schooling', nav: 'School', object: 'Framed diplomas' },
  { id: 'honours', num: '12', title: 'Honours & leadership', nav: 'Honours', object: 'Trophy shelf' },
  { id: 'contact', num: '13', title: 'Page me', nav: 'Contact', object: 'Desk phone' },
];
