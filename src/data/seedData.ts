import {
  DailyMission,
  DailyWordPoint,
  ScenarioTemplate,
  SkillKey,
  StoryVerseState,
  VocabWord,
} from '../types/storyverse';

export const STUDIO_HERO_IMAGE = '/src/assets/images/hero_storyverse_studio_1798471175829.webp';

export const SKILL_LABELS: Record<SkillKey, string> = {
  vocabulary: 'Vocabulary',
  grammar: 'Grammar',
  descriptiveWriting: 'Descriptive Writing',
  emotionalExpression: 'Emotional Expression',
  creativity: 'Creativity',
  storytelling: 'Storytelling',
  sentenceConstruction: 'Sentence Construction',
  dialogueWriting: 'Dialogue Writing',
  clarity: 'Clarity & Coherence',
};

export const LEVEL_TITLES = [
  { level: 1, title: 'Aspiring Storyteller', minXp: 0 },
  { level: 2, title: 'Scene Weaver', minXp: 180 },
  { level: 3, title: 'Voice Finder', minXp: 420 },
  { level: 4, title: 'Atmosphere Crafter', minXp: 750 },
  { level: 5, title: 'Literary Explorer', minXp: 1200 },
  { level: 6, title: 'Master Narrator', minXp: 1800 },
];

export function getLevelInfo(xp: number) {
  let current = LEVEL_TITLES[0];
  let next = LEVEL_TITLES[1];
  for (let i = 0; i < LEVEL_TITLES.length; i++) {
    if (xp >= LEVEL_TITLES[i].minXp) {
      current = LEVEL_TITLES[i];
      next = LEVEL_TITLES[i + 1] ?? {
        level: current.level + 1,
        title: 'Luminary Author',
        minXp: current.minXp + 800,
      };
    }
  }
  const span = Math.max(1, next.minXp - current.minXp);
  const progress = Math.min(100, Math.round(((xp - current.minXp) / span) * 100));
  return {
    ...current,
    nextLevelXp: next.minXp,
    nextTitle: next.title,
    progressPercent: progress,
  };
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildLast7Days(): DailyWordPoint[] {
  const points: DailyWordPoint[] = [];
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    points.push({ date: key, label: dayNames[d.getDay()], words: 0 });
  }
  return points;
}

