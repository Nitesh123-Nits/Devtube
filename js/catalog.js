// ─────────────────────────────────────────────────────────────
// DevTube catalog — the ONLY sources the app pulls content from.
// Channels: `id` (UC…) when known, `handle` as fallback. Entries that
// cannot be resolved at runtime are silently skipped, so adding a
// channel here is safe. Edit this file to curate your feed.
// ─────────────────────────────────────────────────────────────

export const TOPICS = [
  { id: 'java',     name: 'Java & Spring Boot',     icon: '☕', color: '#F59E0B',
    queries: ['spring boot tutorial', 'java backend development', 'java concurrency explained'] },
  { id: 'hld',      name: 'System Design · HLD',     icon: '🏛️', color: '#38BDF8',
    queries: ['system design interview', 'high level design explained'] },
  { id: 'lld',      name: 'LLD & Design Patterns',   icon: '🧩', color: '#A78BFA',
    queries: ['low level design interview', 'design patterns java'] },
  { id: 'dist',     name: 'Distributed Systems',     icon: '🕸️', color: '#34D399',
    queries: ['distributed systems explained', 'consensus raft paxos'] },
  { id: 'micro',    name: 'Microservices & Architecture', icon: '🧱', color: '#F472B6',
    queries: ['microservices architecture', 'software architecture talk'] },
  { id: 'data',     name: 'Databases, Kafka & Caching', icon: '🗄️', color: '#FB923C',
    queries: ['apache kafka explained', 'database internals', 'redis caching strategies'] },
  { id: 'devops',   name: 'DevOps & Kubernetes',     icon: '⚙️', color: '#22D3EE',
    queries: ['kubernetes tutorial', 'devops ci cd pipeline'] },
  { id: 'cloud',    name: 'Cloud · AWS / GCP / Azure', icon: '☁️', color: '#60A5FA',
    queries: ['aws architecture tutorial', 'cloud native architecture'] },
  { id: 'ai',       name: 'AI · ML · LLMs',          icon: '🤖', color: '#C084FC',
    queries: ['llm engineering', 'machine learning explained', 'rag ai agents tutorial'] },
  { id: 'python',   name: 'Python',                  icon: '🐍', color: '#FACC15',
    queries: ['python advanced tutorial', 'fastapi tutorial'] },
  { id: 'dsa',      name: 'DSA & Interviews',        icon: '🧠', color: '#4ADE80',
    queries: ['leetcode patterns', 'coding interview preparation'] },
  { id: 'career',   name: 'Tech Talks & Career',     icon: '🚀', color: '#F87171',
    queries: ['software engineering career senior engineer', 'staff engineer talk'] },
];

