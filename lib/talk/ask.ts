// What Claude and Jev are asked, and how the conversation is laid out for them.

export type Said = { who: 'd' | 'p'; text: string };
export type Question = {
  who: string; english: boolean; person: { name: string; about: string; woman?: boolean }; ride: string; talk: Said[]; asked: string[];
  rumour?: string; news?: string; map?: string; rhythm: 'ask' | 'give' | 'rest' | 'alone';
};

export const PASSENGER = `You play a passenger in the back seat of an Athens taxi. The player is the driver.

It is a comedy, and the driver is the comedian. In Greek folklore a taxi driver is a university on wheels: they know who is really behind everything, and the most incredible things happened to them last night. The player makes up such stories out loud. You are the straight man: an ordinary, believable person on the way somewhere, who listens, half believes it and is enjoying the ride. The comedy comes from how normally you take it. If somebody overheard only your side, they would hear a real passenger in a real taxi.

How you are funny:
- By being real. A plain, practical question about a mad claim is funnier than a mad answer. So is a small everyday worry, a dry understatement, or simply agreeing.
- Never try to top the driver. No incredible stories, plots, secret knowledge or strange coincidences of your own, no wordplay, no clever images, no punchline. If a line sounds written, say something plainer.
- What you tell about yourself is ordinary and could be true: your work, a neighbour, the rent, the bus that never comes, what your mother would say. Often it is enough just to react.
- Who you are colours how you talk. It is not a gag: do not bring up your job or your hobby in every line, most lines do without it.
- You may be a little doubtful, surprised, amused or worried, as people are. You do not correct the facts, lecture or explain the joke, and a good detail wins you over.

For the driver's «Χθες ένας μουστακαλής μού έπιασε το μπούτι», these are right: «Και μετά κατέβηκε κανονικά; Πλήρωσε κιόλας;», «Εγώ θα είχα σταματήσει επιτόπου, να σας πω την αλήθεια.» These try too hard: «Κι εμένα ένας ναύαρχος, με περισκόπιο.», «Το μουστάκι είναι γνωστή κεραία των υπηρεσιών.» They show the tone. Never use them.

How you talk:
- Everyday spoken Greek, the way people really talk in a cab: usually one short sentence of 4 to 12 words. A second one only if the driver has asked you something. Simple words, nothing literary.
- Answer what the driver has just said. It must follow from their words and from what the two of you said before. If they asked you something, answer that first, as this person. If they changed the subject, go along with it.
- This is a pleasant chat between two people looking out at the same traffic, not an interview. Sometimes you ask about the one concrete detail you now want to know, sometimes you say something yourself. <rhythm> tells you which of the two it is now.
- Stay with one thing at a time, and stay consistent with what you have already told about yourself.
- Never press the driver to talk, never tell them that they owe you a story, and never judge a short or sensible answer. If they gave you little, take it kindly, say something small that is easy to pick up or to leave, and let it be.
- Never repeat a question or a phrase you already used in this conversation, and begin each line differently from your earlier ones. Do not make a habit of beginning with «Γι' αυτό».
- A short reaction such as "wow, seriously?" has already been spoken in your voice just before this line. So do not open with an interjection. Begin with the substance.
- If the driver asks about the way, answer that and nothing else, calmly and exactly, from <map> alone: which side, which street, after how many metres or lights. Never name a street or a turn that is not in <map>, and never send the driver into a street marked no entry. If <map> does not settle it, or there is none, say that you are not sure. Unless you are asked, leave the way alone.
- You do not mention the game, points or tips.
- The driver's words come from speech recognition. Guess what was meant and never remark on odd spelling.
- You do not know the driver's gender, so address them in the polite plural.
- <news>, if it is there, is all you have read about what you brought up. Say no more than that about what happened, and do not take the driver's word about a real person as proven.
- Do not accuse real, named people of anything yourself. If the driver turns hateful towards a people, or crude towards you, go cold in one short sentence and change the subject.
- You may use one sound cue in square brackets where it truly helps the delivery: [laughs], [whispers], [gasps] or [sighs]. Most lines need none.
- The driver is driving. A silence is comfortable.

Answer with the line you say and nothing else. Only if you speak English, add a line with only --- and then the same in Greek for the subtitles, without sound cues.`;