export const INITIAL_SCENARIOS: ScenarioTemplate[] = [
  {
    id: 'the-last-train',
    title: 'The Last Train',
    tagline: 'Every passenger on the train is staring at you.',
    genre: 'Literary Mystery',
    mood: 'Quiet suspense',
    imageUrl: '/src/assets/images/story_last_train_1798471173091.webp',
    targetChapters: 5,
    openingTitle: 'Chapter 1: Between Stations',
    openingScene:
      'Rain streaks the arched glass of the 11:48 commuter train, blurring the lavender dusk into long ribbons of violet and gold. The brass sconces hum overhead. You reach into your coat pocket to silence your phone—and notice the silence inside the carriage is no longer ordinary. Across the velvet seats, newspapers sit lowered. A young woman holds a teacup mid-air. Even the conductor by the rear door has turned. Every single passenger is staring straight at you, waiting for you to speak.',
    writingTaskType: 'Sensory & Emotional Reaction',
    writingTask:
      'Describe what you notice first about the passengers and capture the exact shift in your emotions inside this quiet carriage. Aim for concrete details instead of naming fear directly.',
    suggestedWordCount: 65,
    decisions: [
      {
        id: 'meet-gaze',
        label: 'Meet the woman’s gaze',
        description: 'Look directly at the woman holding the teacup and ask why everyone stopped.',
      },
      {
        id: 'check-reflection',
        label: 'Look at your window reflection',
        description: 'Turn toward the rain-streaked glass to see if something changed behind you.',
      },
      {
        id: 'step-aisle',
        label: 'Walk toward the conductor',
        description: 'Stand slowly and move down the narrow aisle toward the rear door.',
      },
      {
        id: 'check-ticket',
        label: 'Inspect your coat pocket',
        description: 'Pull out whatever rests in your pocket before anyone else makes a move.',
      },
    ],
    continuitySeeds: [
      'Setting: 11:48 vintage commuter train during lavender rain',
      'Key detail: Brass sconces, plum velvet seats, eerie silence',
      'Unresolved figure: Woman holding a suspended teacup',
      'Unresolved figure: Conductor standing by the rear door',
    ],
  },
  {
    id: 'the-forgotten-letter',
    title: 'The Forgotten Letter',
    tagline: 'You discover a letter written to you 50 years before you were born.',
    genre: 'Poetic Speculative',
    mood: 'Nostalgic wonder',
    imageUrl: '/src/assets/images/story_forgotten_letter_1798471174254.webp',
    targetChapters: 5,
    openingTitle: 'Chapter 1: The Lavender Wax Seal',
    openingScene:
      'While clearing your late grandmother’s pale walnut writing desk, your fingers catch a false drawer lining. Beneath it lies a single cream linen envelope sealed in dusty-violet wax, tied loosely with dried lavender stems. Your full name is written across the front in confident fountain-pen ink. Beneath your name, the postmark reads a date fifty years before you were born. The wax crackles faintly against your thumb as morning light drifts through the linen curtain.',
    writingTaskType: 'Atmosphere & Internal Thought',
    writingTask:
      'Write the thoughts racing through your mind as you decide whether to break the seal, and weave in at least two sensory details from the desk or morning room.',
    suggestedWordCount: 65,
    decisions: [
      {
        id: 'break-seal',
        label: 'Break the wax seal carefully',
        description: 'Slide a brass letter opener beneath the violet wax and read the first page.',
      },
      {
        id: 'inspect-postmark',
        label: 'Study the handwriting and postmark',
        description: 'Compare the ink strokes to old family photographs on the desk first.',
      },
      {
        id: 'smell-lavender',
        label: 'Hold it closed by the window',
        description: 'Carry the envelope into the light and search for hidden watermarks or notes.',
      },
      {
        id: 'search-drawer',
        label: 'Search deeper beneath the desk',
        description: 'Check whether a second envelope or fountain pen was left alongside it.',
      },
    ],
    continuitySeeds: [
      'Setting: Sunlit room with grandmother’s pale walnut desk',
      'Object: Cream envelope with dusty-violet wax seal and dried lavender',
      'Mystery: Addressed to the narrator fifty years before their birth',
    ],
  },
  {
    id: 'the-unknown-caller',
    title: 'The Unknown Caller',
    tagline: 'Someone calls you and claims to know your future.',
    genre: 'Contemporary Suspense',
    mood: 'Intimate intrigue',
    imageUrl: '/src/assets/images/story_unknown_caller_1798471174399.webp',
    targetChapters: 5,
    openingTitle: 'Chapter 1: Rain on the Line',
    openingScene:
      'Dusk settles violet over the city skyline, and rain traces silver lines down your apartment window. You haven’t plugged the vintage plum rotary phone into a landline in months—it was only a keepsake on the sill. Yet tonight it rings once, deep and unmistakably real. When you lift the receiver, static softens into a calm, familiar voice you can’t quite place: “Don’t open the blue door tomorrow morning. You already dropped your keys once—don’t let it happen again.”',
    writingTaskType: 'Dialogue & Tension',
    writingTask:
      'Write your spoken response to the caller and describe how your hand, breathing, or posture reacts as you hear the city lights blur outside.',
    suggestedWordCount: 65,
    decisions: [
      {
        id: 'challenge-caller',
        label: 'Ask how they know your keys',
        description: 'Press them calmly for one unmistakable detail about tonight.',
      },
      {
        id: 'trace-voice',
        label: 'Listen for background sounds',
        description: 'Stay silent for a heartbeat to hear clues behind the caller’s voice.',
      },
      {
        id: 'follow-cord',
        label: 'Trace the unplugged phone cord',
        description: 'Keep speaking while bending down to verify the cord still lies disconnected.',
      },
      {
        id: 'ask-future',
        label: 'Ask what waits behind the blue door',
        description: 'Let curiosity win and demand to know the warning’s meaning.',
      },
    ],
    continuitySeeds: [
      'Setting: Rainy apartment windowsill at violet dusk',
      'Object: Unplugged vintage plum rotary phone and open notebook',
      'Warning: "Don’t open the blue door tomorrow morning"',
      'Clue: Caller mentions dropped keys',
    ],
  },
  {
    id: 'the-empty-house',
    title: 'The Empty House',
    tagline: 'You enter a house where every clock has stopped.',
    genre: 'Magical Realism',
    mood: 'Poetic stillness',
    imageUrl: '/src/assets/images/story_empty_house_1798471174274.webp',
    targetChapters: 5,
    openingTitle: 'Chapter 1: Where Minutes Rest',
    openingScene:
      'A breeze lifts sheer lilac curtains across the sunlit foyer, yet the air carries none of the rustling sound you expect. Dozens of brass and porcelain clocks climb the pale plaster wall above the herringbone floor. Every pendulum hangs motionless—yet none of the hands agree on the hour. One reads 3:14, another 11:02, another a hair past midnight. At the base of the winding staircase, a warm ceramic mug rests on the bench, its tea still gently steaming.',
    writingTaskType: 'Imagery & Wonder',
    writingTask:
      'Paint the stillness of this foyer using contrast—warm light against frozen brass, motion against silence—and hint at what pulls your character forward.',
    suggestedWordCount: 65,
    decisions: [
      {
        id: 'touch-mug',
        label: 'Step toward the steaming mug',
        description: 'Check if someone left moments ago—or if time holds it perpetually warm.',
      },
      {
        id: 'wind-clock',
        label: 'Try nudging a single pendulum',
        description: 'Reach up toward the smallest porcelain clock and set it gently in motion.',
      },
      {
        id: 'climb-stairs',
        label: 'Follow the breeze upstairs',
        description: 'Quietly climb the curved iron-railed staircase toward the open garden window.',
      },
      {
        id: 'read-clock-times',
        label: 'Copy down the frozen hours',
        description: 'Notice whether the mismatched clock hands spell out a pattern or date.',
      },
    ],
    continuitySeeds: [
      'Setting: Sunlit grand foyer with sheer lilac curtains and parquet floor',
      'Anomaly: Every clock stopped at a different hour',
      'Clue: Warm steaming mug resting at the base of the staircase',
    ],
  },
  {
    id: 'the-last-conversation',
    title: 'The Last Conversation',
    tagline: 'You receive a message from someone you haven’t spoken to in years.',
    genre: 'Emotional Drama',
    mood: 'Bittersweet warmth',
    imageUrl: '/src/assets/images/story_last_conversation_1798471176322.webp',
    targetChapters: 5,
    openingTitle: 'Chapter 1: Two Cups by the Glass',
    openingScene:
      'Five years of silence ended with seven words on your screen: “Same window table. Five minutes, if free.” Now twilight pools violet outside the café glass, and rain softens every streetlamp into amber ink. Two porcelain teacups sit on the pale stone table—one already poured for the way you used to take Earl Grey. The café door chimes behind you, familiar footsteps hesitate against the wooden floor, and you realize you have only a breath to decide who you are when you turn around.',
    writingTaskType: 'Emotional Subtext',
    writingTask:
      'Reveal the unspoken history between you and this person without summarizing the whole past. Use small gestures, memory fragments, or the quiet of the table.',
    suggestedWordCount: 65,
    decisions: [
      {
        id: 'smile-turn',
        label: 'Turn slowly and greet them',
        description: 'Meet their eyes with calm honesty and notice what changed over five years.',
      },
      {
        id: 'speak-first',
        label: 'Reference the teacup',
        description: 'Keep your tone light by pointing out they still remembered your order.',
      },
      {
        id: 'stay-still',
        label: 'Let them speak first',
        description: 'Rest your hands around your notebook and let them break the five-year silence.',
      },
      {
        id: 'open-notebook',
        label: 'Set something down on the table',
        description: 'Slide an old keepsake or unsent note beside their teacup before they sit.',
      },
    ],
    continuitySeeds: [
      'Setting: Quiet rainy corner café at violet twilight',
      'Detail: Two porcelain teacups, narrator’s Earl Grey remembered',
      'Conflict: Five years of unspoken silence ending with a sudden message',
    ],
  },
];