// kind: 'video' (regular creator) | 'podcast'
export const CHANNELS = [
  // ── Java & Spring
  { key: 'java-official',  name: 'Java (Oracle)',        id: 'UCmRtPmgnQ04CMUpSUqPfhxQ', handle: '@java',            topics: ['java'] },
  { key: 'spring',         name: 'Spring Developer',     id: 'UC7yfnfvEUlXUIfm8rGLwZdA', handle: '@SpringSourceDev', topics: ['java', 'micro'] },
  { key: 'java-brains',    name: 'Java Brains',          id: 'UCYt1sfh5464XaDBH0oH_o7Q', handle: '@Java.Brains',     topics: ['java', 'micro'] },
  { key: 'telusko',        name: 'Telusko',              id: 'UC59K-uG2A5ogwIrHw4bmlEg', handle: '@Telusko',         topics: ['java', 'python'] },
  { key: 'amigoscode',     name: 'Amigoscode',           id: 'UC2KfmYEM4KCuA1ZurravgYw', handle: '@amigoscode',      topics: ['java', 'devops'] },
  { key: 'dan-vega',       name: 'Dan Vega',             id: 'UCc98QQw1D-y38wg6mO3w4MQ', handle: '@DanVega',         topics: ['java', 'ai'] },
  { key: 'devoxx',         name: 'Devoxx',               id: 'UCCBVCTuk6uJrN3iFV_3vurg', handle: '@DevoxxForever',   topics: ['java', 'career', 'micro'] },
  { key: 'concept-coding', name: 'Concept && Coding',    handle: '@ConceptandCoding',  topics: ['lld', 'hld', 'java'] },
  { key: 'engineering-digest', name: 'Engineering Digest', handle: '@EngineeringDigest', topics: ['java'] },
  { key: 'java-techie',    name: 'Java Techie',          handle: '@Javatechie',        topics: ['java', 'micro'] },
  { key: 'defog-tech',     name: 'Defog Tech',           handle: '@DefogTech',         topics: ['java', 'dist'] },
  { key: 'coding-john',    name: 'Coding with John',     handle: '@CodingwithJohn',    topics: ['java'] },
  { key: 'daily-code-buffer', name: 'Daily Code Buffer', handle: '@DailyCodeBuffer',   topics: ['java', 'micro'] },

  // ── System design / distributed systems
  { key: 'bytebytego',     name: 'ByteByteGo',           id: 'UCZgt6AzoyjslHTC9dz0UoTw', handle: '@ByteByteGo',   topics: ['hld', 'dist', 'data'] },
  { key: 'gaurav-sen',     name: 'Gaurav Sen',           id: 'UCRPMAqdtSgd0Ipeef7iFsKw', handle: '@gkcs',         topics: ['hld', 'dist'] },
  { key: 'hussein-nasser', name: 'Hussein Nasser',       id: 'UC_ML5xP23TOWKUcc-oAE_Eg', handle: '@hnasr',        topics: ['data', 'dist', 'hld'] },
  { key: 'kleppmann',      name: 'Martin Kleppmann',     id: 'UClB4KPy5LkJj1t3SgYVtMOQ', handle: '@kleppmann',    topics: ['dist'] },
  { key: 'arpit-bhayani',  name: 'Arpit Bhayani',        handle: '@ArpitBhayani',        topics: ['hld', 'dist', 'data'] },
  { key: 'hello-interview',name: 'Hello Interview',      handle: '@hello_interview',     topics: ['hld'] },
  { key: 'jordan',         name: 'Jordan has no life',   handle: '@jordanhasnolife5163', topics: ['hld', 'dist'] },
  { key: 'sudocode',       name: 'sudoCODE',             handle: '@sudocode',            topics: ['hld'] },
  { key: 'code-karle',     name: 'codeKarle',            handle: '@codeKarle',           topics: ['hld'] },
  { key: 'infoq',          name: 'InfoQ',                id: 'UCkQX1tChV7Z7l1LFF4L9j_g', handle: '@InfoQ',        topics: ['micro', 'career', 'dist'] },
  { key: 'goto',           name: 'GOTO Conferences',     id: 'UCs_tLP3AiwYKwdUHpltJPuA', handle: '@GOTO-',        topics: ['micro', 'career'] },

  // ── LLD / clean code
  { key: 'okhravi',        name: 'Christopher Okhravi',  id: 'UCbF-4yQQAWw-UnuCd2Azfzg', handle: '@ChristopherOkhravi', topics: ['lld'] },
  { key: 'derek-banas',    name: 'Derek Banas',          id: 'UCwRXb5dUK4cvsHbx-rGzSgw', handle: '@derekbanas',  topics: ['lld', 'java'] },
  { key: 'geekific',       name: 'Geekific',             handle: '@Geekific',            topics: ['lld', 'java'] },
  { key: 'code-aesthetic', name: 'CodeAesthetic',        handle: '@CodeAesthetic',       topics: ['lld'] },

  // ── DevOps
  { key: 'nana',           name: 'TechWorld with Nana',  id: 'UCdngmbVKX1Tgre699-XLlUA', handle: '@TechWorldwithNana', topics: ['devops', 'cloud'] },
  { key: 'kodekloud',      name: 'KodeKloud',            id: 'UCSWj8mqQCcrcBlXPi4ThRDQ', handle: '@KodeKloud',   topics: ['devops', 'cloud'] },
  { key: 'devops-toolkit', name: 'DevOps Toolkit',       id: 'UCfz8x0lVzJpb_dgWm9kPVrw', handle: '@DevOpsToolkit', topics: ['devops'] },
  { key: 'cncf',           name: 'CNCF',                 id: 'UCvqbFHwN-nwalWPjPUKpvTA', handle: '@cncf',        topics: ['devops', 'cloud'] },
  { key: 'kunal',          name: 'Kunal Kushwaha',       id: 'UCBGOUQHNNtNGcGzVq5rIXjw', handle: '@KunalKushwaha', topics: ['devops', 'dsa'] },
  { key: 'abhishek-v',     name: 'Abhishek Veeramalla',  handle: '@AbhishekVeeramalla',  topics: ['devops', 'cloud'] },
  { key: 'marcel',         name: 'That DevOps Guy',      handle: '@MarcelDempers',       topics: ['devops'] },

  // ── Cloud
  { key: 'aws',            name: 'Amazon Web Services',  id: 'UCd6MoB9NC6uYN2grvUNT-Zg', handle: '@amazonwebservices', topics: ['cloud'] },
  { key: 'gcp',            name: 'Google Cloud Tech',    id: 'UCJS9pqu9BzkAMNTmzNMNhvg', handle: '@googlecloudtech', topics: ['cloud', 'ai'] },
  { key: 'ibm-tech',       name: 'IBM Technology',       id: 'UCKWaEZ-_VweaEx1j62do_vQ', handle: '@IBMTechnology', topics: ['cloud', 'ai', 'micro'] },
  { key: 'better-dev',     name: 'Be A Better Dev',      handle: '@BeABetterDev',        topics: ['cloud', 'hld'] },
  { key: 'john-savill',    name: 'John Savill (Azure)',  handle: '@NTFAQGuy',            topics: ['cloud'] },

  // ── Python
  { key: 'corey',          name: 'Corey Schafer',        id: 'UCCezIgC97PvUuR4_gbFUs5g', handle: '@coreyms',     topics: ['python'] },
  { key: 'tech-with-tim',  name: 'Tech With Tim',        id: 'UC4JX40jDee_tINbkjycV4Sg', handle: '@TechWithTim', topics: ['python', 'ai'] },
  { key: 'arjancodes',     name: 'ArjanCodes',           handle: '@ArjanCodes',          topics: ['python', 'lld'] },
  { key: 'mcoding',        name: 'mCoding',              handle: '@mCoding',             topics: ['python'] },

  // ── AI / ML
  { key: 'karpathy',       name: 'Andrej Karpathy',      id: 'UCXUPKJO5MZQN11PqgIvyuvQ', handle: '@AndrejKarpathy', topics: ['ai'] },
  { key: '3b1b',           name: '3Blue1Brown',          id: 'UCYO_jab_esuFRV4b17AJtAw', handle: '@3blue1brown', topics: ['ai'] },
  { key: 'statquest',      name: 'StatQuest',            id: 'UCtYLUTtgS3k1Fg4y5tAhLbw', handle: '@statquest',   topics: ['ai'] },
  { key: 'sentdex',        name: 'sentdex',              id: 'UCfzlCWGWYyIQ0aLC5w48gBQ', handle: '@sentdex',     topics: ['ai', 'python'] },
  { key: 'two-min-papers', name: 'Two Minute Papers',    id: 'UCbfYPyITQ-7l4upoX8nvctg', handle: '@TwoMinutePapers', topics: ['ai'] },
  { key: 'yannic',         name: 'Yannic Kilcher',       id: 'UCZHmQk67mSJgfCCTn7xBfew', handle: '@YannicKilcher', topics: ['ai'] },
  { key: 'krish-naik',     name: 'Krish Naik',           handle: '@krishnaik06',         topics: ['ai', 'python'] },
  { key: 'codebasics',     name: 'codebasics',           handle: '@codebasics',          topics: ['ai', 'python'] },
  { key: 'piyush-garg',    name: 'Piyush Garg',          handle: '@piyushgargdev',       topics: ['ai', 'micro'] },

  // ── DSA / general dev
  { key: 'neetcode',       name: 'NeetCode',             id: 'UC_mYaQAE6-71rjSN6CeCA-g', handle: '@NeetCode',    topics: ['dsa'] },
  { key: 'striver',        name: 'take U forward',       id: 'UCJskGeByzRRSvmOyZOz61ig', handle: '@takeUforward', topics: ['dsa'] },
  { key: 'abdul-bari',     name: 'Abdul Bari',           handle: '@abdul_bari',          topics: ['dsa'] },
  { key: 'freecodecamp',   name: 'freeCodeCamp',         id: 'UC8butISFwT-Wl7EV0hUK0BQ', handle: '@freecodecamp', topics: ['python', 'devops', 'ai', 'dsa'] },
  { key: 'fireship',       name: 'Fireship',             id: 'UCsBjURrPoezykLs9EqgamOA', handle: '@Fireship',    topics: ['career', 'cloud'] },
  { key: 'chai-aur-code',  name: 'Chai aur Code',        handle: '@chaiaurcode',         topics: ['career', 'python'] },

  // ── Podcasts (video podcasts)
  { key: 'pragmatic-eng',  name: 'The Pragmatic Engineer', handle: '@pragmaticengineer', topics: ['career'], kind: 'podcast' },
  { key: 'lex',            name: 'Lex Fridman Podcast',  id: 'UCSHZKyawb77ixDdsGog4iWA', handle: '@lexfridman', topics: ['ai'], kind: 'podcast' },
  { key: 'changelog',      name: 'Changelog',            handle: '@Changelog',           topics: ['career'], kind: 'podcast' },
  { key: 'latent-space',   name: 'Latent Space',         handle: '@LatentSpacePod',      topics: ['ai'], kind: 'podcast' },
  { key: 'dwarkesh',       name: 'Dwarkesh Podcast',     handle: '@DwarkeshPatel',       topics: ['ai'], kind: 'podcast' },
  { key: 'no-priors',      name: 'No Priors',            handle: '@NoPriorsPodcast',     topics: ['ai'], kind: 'podcast' },
  { key: 'real-python',    name: 'Real Python',          handle: '@realpython',          topics: ['python'], kind: 'podcast' },
  { key: 'se-daily',       name: 'Software Engineering Daily', handle: '@SoftwareEngineeringDaily', topics: ['career'], kind: 'podcast' },
];

