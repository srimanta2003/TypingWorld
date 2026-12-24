export const COMMON_WORDS = [
  'time', 'year', 'people', 'way', 'day', 'man', 'thing', 'woman', 'life', 'child',
  'world', 'school', 'state', 'family', 'student', 'group', 'country', 'problem', 'hand', 'part',
  'place', 'case', 'week', 'company', 'system', 'program', 'question', 'work', 'number', 'night',
  'point', 'home', 'water', 'room', 'mother', 'area', 'money', 'story', 'fact', 'month',
  'right', 'study', 'book', 'eye', 'job', 'word', 'business', 'issue', 'side', 'kind',
  'head', 'house', 'service', 'friend', 'father', 'power', 'hour', 'game', 'line', 'end',
  'member', 'law', 'car', 'city', 'name', 'team', 'minute', 'idea', 'body', 'back',
  'parent', 'face', 'others', 'level', 'office', 'door', 'health', 'person', 'art', 'war',
  'history', 'party', 'result', 'change', 'morning', 'reason', 'research', 'girl', 'moment', 'air',
  'teacher', 'force', 'sound', 'voice', 'river', 'light', 'clear', 'focus', 'speed', 'craft',
  'build', 'write', 'learn', 'shape', 'quiet', 'sharp', 'steady', 'rhythm', 'simple', 'modern',
  'design', 'motion', 'signal', 'bridge', 'window', 'memory', 'engine', 'screen', 'letter', 'key',
  'frame', 'scale', 'track', 'score', 'skill', 'habit', 'daily', 'energy', 'smooth', 'direct',
  'method', 'detail', 'format', 'search', 'record', 'stream', 'future', 'carbon', 'silver', 'amber',
  'garden', 'harbor', 'island', 'forest', 'planet', 'cloud', 'storm', 'breeze', 'valley', 'summit',
  'timber', 'marble', 'canvas', 'pencil', 'paper', 'socket', 'packet', 'vector', 'matrix', 'cipher',
  'global', 'market', 'growth', 'value', 'trust', 'client', 'metric', 'report', 'branch', 'thread',
  'before', 'during', 'always', 'around', 'should', 'would', 'could', 'really', 'little', 'across',
  'create', 'driven', 'native', 'stable', 'secure', 'active', 'public', 'strong', 'bright', 'silent',
];

export const ADVANCED_WORDS = [
  'algorithm', 'architecture', 'asynchronous', 'benchmark', 'calibration', 'chronology',
  'consistency', 'cryptography', 'deterministic', 'efficiency', 'equilibrium', 'ergonomics',
  'exponential', 'fluorescence', 'granularity', 'hemisphere', 'hypothesis', 'infrastructure',
  'interpolation', 'jurisdiction', 'juxtaposition', 'kinematics', 'lexicon', 'logarithmic',
  'maintenance', 'meticulous', 'middleware', 'momentum', 'navigation', 'observation',
  'optimization', 'orchestration', 'oscillation', 'paradigm', 'peripheral', 'persistence',
  'perspective', 'phenomenon', 'precision', 'probability', 'productivity', 'quantitative',
  'resilience', 'rhythmically', 'scaffolding', 'sensitivity', 'simultaneous', 'specificity',
  'spontaneous', 'sustainability', 'symmetry', 'synchronization', 'systematic', 'telemetry',
  'temperature', 'throughput', 'trajectory', 'transparency', 'verification', 'vocabulary',
];

export const QUOTES = [
  'Simplicity is about subtracting the obvious and adding the meaningful. Great tools disappear so focus can remain completely on the work.',
  'Excellence is never an accident. It is always the result of high intention, sincere effort, and intelligent execution across many quiet hours.',
  'Speed without accuracy is noise, while calm precision gradually compounds into effortless momentum over weeks of deliberate practice.',
  'Good design makes complex systems feel obvious. Every detail should earn its place by serving clarity, rhythm, and lasting usefulness.',
  'The shortest path to mastery is honest feedback paired with small daily improvements that test your limits without sacrificing control.',
  'Consistency outperforms intensity when building any physical skill. Ten focused minutes every morning rewires muscle memory faster than rare marathons.',
];

export const PARAGRAPHS = [
  'Developing fluid typing speed starts with relaxed posture and steady cadence. Instead of rushing toward isolated bursts, keep your eyes ahead of the active word so your fingers naturally chain familiar letter groups together. When an error occurs, pause just long enough to notice the key pair responsible, then rebuild rhythm smoothly without hammering the keyboard.',
  'Modern software workflows reward people who can translate clear thoughts into structured text quickly. Whether writing technical documentation, composing clear messages, or navigating keyboard-driven tools, reducing friction at the fingertips preserves mental energy for deeper problem solving and creative judgment.',
  'Competitive typists treat accuracy as the true multiplier of speed. Every mistyped character steals three beats: the wrong stroke, the pause to register it, and the correction required to recover. Aiming for ninety-eight percent accuracy steadily lifts raw pace far more reliably than pushing reckless speed.',
];

