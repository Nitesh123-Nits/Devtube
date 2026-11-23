// Curated interesting facts — computing / software history and mathematics —
// plus "On this day in tech" from Wikipedia's public feed (no key, CORS-enabled).
const W = (t) => 'https://en.wikipedia.org/wiki/' + t;

export const FACT_CATS = [
  { id: 'tech', name: 'Tech & CS', icon: '💻', color: '#38BDF8' },
  { id: 'math', name: 'Math', icon: '🧮', color: '#A78BFA' },
];

export const FACTS = [
  // ── tech & computer science
  ['tech', 'The first logged computer "bug" was a real moth, found stuck in a relay of Harvard’s Mark II in 1947. The logbook page — "First actual case of bug being found" — is at the Smithsonian.', W('Software_bug')],
  ['tech', 'Ada Lovelace published what is considered the first algorithm meant for a machine in 1843: a method for Babbage’s Analytical Engine to compute Bernoulli numbers.', W('Ada_Lovelace')],
  ['tech', 'Java was originally called Oak, after a tree outside James Gosling’s office. It was renamed because "Oak" was already trademarked.', W('Java_(programming_language)')],
  ['tech', 'Python is named after the comedy show Monty Python’s Flying Circus, not the snake.', W('Python_(programming_language)')],
  ['tech', 'The first website, info.cern.ch, was published by Tim Berners-Lee at CERN in 1991 — and you can still visit it.', W('Tim_Berners-Lee')],
  ['tech', 'Unix time counts seconds from 1 January 1970 UTC. Signed 32-bit timestamps overflow at 03:14:07 UTC on 19 January 2038 — the "Year 2038 problem".', W('Year_2038_problem')],
  ['tech', 'Brendan Eich created the first version of JavaScript in about 10 days in May 1995 at Netscape.', W('JavaScript')],
  ['tech', 'Linus Torvalds announced Linux on 25 August 1991, calling it "just a hobby, won’t be big and professional like gnu".', W('History_of_Linux')],
  ['tech', 'Linus Torvalds wrote Git in 2005, after the Linux kernel project lost free access to the BitKeeper version-control system.', W('Git')],
  ['tech', 'Jay Kreps named Apache Kafka after the writer Franz Kafka, because it is "a system optimized for writing".', W('Apache_Kafka')],
  ['tech', 'IBM’s first hard drive, the 350 RAMAC (1956), stored about 3.75 MB and weighed roughly a ton.', W('IBM_350')],
  ['tech', 'The Apollo Guidance Computer that flew to the Moon had about 4 KB of erasable memory and about 72 KB of read-only "rope" memory.', W('Apollo_Guidance_Computer')],
  ['tech', 'Ray Tomlinson sent the first networked email on ARPANET in 1971 — and picked the @ sign to separate user and host.', W('Ray_Tomlinson')],
  ['tech', 'The "Hello, World!" tradition comes from Brian Kernighan; it appeared in his 1972 B tutorial and in "The C Programming Language" (1978).', W('%22Hello,_World!%22_program')],
  ['tech', 'Bluetooth is named after Harald "Bluetooth" Gormsson, a 10th-century Danish king. The logo merges his runic initials.', W('Bluetooth')],
  ['tech', 'Google’s name is a play on "googol", the number 10¹⁰⁰.', W('Google')],
  ['tech', 'Amazon S3 launched in March 2006 and was one of the very first AWS services.', W('Amazon_S3')],
  ['tech', '"Kubernetes" is Greek for helmsman or pilot. "K8s" just means K + 8 letters + s.', W('Kubernetes')],
  ['tech', 'The Spring Framework grew out of the code in Rod Johnson’s 2002 book "Expert One-on-One J2EE Design and Development".', W('Spring_Framework')],
  ['tech', 'CAPTCHA stands for "Completely Automated Public Turing test to tell Computers and Humans Apart".', W('CAPTCHA')],
  ['tech', 'Margaret Hamilton led the team that wrote the Apollo flight software and helped popularise the term "software engineering".', W('Margaret_Hamilton_(software_engineer)')],
  ['tech', 'Intel’s 4004 (1971), the first commercial microprocessor, had about 2,300 transistors. Modern chips have tens of billions.', W('Intel_4004')],
  ['tech', 'Gordon Moore predicted in 1965 that components per chip would double every year; in 1975 he revised it to every two years — "Moore’s law".', W('Moore%27s_law')],
  ['tech', 'HTTP 418 "I’m a teapot" comes from an April Fools’ RFC (2324, from 1998) about controlling coffee pots.', W('Hyper_Text_Coffee_Pot_Control_Protocol')],
  ['tech', 'The first .com domain ever registered was symbolics.com, on 15 March 1985.', W('Symbolics')],
  ['tech', 'SQL was first called SEQUEL (Structured English Query Language) at IBM; the name was shortened because of a trademark clash.', W('SQL')],
  ['tech', 'Redis stands for REmote DIctionary Server. Salvatore Sanfilippo started it in 2009.', W('Redis')],
  ['tech', 'ENIAC (1945) weighed about 27 tonnes and used around 17,500 vacuum tubes.', W('ENIAC')],
  ['tech', 'Edsger Dijkstra designed his shortest-path algorithm in about 20 minutes at a café in Amsterdam in 1956 — without pencil and paper.', W('Dijkstra%27s_algorithm')],
  ['tech', 'Tony Hoare invented Quicksort in 1959. He later called inventing the null reference his "billion-dollar mistake".', W('Tony_Hoare')],
  ['tech', 'Netflix’s Chaos Monkey randomly kills production instances on purpose, to prove the system survives failures.', W('Chaos_engineering')],
  ['tech', 'The word "robot" comes from Karel Čapek’s 1920 play R.U.R., from the Czech "robota" — forced labour.', W('R.U.R.')],
  ['tech', 'Alan Turing proposed the "imitation game" — now the Turing test — in his 1950 paper "Computing Machinery and Intelligence".', W('Turing_test')],
  ['tech', 'The term "artificial intelligence" was coined for the 1956 Dartmouth summer workshop.', W('Dartmouth_workshop')],
  ['tech', 'The Transformer architecture behind today’s LLMs was introduced in the 2017 Google paper "Attention Is All You Need".', W('Attention_Is_All_You_Need')],
  ['tech', 'Ken Thompson and Rob Pike designed UTF-8 in 1992 — reportedly sketched on a placemat in a New Jersey diner.', W('UTF-8')],
  ['tech', 'Go was created at Google by Robert Griesemer, Rob Pike and Ken Thompson, and announced in 2009.', W('Go_(programming_language)')],
  ['tech', 'Shigetaka Kurita designed 176 emoji for a Japanese mobile service in 1999; the set is now in the Museum of Modern Art.', W('Emoji')],
  ['tech', 'The Morris worm (1988) slowed a large part of the early internet; its author was the first person convicted under the US Computer Fraud and Abuse Act.', W('Morris_worm')],
  ['tech', 'Rubber-duck debugging — explaining your code line by line to a rubber duck — comes from the book "The Pragmatic Programmer" (1999).', W('Rubber_duck_debugging')],
  ['tech', 'COBOL was designed in 1959 and still runs on mainframes at many banks and governments today.', W('COBOL')],
  ['tech', 'Web cookies were invented by Lou Montulli at Netscape in 1994; the name comes from the older "magic cookie".', W('HTTP_cookie')],
  ['tech', 'In Java, Math.abs(Integer.MIN_VALUE) is still negative: −2,147,483,648 has no positive 32-bit counterpart in two’s complement.', W('Two%27s_complement')],
  ['tech', '0.1 + 0.2 is 0.30000000000000004 in IEEE 754 floating point, because 0.1 cannot be stored exactly in binary.', W('Floating-point_arithmetic')],
  ['tech', 'Turing proved in 1936 that no program can decide, for every program and input, whether it will halt — the halting problem.', W('Halting_problem')],
  ['tech', 'Claude Shannon’s 1937 master’s thesis showed Boolean algebra could design switching circuits — the foundation of digital logic.', W('A_Symbolic_Analysis_of_Relay_and_Switching_Circuits')],
  ['tech', 'YouTube’s first video, "Me at the zoo", was uploaded on 23 April 2005 by co-founder Jawed Karim.', W('Me_at_the_zoo')],

  // ── math
  ['math', '0.999… (repeating forever) is exactly equal to 1.', W('0.999...')],
  ['math', 'There are infinitely many prime numbers — Euclid proved it around 300 BC.', W('Euclid%27s_theorem')],
  ['math', 'In a room of just 23 people, the chance that two share a birthday is over 50%. With 70 people it is about 99.9%.', W('Birthday_problem')],
  ['math', 'Euler’s identity, e^(iπ) + 1 = 0, connects five fundamental constants: e, i, π, 1 and 0.', W('Euler%27s_identity')],
  ['math', 'Monty Hall problem: if you switch doors after the host reveals a goat, you win 2/3 of the time.', W('Monty_Hall_problem')],
  ['math', 'A deck of cards can be ordered in 52! ≈ 8 × 10⁶⁷ ways — a well-shuffled deck is almost certainly in an order no one has ever seen.', W('Factorial')],
  ['math', 'The four colour theorem (1976) was the first major theorem proved with heavy help from a computer.', W('Four_color_theorem')],
  ['math', 'Brahmagupta wrote down rules for arithmetic with zero as a number in 628 CE.', W('Brahmagupta')],
  ['math', 'Fermat’s Last Theorem was stated in 1637 and only proved by Andrew Wiles in 1994 — 358 years later.', W('Fermat%27s_Last_Theorem')],
  ['math', 'There are as many even numbers as whole numbers — but more real numbers than whole numbers (Cantor’s diagonal argument).', W('Cantor%27s_diagonal_argument')],
  ['math', 'About 39 digits of π are enough to compute the circumference of the observable universe to within the width of a hydrogen atom.', W('Pi')],
  ['math', '1729 is the smallest number that is the sum of two cubes in two ways: 1³ + 12³ = 9³ + 10³ — the Hardy–Ramanujan "taxicab number".', W('1729_(number)')],
  ['math', 'Kaprekar’s routine: take a 4-digit number (not all digits equal), subtract its digits sorted ascending from sorted descending, repeat — you reach 6174 in at most 7 steps.', W('6174')],
  ['math', 'The Collatz conjecture (halve if even, 3n + 1 if odd, always reach 1?) is still unproven, though checked for every number up to about 2⁶⁸.', W('Collatz_conjecture')],
  ['math', 'Ratios of consecutive Fibonacci numbers approach the golden ratio φ ≈ 1.618.', W('Golden_ratio')],
  ['math', 'Folding a 0.1 mm sheet of paper in half 42 times would, in theory, make it thicker than the distance to the Moon.', W('Exponential_growth')],
  ['math', '111,111,111 × 111,111,111 = 12,345,678,987,654,321.', W('Repunit')],
  ['math', 'Benford’s law: in many real-world datasets, about 30% of numbers start with the digit 1.', W('Benford%27s_law')],
  ['math', 'The number of possible chess games is estimated at about 10¹²⁰ — far more than the roughly 10⁸⁰ atoms in the observable universe.', W('Shannon_number')],
  ['math', 'RSA encryption relies on a simple asymmetry: multiplying two large primes is easy, but factoring the product back is extremely hard.', W('RSA_(cryptosystem)')],
  ['math', 'P vs NP is a Millennium Prize Problem worth $1 million. Of the seven, only the Poincaré conjecture is solved — and Perelman declined the prize.', W('Millennium_Prize_Problems')],
  ['math', 'Leibniz described the binary number system in 1703 — centuries before computers used it.', W('Gottfried_Wilhelm_Leibniz')],
  ['math', 'Pigeonhole principle: put n + 1 items into n boxes and some box holds two. It is why every hash function must have collisions.', W('Pigeonhole_principle')],
  ['math', 'Euler’s 1736 solution to the Seven Bridges of Königsberg puzzle founded graph theory.', W('Seven_Bridges_of_K%C3%B6nigsberg')],
  ['math', 'The Pythagorean theorem has hundreds of known proofs — one of them by US President James Garfield.', W('Pythagorean_theorem')],
  ['math', 'Every positive whole number is a sum of at most four perfect squares (Lagrange, 1770).', W('Lagrange%27s_four-square_theorem')],
  ['math', 'Goldbach’s conjecture — every even number above 2 is a sum of two primes — is verified up to 4 × 10¹⁸ but still unproven.', W('Goldbach%27s_conjecture')],
  ['math', 'A Möbius strip has only one side and one edge.', W('M%C3%B6bius_strip')],
  ['math', 'Banach–Tarski paradox: a solid ball can be cut into finitely many pieces and reassembled into two balls of the same size.', W('Banach%E2%80%93Tarski_paradox')],
  ['math', 'The constant e ≈ 2.718 was discovered by Jacob Bernoulli in 1683 while studying compound interest.', W('E_(mathematical_constant)')],
  ['math', 'Any comparison-based sort needs at least about n log₂ n comparisons in the worst case — merge sort and heapsort hit that bound.', W('Comparison_sort')],
  ['math', 'Rule of 72: divide 72 by an annual interest rate (%) to estimate how many years money takes to double.', W('Rule_of_72')],
  ['math', 'Hilbert’s Hotel: a fully booked hotel with infinitely many rooms can still take infinitely many new guests.', W('Hilbert%27s_paradox_of_the_Grand_Hotel')],
  ['math', '1 is not a prime number — if it were, prime factorisations would no longer be unique.', W('Prime_number')],
  ['math', 'A triangle’s angles add up to 180° on a flat surface, but to more than 180° on a sphere.', W('Spherical_geometry')],
  ['math', 'Gödel’s incompleteness theorems (1931): any consistent system rich enough for arithmetic contains true statements it cannot prove.', W('G%C3%B6del%27s_incompleteness_theorems')],
  ['math', '0! = 1 — the product of no numbers is 1, just as the sum of no numbers is 0.', W('Factorial')],
  ['math', 'Young Gauss is said to have summed 1 to 100 instantly by pairing numbers: 50 pairs of 101 = 5050.', W('Carl_Friedrich_Gauss')],
  ['math', 'A googol is 10¹⁰⁰. A googolplex is 10 to the power of a googol — it has more digits than there are atoms in the observable universe.', W('Googolplex')],
  ['math', 'Of all shapes with the same perimeter, the circle encloses the largest area (the isoperimetric inequality).', W('Isoperimetric_inequality')],
].map(([cat, text, src]) => ({ id: 'f' + hash(text.slice(0, 60)), cat, text, src }));