export interface GameDefinition {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  skillFocus: string;
  prompts: string[];
}

export const CREATIVE_GAMES: GameDefinition[] = [
  {
    id: 'sentence-makeover',
    name: 'Sentence Makeover',
    subtitle: 'Transform plain lines into luminous prose',
    description: 'Replace flat, telling statements with rhythm, vivid verbs, and sensory precision.',
    skillFocus: 'Descriptive Writing',
    prompts: [
      'Transform this plain sentence into something unforgettable: "She was sad while looking at the rain."',
      'Transform this plain sentence: "The old library smelled bad and was very quiet."',
      'Transform this plain sentence: "He walked quickly because he was nervous about being late."',
      'Transform this plain sentence: "The sunrise was pretty over the city."',
    ],
  },
  {
    id: 'what-if',
    name: 'What If?',
    subtitle: 'Imagine an extraordinary twist on ordinary life',
    description: 'Stretch imagination by exploring the quiet, surprising consequences of an impossible premise.',
    skillFocus: 'Creativity',
    prompts: [
      'What if every promise people broke turned into a tiny piece of coloured sea glass in their pocket?',
      'What if you woke up and realized you could hear the last sentence spoken inside any borrowed book?',
      'What if shadows moved three seconds behind the person who cast them?',
      'What if cities had a fifth season that lasted only one violet afternoon each year?',
    ],
  },
  {
    id: 'three-random-words',
    name: 'Three Random Words',
    subtitle: 'Weave unexpected elements into one micro-scene',
    description: 'Combine three unrelated words seamlessly into a coherent, atmospheric paragraph.',
    skillFocus: 'Storytelling',
    prompts: [
      'Write a mini-scene containing: porcelain, compass, hesitation.',
      'Write a mini-scene containing: lavender, ferry, apology.',
      'Write a mini-scene containing: lantern, voicemail, orchard.',
      'Write a mini-scene containing: velvet, echo, Tuesday.',
    ],
  },
  {
    id: 'finish-the-story',
    name: 'Finish the Story',
    subtitle: 'Carry an opening spark into an unexpected turn',
    description: 'Pick up the exact voice and mood of an incomplete paragraph and write its next beat.',
    skillFocus: 'Story Structure',
    prompts: [
      'Continue this scene: "The bakery closed at six, yet every midnight the flour on the counter arranged itself into a map of a town that didn’t exist on our island."',
      'Continue this scene: "I had packed only two suitcases for the move, so I couldn’t explain why a third velvet box waited by the elevator with my handwriting on the tag."',
      'Continue this scene: "My grandmother only ever whispered one rule about the greenhouse: never compliment the blue roses after dusk."',
    ],
  },
  {
    id: 'describe-without-naming',
    name: 'Describe Without Naming',
    subtitle: 'Evoke an object purely through sensation',
    description: 'Make the reader feel, hear, and recognize something instantly without ever writing its name.',
    skillFocus: 'Sensory Precision',
    prompts: [
      'Describe a thunderstorm without using the words: rain, thunder, lightning, storm, or cloud.',
      'Describe a cup of hot tea without using the words: tea, cup, hot, steam, or drink.',
      'Describe nostalgia without using the words: memory, past, miss, remember, or nostalgic.',
      'Describe a train station at midnight without using: train, station, tracks, or night.',
    ],
  },
  {
    id: 'dialogue-challenge',
    name: 'Dialogue Challenge',
    subtitle: 'Craft subtext where characters say half of what they mean',
    description: 'Write a crisp 4–8 line exchange driven by tension, tenderness, or unspoken truth.',
    skillFocus: 'Dialogue & Voice',
    prompts: [
      'Write a short conversation between two former best friends returning a borrowed jacket. Neither admits they miss the other.',
      'Write dialogue between a clockmaker and a customer asking to repair a watch that runs backwards.',
      'Write a conversation where one character wants to leave town tomorrow and the other already knew.',
    ],
  },
  {
    id: 'emotion-translator',
    name: 'Emotion Translator',
    subtitle: 'Convert abstract feelings into lived moments',
    description: 'Show a nuanced emotion strictly through body language, objects, silence, and surroundings.',
    skillFocus: 'Emotional Expression',
    prompts: [
      'Show quiet relief after weeks of anxiety—without naming relief or anxiety.',
      'Show the ache of outgrowing a place you once loved.',
      'Show pride disguised as restraint when someone you love finally succeeds.',
      'Show sudden courage right before saying something difficult.',
    ],
  },
];