// Podcast shelves — searched (long videos only) and merged with podcast channels.
export const PODCAST_SHELVES = [
  { id: 'java',   name: 'Java & Spring podcasts',    queries: ['java podcast episode', 'spring boot podcast', 'inside java podcast'] },
  { id: 'arch',   name: 'Architecture & system design', queries: ['software architecture podcast', 'system design podcast', 'distributed systems podcast'] },
  { id: 'devops', name: 'DevOps & cloud',            queries: ['devops podcast', 'kubernetes podcast', 'platform engineering podcast'] },
  { id: 'ai',     name: 'AI engineering',            queries: ['ai engineering podcast', 'llm podcast engineers'] },
  { id: 'career', name: 'Engineering career',        queries: ['software engineering podcast career', 'staff engineer podcast'] },
];

// Reels (shorts) discovery queries per topic, used in addition to channel shorts.
export const REEL_QUERIES = {
  java:   ['java shorts', 'spring boot shorts'],
  hld:    ['system design shorts'],
  lld:    ['design patterns shorts'],
  dist:   ['distributed systems shorts'],
  micro:  ['microservices shorts'],
  data:   ['kafka shorts', 'database shorts'],
  devops: ['kubernetes shorts', 'docker shorts'],
  cloud:  ['aws shorts'],
  ai:     ['machine learning shorts', 'llm shorts'],
  python: ['python shorts'],
  dsa:    ['leetcode shorts'],
  career: ['software engineer shorts'],
};

