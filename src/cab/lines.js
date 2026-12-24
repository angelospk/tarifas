// What passengers say about what the driver does with a free hand. The server has all of it recorded, once (lib/prompts.ts).
/** A cigarette. her: the same from a woman. when: only if it fits. */
export const SMOKE_LINES = [
  { el: 'Δεν απαγορεύεται αυτό;', en: "Isn't that forbidden?" },
  { el: 'Το αυτοκόλλητο πάντως λέει ότι απαγορεύεται.', en: 'The sticker does say no smoking, you know.' },
  { el: 'Δώστε κι εμένα ένα. Και μην το πείτε στη γυναίκα μου.', her: 'Δώστε κι εμένα ένα. Και μην το πείτε στον άντρα μου.', en: "Give me one too. And not a word to anyone at home." },
  { el: 'Τρία χρόνια, δύο μήνες και έξι μέρες χωρίς τσιγάρο. Όχι ότι μετράω.', en: "Three years, two months and six days without a cigarette. Not that I'm counting." },
  { el: 'Το έχω κόψει κι εγώ. Εφτά φορές.', en: "I've quit too. Seven times." },
  { el: 'Είμαι γιατρός. Πνευμονολόγος. Μήπως σας περισσεύει ένα;', en: "I'm a doctor. Lungs. Could you spare one?" },
  { el: 'Ο παππούς μου κάπνιζε τρία πακέτα τη μέρα και έφτασε τα ενενήντα έξι. Τον πάτησε το τρόλεϊ.', en: 'My grandfather smoked three packs a day and lived to ninety-six. A trolleybus got him.' },
  { el: 'Σβήστε το, σας παρακαλώ. Ή μάλλον όχι. Φυσήξτε λίγο προς τα πίσω.', en: 'Put it out, please. Actually, no. Just blow some of it back here.' },
  { el: 'Ανοίξτε λίγο ακόμα το παράθυρο. Ή μάλλον κλείστε το, έξω είναι χειρότερα.', en: "Open the window a bit more. Actually, close it, it's worse outside.", when: (g) => g.weather.rain < 0.1 },
  { el: 'Νόμιζα ότι αυτά τελείωσαν μαζί με τη δραχμή.', en: 'I thought this had gone away together with the drachma.' },
  { el: 'Καπνίστε με την ησυχία σας. Απλώς να ρίχνετε και καμιά ματιά στον δρόμο.', en: 'Take your time with it. Just have a look at the road now and then.', when: (g) => Math.abs(g.car.v) > 4 },
  { el: 'Εσείς καπνίζετε, εγώ θα μυρίζω, και στο σπίτι θα με ρωτάνε.', en: "You smoke, I'll smell of it, and at home they'll ask questions." },
  { el: 'Με μια χαραμάδα ανοιχτή; Θα κατέβω καπνιστός, σαν σολομός.', her: 'Με μια χαραμάδα ανοιχτή; Θα κατέβω καπνιστή, σαν ρέγκα.', en: "With the window open a crack? I'll get out of here smoked, like a salmon.", when: (g) => g.weather.rain > 0.15 },
  { el: 'Εγώ θυμάμαι που κάπνιζαν και μέσα στο νοσοκομείο. Ο χειρουργός.', en: 'I remember when they smoked in hospitals. The surgeon did.', when: (g) => g.fares.ride.p.old },
];
/** A cross, in front of a church. */
export const CROSS_LINES = [
  { el: 'Βοήθειά μας.', en: 'Amen to that.' },
  { el: 'Εγώ τον σταυρό μου τον κάνω όταν βλέπω το ταξίμετρο.', en: 'I only cross myself when I see the meter.' },
  { el: 'Τρεις φορές; Τόσο άσχημα πάμε;', en: 'Three times? Are we doing that badly?', when: (g) => g.cabin.crosser.times === 3 },
  { el: 'Αν ήταν για την οδήγηση, κάντε άλλον έναν και για μένα.', en: 'If that was about the driving, do one more for me.', when: ({ fares }) => fares.ride.hits > 0 },
  { el: 'Η γιαγιά μου σταυροκοπιόταν και στα περίπτερα. Δεν έβλεπε καλά.', en: 'My grandmother crossed herself at the kiosks too. Bad eyes.' },
  { el: 'Με το ένα χέρι σταυρός, με το άλλο τιμόνι. Τέχνη.', en: 'One hand to pray, one hand to steer. That takes skill.' },
  { el: 'Ωραία. Τώρα κρατήστε και το τιμόνι.', en: 'Lovely. Now hold the wheel as well.' },
  { el: 'Κι εγώ τον έκανα. Από μέσα μου, μη με δείτε.', en: 'I did one too. On the inside.' },
];