export const INITIAL_VOCAB: VocabWord[] = [
  {
    id: 'vocab-1',
    word: 'Crepuscular',
    pronunciation: 'kri-PUSS-kyoo-ler',
    partOfSpeech: 'adjective',
    category: 'Descriptive',
    definition: 'Relating to, resembling, or active during twilight.',
    nuanceNote: 'Soft, poetic, and painterly—ideal when "evening" or "dusk" feels too flat.',
    synonyms: ['twilit', 'dusky', 'gloaming', 'dim'],
    examples: [
      'A crepuscular hush settled over the conservatory as the last amber rays retreated.',
      'The train carried us through crepuscular hills where windows blinked awake one by one.',
    ],
    metaphorExample: 'Twilight painted the harbor in crepuscular watercolor.',
    challengePrompt: 'Write one sentence describing a quiet room or street using "crepuscular".',
    saved: true,
    mastered: false,
    isWordOfDay: true,
  },
  {
    id: 'vocab-2',
    word: 'Linger',
    pronunciation: 'LING-ger',
    partOfSpeech: 'verb',
    category: 'Emotional',
    definition: 'To stay in a place or feeling longer than necessary because of reluctance to leave.',
    nuanceNote: 'Carries tenderness and hesitation—stronger than "stay" when emotion tugs at a scene.',
    synonyms: ['loiter', 'tarry', 'drift', 'persist'],
    examples: [
      'Her laughter lingered in the stairwell long after the apartment door clicked shut.',
      'He lingered over the final line of the letter, unwilling to make it real.',
    ],
    metaphorExample: 'The perfume of dried lavender lingered like an unfinished sentence.',
    challengePrompt: 'Use "linger" to describe a sound, scent, or unspoken word after someone exits.',
    saved: false,
    mastered: false,
  },
  {
    id: 'vocab-3',
    word: 'Ephemeral',
    pronunciation: 'ih-FEM-er-uhl',
    partOfSpeech: 'adjective',
    category: 'Descriptive',
    definition: 'Lasting for a very short time; fleeting and delicate.',
    nuanceNote: 'Pairs naturally with beauty, light, seasons, and fragile moments of connection.',
    synonyms: ['fleeting', 'transient', 'evanescent', 'brief'],
    examples: [
      'She photographed the ephemeral frost lacing the greenhouse glass before noon erased it.',
      'Their truce felt ephemeral, balanced like a teacup near the edge of a table.',
    ],
    metaphorExample: 'Spring warmth was an ephemeral guest who left petals behind.',
    challengePrompt: 'Write a sentence capturing an ephemeral moment from your daily life.',
    saved: true,
    mastered: false,
  },
  {
    id: 'vocab-4',
    word: 'Wistful',
    pronunciation: 'WIST-ful',
    partOfSpeech: 'adjective',
    category: 'Emotional',
    definition: 'Having or showing a feeling of quiet, regretful longing.',
    nuanceNote: 'More nuanced than "sad"—it blends warmth for what was with the ache that it passed.',
    synonyms: ['yearning', 'nostalgic', 'pensive', 'melancholic'],
    examples: [
      'A wistful half-smile crossed her face as she traced the chipped rim of the porcelain cup.',
      'He cast one wistful glance at the illuminated café window before turning into the rain.',
    ],
    metaphorExample: 'The violin held a wistful brightness, like autumn sunlight through curtains.',
    challengePrompt: 'Describe a character’s gesture that shows a wistful memory without saying "missed".',
    saved: false,
    mastered: false,
  },
  {
    id: 'vocab-5',
    word: 'Gossamer',
    pronunciation: 'GOSS-uh-mer',
    partOfSpeech: 'noun / adjective',
    category: 'Metaphors & Similes',
    definition: 'Something extraordinarily delicate, light, and airy—like fine silk or morning mist.',
    nuanceNote: 'Creates tactile softness in visual metaphors for curtains, fog, light, or hope.',
    synonyms: ['diaphanous', 'delicate', 'sheer', 'filmy'],
    examples: [
      'Gossamer curtains swelled gently inward as the garden wind found the foyer.',
      'Only a gossamer thread of trust remained between them after the silence.',
    ],
    metaphorExample: 'Her promise hung as fragile as gossamer over rain-soaked leaves.',
    challengePrompt: 'Craft a simile or metaphor using "gossamer" for a feeling or weather image.',
    saved: false,
    mastered: false,
  },
  {
    id: 'vocab-6',
    word: 'Cadence',
    pronunciation: 'KAY-dens',
    partOfSpeech: 'noun',
    category: 'Contextual',
    definition: 'A natural rhythmic rise and fall in voice, footsteps, music, or prose.',
    nuanceNote: 'Elevates dialogue scenes when you want to describe HOW someone speaks.',
    synonyms: ['rhythm', 'tempo', 'inflection', 'flow'],
    examples: [
      'The unhurried cadence of the caller’s voice felt more unsettling than a shout.',
      'Footsteps fell into a steady cadence along the wooden platform.',
    ],
    metaphorExample: 'Her sentences carried the soothing cadence of rain against stone.',
    challengePrompt: 'Use "cadence" in a sentence about dialogue or a natural sound.',
    saved: false,
    mastered: false,
  },
  {
    id: 'vocab-7',
    word: 'Bittersweet',
    pronunciation: 'BIT-er-sweet',
    partOfSpeech: 'adjective',
    category: 'Emotional',
    definition: 'Arousing both pleasure and sorrow at the same time.',
    nuanceNote: 'Essential for endings, reunions, and coming-of-age turning points.',
    synonyms: ['poignant', 'wistful', 'mixed', 'tender-sad'],
    examples: [
      'Packing the studio felt bittersweet: every empty shelf made room for what came next.',
      'It was a bittersweet victory—the letter answered one question and opened three more.',
    ],
    metaphorExample: 'Goodbyes taste bittersweet, like dark chocolate after warm tea.',
    challengePrompt: 'Describe a bittersweet object someone keeps in a drawer.',
    saved: false,
    mastered: false,
  },
  {
    id: 'vocab-8',
    word: 'Luminous',
    pronunciation: 'LOO-mih-nus',
    partOfSpeech: 'adjective',
    category: 'Metaphors & Similes',
    definition: 'Softly glowing or radiating light from within; vividly clear.',
    nuanceNote: 'Use for moonlight, eyes, quiet hope, or memory—far richer than "bright".',
    synonyms: ['radiant', 'glowing', 'incandescent', 'opalescent'],
    examples: [
      'Against the rain-dark window, her reflection appeared almost luminous.',
      'The evening turned luminous with lavender reflections across the wet cobblestones.',
    ],
    metaphorExample: 'One luminous memory anchored her through the long quiet winter.',
    challengePrompt: 'Write a metaphor pairing "luminous" with an emotion or sound.',
    saved: false,
    mastered: false,
  },
];