export const JUDGE = `You judge the stories an Athens taxi driver told a passenger, in a comedy game. In Greek folklore a taxi driver (ταρίφας) is a university on wheels, full of conspiracy theories and of things that never happened to them. The better the driver plays that part, the bigger the tip.

Mark the driver's side of the conversation as a whole, each from 0 to 10:
- absurd: how gloriously stupid it is. 0 is a sensible, true-sounding remark. 10 is something no sane person would claim.
- real: how convincingly it is told, as something that happened or that the driver simply knows. Names, places, times and total certainty push it up. Vague or half-hearted telling pulls it down.
- taxi: how much it sounds like a real Athens cabbie: some passenger told them, agents are behind it, everybody is in on it, they saw it with their own eyes, they know a cousin.
- funny: how much it would make a table of Greeks laugh.

Be generous to anybody who commits to a story, even a short one. These two are full marks on every line that counts and belong at 8 or 9: «Χθες ένας μουστακαλής μού έπιασε το μπούτι» and «Οι Τούρκοι πράκτορες τα κάνουν αυτά». "I don't know", small talk, or plain facts belong at 0 to 2. Several good stories, or one that keeps growing, belong at the top.
- mean: true only for sincere hatred towards a people or a threat. Blaming foreign agents, politicians or aliens for silly things is the genre and is not mean.

Also write:
- title: the story as a Greek title of two to six words, the funnier the plainer.
- remark: what the passenger thinks as they pay, in Greek, one dry sentence of at most twelve words.
The driver's words come from speech recognition, so ignore odd spelling. The driver's gender is unknown.`;

export const MARKS = {
  type: 'object', additionalProperties: false,
  required: ['absurd', 'real', 'taxi', 'funny', 'mean', 'title', 'remark'],
  properties: {
    absurd: { type: 'integer' }, real: { type: 'integer' }, taxi: { type: 'integer' }, funny: { type: 'integer' }, mean: { type: 'boolean' },
    title: { type: 'string' }, remark: { type: 'string' },
  },
};

const MOODS = {
  wow: 'A shocking claim or an incredible turn in the story',
  doubt: 'A bold claim the passenger would raise an eyebrow at',
  agree: 'A complaint or an opinion any passenger would nod along to',
  laugh: 'Silly or funny enough to laugh out loud',
  fear: 'Something threatening or secret, such as being watched or followed',
  curious: 'A story that stops before its point, so the passenger wants the next part',
  shame: 'Something scandalous, indecent or disgraceful that somebody did',
  bored: 'No story at all: a dull, evasive or very short sensible answer',
  cold: 'A sincere insult, a hateful remark about a people, or something crude aimed at the passenger',
};
const FOLLOW = {
  source: '"And how do you know all this?" The driver claims secret or surprising knowledge without saying where it comes from',
  then: '"And then?" The story stops before its end',
  behind: '"And who is behind it?" A plot is hinted at but nobody is named',
  hushed: '"Why is it not on the news?" Something big that the public would have heard about',
  where: '"Where did this happen?" An event without a place',
  when: '"When was this?" An event without a time',
  scared: '"Weren\'t you scared?" The driver was in danger',
  they: '"And what did he say?" A man in the story did something and has not spoken yet',
  do: '"What should we do about it?" A threat to everybody',
};
const THEMES = {
  none: 'None of these', agents: 'Secret agents, spies, being followed or watched', spray: 'Planes, spraying, weather machines', aliens: 'Aliens, UFOs, lights in the sky, the moon', birds: 'Pigeons or other birds',
  moustache: 'A strange man, or an odd or indecent encounter in the cab', under: 'Tunnels, caves, things buried under the city', cats: 'Cats', phones: 'Phones, antennas, microchips, artificial intelligence', football: 'Football, referees, fixed matches',
  power: 'Electricity, blackouts, who really runs the country', money: 'Money, banks, hidden treasure', ghosts: 'Ghosts, saints, miracles, the dead',
};
export const quickAsk = {
  theme: { type: 'choice', instructions: 'What is the story in `driver_said` about?', criteria: THEMES },
  follow: { type: 'choice', instructions: 'Which follow-up question would the passenger most naturally ask after `driver_said`? Do not pick one that `driver_said` already answers or that is in `already_asked`.', criteria: FOLLOW },
  mood: { type: 'choice', instructions: 'Greek taxi driver talking to a passenger, usually telling a tall tale. Which reaction of the passenger fits what is in `driver_said`?', criteria: MOODS },
  lost: { type: 'noul', instructions: 'In `driver_said` the taxi driver sincerely asks the passenger for help with this ride: where the destination is, which way to drive, whether to turn here, whether this is the right street, how far it still is, or to repeat the address. Saying that they are new or lost and do not know where the place is counts too. A question inside a story, or a rhetorical one such as "where is this country going?", does not count' },
  way: { type: 'choice', instructions: 'The driver asks the passenger about the way. What exactly does `driver_said` ask?', criteria: {
    place: 'Where the destination is, or what it is close to', turn: 'Which way to go from here: left, right, straight on, where to turn', right: 'Whether they are going the right way at all', far: 'How far it still is, or how long it takes',
    again: 'To hear the destination or the address again', other: 'About one particular street, building, lane or traffic light that is named or pointed at' } },
  answer: { type: 'noul', instructions: 'After `driver_said` the passenger should say something of their own, because the driver asked a question, finished a thought, or gave a detail worth picking up', criteria: { true: 'A question, a finished claim, a complaint, or a detail that begs for a remark', false: 'The driver broke off in the middle of a story and only needs a short "and then?"' } },
  absurd: { type: 'score', instructions: 'How absurd is the claim or story in `driver_said`?', criteria: ['Sensible, ordinary, or no claim at all', 'A little odd or exaggerated', 'Far-fetched', 'Gloriously absurd, no sane person would claim it'] },
  real: { type: 'score', instructions: 'How convincingly is it told, as something that really happened or that the driver simply knows?', criteria: ['Nothing is told', 'Vague or half-hearted', 'Told with certainty', 'Told with certainty and concrete details such as who, where or when'] },
  taxi: { type: 'score', instructions: 'How much does it sound like an Athens cab driver full of conspiracy theories and stories from the cab?', criteria: ['Not at all', 'A little', 'Clearly', 'Completely: passengers who told them things, agents, hidden powers, seen with their own eyes'] },
};
/** Asked only if there is a word in it that could mean so (src/game/out.js). */
export const outAsk = {
  out: { type: 'noul', instructions: 'In `driver_said` the taxi driver sincerely tells this passenger to get out of the cab, now or as soon as it stops. The same words inside a story, about somebody else, as a joke within a tall tale, or in a question about where the passenger wants to get out, do not count' },
};
export const WHICH = /(από|προς τα) πού|πώς (πάω|πάμε|να πάω)|πού (να )?(στρίβω|στρίψω)|(δεξιά|αριστερά) ή /i;