// stable id from the text, so saved facts survive adding/reordering facts
function hash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0; return h.toString(36); }

// Fact of the day: stable for a date, changes daily.
export function factOfDay(date = new Date()) {
  const n = Number(date.toISOString().slice(0, 10).replace(/-/g, ''));
  return FACTS[(n * 2654435761 >>> 0) % FACTS.length];
}

// "On this day" from Wikipedia — keep tech, computing, maths and space events only.
const TECH = /\b(computer|computing|software|internet|web|website|programming|programmer|algorithm|microsoft|apple|ibm|google|intel|amd|nvidia|unix|linux|e-?mail|video game|transistor|microprocessor|chip|semiconductor|calculator|mathematic|telephone|television|radio|satellite|spacecraft|space probe|rocket|nasa|isro|robot|artificial intelligence|network|digital|electronic|encryption|cryptograph|hacker|smartphone|iphone|android|wikipedia|amazon|facebook|twitter|youtube|netflix|tesla|bitcoin)s?\b/i;
export async function onThisDay(date = new Date()) {
  const mm = String(date.getMonth() + 1).padStart(2, '0'), dd = String(date.getDate()).padStart(2, '0');
  const key = `devtube:otd:${mm}${dd}`;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c) return c; } catch {}
  const r = await fetch(`https://api.wikimedia.org/feed/v1/wikipedia/en/onthisday/events/${mm}/${dd}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('Wikipedia ' + r.status);
  const data = await r.json();
  const list = (data.events || []).filter((e) => TECH.test(e.text) || (e.pages || []).some((p) => TECH.test(p.description || '')))
    .map((e) => ({ year: e.year, text: e.text, url: e.pages?.[0]?.content_urls?.desktop?.page || '' }))
    .sort((a, b) => b.year - a.year);
  try { localStorage.setItem(key, JSON.stringify(list)); } catch {}
  return list;
}

// Saved facts (this device; included in backups)
const KEY = 'devtube:factsSaved';
const readSaved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const factSaved = {
  ids: () => readSaved(),
  has: (id) => readSaved().includes(id),
  toggle(id) {
    const s = readSaved(); const on = !s.includes(id);
    try { localStorage.setItem(KEY, JSON.stringify(on ? [id, ...s] : s.filter((x) => x !== id))); } catch {}
    return on;
  },
};