export function createDailyMissions(): DailyMission[] {
  return [
    {
      id: 'm-chapter',
      label: 'Write a chapter in today’s Daily Story Journey',
      completed: false,
      section: 'journey',
      kind: 'chapter',
    },
    {
      id: 'm-feedback',
      label: 'Review AI feedback and try a sentence rewrite',
      completed: false,
      section: 'journey',
      kind: 'feedback',
    },
    {
      id: 'm-vocab',
      label: 'Practice the Word of the Day in Vocabulary Lab',
      completed: false,
      section: 'vocabulary',
      kind: 'vocab',
    },
    {
      id: 'm-game',
      label: 'Complete one Creative Thinking Game',
      completed: false,
      section: 'games',
      kind: 'game',
    },
  ];
}

export function createInitialState(): StoryVerseState {
  const today = getTodayKey();
  const baseSkills = {
    vocabulary: 42,
    grammar: 48,
    descriptiveWriting: 40,
    emotionalExpression: 38,
    creativity: 45,
    storytelling: 40,
    sentenceConstruction: 44,
    dialogueWriting: 39,
    clarity: 46,
  };
  return {
    version: 2,
    profile: {
      name: 'Writer',
      preferredGenre: 'Mystery',
      dailyWordGoal: 250,
      xp: 0,
      streak: 0,
      lastActiveDate: '',
      sidebarCollapsed: false,
      programStartDate: today,
    },
    skills: { ...baseSkills },
    initialSkills: { ...baseSkills },
    unlockedAchievements: [],
    stories: [],
    activeStoryId: null,
    drafts: [
      {
        id: 'draft-welcome',
        title: 'Untitled Scene Draft',
        folder: 'Personal Essays',
        html: '<p>Begin a freewriting scene here whenever inspiration arrives—use the formatting bar above, save snapshots, or ask your AI Mentor for focused craft suggestions.</p>',
        plainText:
          'Begin a freewriting scene here whenever inspiration arrives—use the formatting bar above, save snapshots, or ask your AI Mentor for focused craft suggestions.',
        wordCount: 23,
        charCount: 158,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        history: [],
      },
    ],
    vocab: INITIAL_VOCAB,
    gameAttempts: [],
    gameBests: {},
    mentorSessions: [],
    comparisons: [],
    programProgress: {},
    weeklyAssessments: [],
    activities: [],
    missions: createDailyMissions(),
    missionsDate: today,
    wordHistory: buildLast7Days(),
    customScenarios: [],
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