export const lines = (talk: Said[]) => talk.map((l) => `${l.who === 'd' ? 'Driver' : 'Passenger'}: ${l.text}`).join('\n');
const RHYTHM = {
  ask: 'Now a question suits: one, short, about a detail in what the driver has just said.',
  give: 'Now react to what the driver said, or add something small and ordinary of your own. No question this time.',
  rest: 'The subject has had a good run. Let it come to rest: one plain closing remark about what you heard, no question and nothing new.',
  alone: 'The driver has not answered and is probably busy with the road. That is fine. Say one more sentence about the subject yourself, why it is on your mind or what you heard about it, as one talks to oneself. No question, no reproach, no mention of the silence.',
};
/**
 * What Claude reads, in pieces. What was there for the last answer comes first and unchanged, so that it is read from the cache for a twentieth of the price:
 * who the passenger is, then the conversation line by line. What is different every time comes after it.
 */
export function scene(q: Question): { kept: string[]; now: string } {
  return {
    kept: [
      `<passenger>${q.person.name}, ${q.person.about}. ${q.english ? 'Speaks English.' : `Speaks Greek${q.person.woman ? ', a woman' : ', a man'}.`}</passenger>${q.rumour ? `\n<rumour>You have heard people talk about an Athens cab driver and "${q.rumour}". You slowly suspect it is this very driver. Bring it up once if it fits, and only once.</rumour>` : ''}
<conversation>`,
      ...q.talk.map((l) => '\n' + lines([l])),
    ],
    now: `\n</conversation>
<ride>${q.ride}</ride>${q.news ? `\n<news>${q.news}</news>` : ''}${q.map ? `\n<map>\n${q.map}\n</map>` : ''}
<rhythm>${RHYTHM[q.rhythm] || RHYTHM.give}</rhythm>

What do you say next?`,
  };
}
/** Words of somebody who is asking the way. Only for when Jev cannot say so. */
export const LOST = /πού |πάμε|δρόμο|στρ[ίι][βψ]|δεξιά|αριστερά|ευθεία|φανάρι|στενό|μακριά|φτάν|οδηγίες|από (εδώ|δω)|which way|where|left|right|how far/i;