export const DAILY_CHALLENGE_POOL = [
  {
    title: 'Precision Tempo',
    difficulty: 'Standard',
    promptText:
      'Focus builds speed faster than force ever could. Keep your wrists level, trust the home row, and let every word land cleanly before accelerating into the next phrase.',
  },
  {
    title: 'Technical Cadence',
    difficulty: 'Intermediate',
    promptText:
      'Clean architecture relies on predictable boundaries, clear naming, and disciplined verification. Measure the bottleneck directly before tuning the system for higher throughput.',
  },
  {
    title: 'Punctuation Rhythm',
    difficulty: 'Advanced',
    promptText:
      'Wait, pause, and read ahead! Crisp punctuation—commas, hyphens, and crisp periods—separates hurried keystrokes from effortless, publication-ready flow.',
  },
  {
    title: 'Balanced Flow',
    difficulty: 'Standard',
    promptText:
      'Quiet consistency shapes lasting mastery. Return tomorrow, beat your steady average by a single percent, and let small accurate sessions compound into real confidence.',
  },
];

export function generateWordSequence(options: {
  mode: string;
  wordCount?: number;
  punctuation?: boolean;
  numbers?: boolean;
  customText?: string;
  targetKeys?: string[];
}): string {
  const { mode, wordCount = 45, punctuation = false, numbers = false, customText = '', targetKeys = [] } = options;

  if (mode === 'custom' && customText.trim()) {
    return customText.trim().replace(/\s+/g, ' ');
  }

  if (mode === 'quote') {
    return QUOTES[Math.floor(Math.random() * QUOTES.length)];
  }

  if (mode === 'paragraph') {
    return PARAGRAPHS[Math.floor(Math.random() * PARAGRAPHS.length)];
  }

  let pool = COMMON_WORDS;
  if (mode === 'advanced') {
    pool = [...ADVANCED_WORDS, ...COMMON_WORDS.slice(0, 60)];
  } else if (targetKeys.length > 0) {
    const lowerTargets = targetKeys.map((k) => k.toLowerCase());
    const matching = [...COMMON_WORDS, ...ADVANCED_WORDS].filter((word) =>
      lowerTargets.some((t) => word.toLowerCase().includes(t)),
    );
    if (matching.length >= 12) {
      pool = matching;
    }
  }

  const out: string[] = [];
  const marks = ['.', ',', '!', '?', ';', ':'];

  for (let i = 0; i < wordCount; i++) {
    if ((numbers || mode === 'numbers') && i > 0 && Math.random() < 0.22) {
      const len = 1 + Math.floor(Math.random() * 4);
      const num = Math.floor(10 ** (len - 1) + Math.random() * 9 * 10 ** (len - 1));
      out.push(String(num));
      continue;
    }

    let word = pool[Math.floor(Math.random() * pool.length)];
    if (punctuation || mode === 'punctuation' || mode === 'advanced') {
      if (i === 0 || (i > 0 && /[.!?]$/.test(out[i - 1]))) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
      }
      if (i > 0 && i < wordCount - 1 && Math.random() < 0.2) {
        word += marks[Math.floor(Math.random() * marks.length)];
      }
    }
    out.push(word);
  }

  if ((punctuation || mode === 'punctuation' || mode === 'advanced') && out.length > 0 && !/[.!?]$/.test(out[out.length - 1])) {
    out[out.length - 1] += '.';
  }

  return out.join(' ');
}

export function generatePracticeDrill(focusType: string, weakKeys: string[] = []): string {
  switch (focusType) {
    case 'beginner':
      return 'sad lad fad ask fall flask glass dad add all half shall dash flash ask dad fall lad';
    case 'intermediate':
      return 'there their where while which bright light sight might night think thank thing sound found round ground';
    case 'advanced':
      return generateWordSequence({ mode: 'advanced', wordCount: 28, punctuation: true });
    case 'speed':
      return generateWordSequence({ mode: 'words', wordCount: 40 });
    case 'accuracy':
      return generateWordSequence({ mode: 'advanced', wordCount: 22, punctuation: true, numbers: true });
    case 'weak-keys':
    default: {
      const keys = weakKeys.length ? weakKeys.slice(0, 4) : ['e', 'r', 't', 's'];
      return generateWordSequence({ mode: 'words', wordCount: 30, targetKeys: keys });
    }
  }
}

export function getDailyChallengeForDate(dateKey: string) {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) % 100000;
  }
  const picked = DAILY_CHALLENGE_POOL[hash % DAILY_CHALLENGE_POOL.length];
  return {
    challengeDate: dateKey,
    ...picked,
  };
}