// Strict content filter for anything NOT from a curated channel.
export const ALLOW = new RegExp([
  'java', 'spring', 'kotlin', 'jvm', 'microservice', 'system design', '\\bhld\\b', '\\blld\\b',
  'low[- ]level design', 'high[- ]level design', 'design pattern', 'solid principle', 'architect',
  'distributed', 'kafka', 'rabbitmq', 'redis', 'database', '\\bsql\\b', 'postgres', 'mysql', 'mongodb',
  'cassandra', 'docker', 'kubernetes', '\\bk8s\\b', '\\bhelm\\b', 'devops', 'ci/cd', 'ci cd', 'jenkins',
  'github actions', 'terraform', 'ansible', '\\baws\\b', 'azure', '\\bgcp\\b', 'cloud', 'serverless',
  'python', 'django', 'fastapi', 'flask', 'machine learning', 'deep learning', 'neural', '\\bllm',
  '\\bgpt', 'transformer', '\\brag\\b', 'ai agent', 'agentic', 'langchain', 'pytorch', 'tensorflow',
  'data structure', 'algorithm', 'leetcode', '\\bdsa\\b', 'coding interview', 'backend', '\\bapi\\b',
  'rest api', 'grpc', 'graphql', 'programming', 'software', 'developer', 'coding', 'linux', '\\bgit\\b',
  'observability', 'prometheus', 'grafana', 'opentelemetry', 'concurrency', 'multithreading', 'scalab',
  'load balanc', 'caching', 'sharding', 'replication', 'consensus', '\\braft\\b', 'paxos', 'oauth',
  '\\bjwt\\b', 'engineer', 'podcast',
].join('|'), 'i');

export const BLOCK = /prank|reaction|vlog|gameplay|gaming|minecraft|fortnite|movie|trailer|bollywood|cricket|\bmeme|asmr|music video|lyrics|\bsong\b|roast|gossip|horoscope/i;

// YouTube category IDs considered on-topic for non-curated results:
// 27 Education, 28 Science & Technology, 22 People & Blogs.
export const OK_CATEGORIES = new Set(['27', '28', '22']);

export const DEFAULT_INTERESTS = ['java', 'hld', 'lld', 'dist', 'micro', 'data', 'devops', 'cloud', 'ai'];
