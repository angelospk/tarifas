// The lines of the buses and trolleys in the southern suburbs. In the centre a bus shows any line there is; here it shows one that really calls at the
// stops around the place where it comes from. Which one goes with its look, so that everybody in town reads the same on it.
export const FROM = 500; // looks from here on are lines of the south, those below it are for the centre
const NEAR = 250; // metres: lines that call as near as this may all come by

/** Number and where it goes, as on the front. Those with a * are trolleys. */
export const LINES = [
  '040 ΠΕΙΡΑΙΑΣ - ΣΥΝΤΑΓΜΑ', '049 ΠΕΙΡΑΙΑΣ - ΟΜΟΝΟΙΑ', 'Α1 ΠΕΙΡΑΙΑΣ - ΒΟΥΛΑ', 'Β1 ΠΕΙΡΑΙΑΣ - ΑΝΩ ΓΛΥΦΑΔΑ', 'Α2 ΑΚΑΔΗΜΙΑ - ΒΟΥΛΑ', 'Β2 ΣΤ. ΦΙΞ - ΑΓ. ΚΟΣΜΑΣ', 'Α3 ΑΚΑΔΗΜΙΑ - ΓΛΥΦΑΔΑ',
  '101 ΕΛΛΗΝΙΚΟ - ΑΛΙΜΟΣ', '109 ΣΤ. ΑΓ. ΔΗΜΗΤΡΙΟΣ - ΚΑΛΑΜΑΚΙ', '122 ΣΤ. ΑΡΓΥΡΟΥΠΟΛΗ - ΣΑΡΩΝΙΔΑ', '124 ΓΛΥΦΑΔΑ - ΣΤ. ΑΡΓΥΡΟΥΠΟΛΗ', '126 Π. ΦΑΛΗΡΟ - ΣΤ. ΦΙΞ', '130 ΠΕΙΡΑΙΑΣ - Ν. ΣΜΥΡΝΗ', '140 ΠΟΛΥΓΩΝΟ - ΓΛΥΦΑΔΑ',
  '154 ΠΑΝ/ΜΑ ΒΟΥΛΑΣ - ΑΝΩ ΓΛΥΦΑΔΑ', '164 ΤΕΡΨΙΘΕΑ - ΣΤ. ΑΓ. ΔΗΜΗΤΡΙΟΣ', '201 ΣΤ. ΑΓ. ΔΗΜΗΤΡΙΟΣ - ΑΡΓΥΡΟΥΠΟΛΗ', '217 ΠΕΙΡΑΙΑΣ - ΣΤ. ΔΑΦΝΗ', '218 ΠΕΙΡΑΙΑΣ - ΣΤ. ΔΑΦΝΗ', '219 ΣΤ. ΔΑΦΝΗ - ΣΤ. ΚΑΛΛΙΘΕΑ', '229 ΠΕΙΡΑΙΑΣ - ΣΤ. ΔΑΦΝΗ',
  '550 ΚΗΦΙΣΙΑ - Π. ΦΑΛΗΡΟ', '790 ΓΛΥΦΑΔΑ - ΠΕΡΙΣΤΕΡΙ', '843 ΠΕΙΡΑΙΑΣ - ΠΕΡΑΜΑ', '904 ΠΛ. ΚΑΡΑΪΣΚΑΚΗ - ΦΡΕΑΤΤΥΔΑ', '909 ΚΡΑΤ. ΝΙΚΑΙΑΣ - ΑΓ. ΒΑΣΙΛΕΙΟΣ', 'Χ96 ΠΕΙΡΑΙΑΣ - ΑΕΡΟΔΡΟΜΙΟ',
  '1* ΠΛ. ΑΤΤΙΚΗΣ - ΜΟΣΧΑΤΟ', '10* ΧΑΛΑΝΔΡΙ - ΤΖΙΤΖΙΦΙΕΣ', '16* ΑΓ. ΙΩ. ΡΕΝΤΗΣ - ΠΕΙΡΑΙΑΣ', '17* ΠΕΙΡΑΙΑΣ - ΑΓ. ΓΕΩΡΓΙΟΣ', '20* Ν. ΦΑΛΗΡΟ - ΔΡΑΠΕΤΣΩΝΑ',
];
const NUMBERS = new Map(LINES.map((l, i) => [l.split(' ')[0], i])), wired = (i) => LINES[i].split(' ')[0].endsWith('*');

/** Where which of them call. list: stops.json of the south. */
export function calls(list) {
  return list.flatMap(([, , , x, z, , , said]) => {
    const lines = said.split(' ').map((n) => NUMBERS.get(n)).filter((i) => i !== undefined);
    return lines.length ? [{ x: x / 10, z: z / 10, lines }] : [];
  });
}
/** The look of a bus or a trolley that comes from here. stops: what `calls` found. */
export function lookOf(stops, x, z, trolley) {
  const all = [];
  for (const s of stops) {
    const lines = s.lines.filter((i) => wired(i) === trolley);
    if (lines.length) all.push({ far: Math.hypot(s.x - x, s.z - z), lines });
  }
  const reach = Math.max(NEAR, Math.min(...all.map((s) => s.far)));
  const here = [...new Set(all.filter((s) => s.far <= reach).flatMap((s) => s.lines))];
  return FROM + here[Math.floor(Math.random() * here.length)];
}
