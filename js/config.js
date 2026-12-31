/* ─────────────────────────────────────────────────────────────────────────────
   ACROSS THE STARS — everything you'd want to personalise lives in this file.

   Photos:  drop image files in  assets/photos/  and set  src: 'assets/photos/your-file.jpg'
            Leave src empty ('') to keep the painted sample placeholder.
            A wrong path never breaks anything; the placeholder simply comes back.
   Text:    every line the visitor reads is below. Change it freely.
   ───────────────────────────────────────────────────────────────────────────── */

export const CONFIG = {

  /* Two places, one sky ---------------------------------------------------- */
  places: {
    home: { country: 'Thailand',  city: 'Bangkok', timeZone: 'Asia/Bangkok' },
    // Townsville, Queensland keeps Brisbane time: UTC+10 all year, no daylight saving.
    // `city` is the name shown on screen; `timeZone` is the IANA zone the clocks are calculated from.
    away: { country: 'Australia', city: 'Townsville', timeZone: 'Australia/Brisbane' },
  },

  newYear: {
    year: 2027,
    countdownFollows: 'home',          // 'home' or 'away': which midnight the countdown starts on
  },

  /* Chapter 01: the invitation -------------------------------------------- */
  intro: {
    lines: [
      "Even when we're miles apart...",
      "We're still under the same sky.",
      'Welcome to our little New Year.',
    ],
    button: 'Enter Our World',
  },

  /* Chapter 03: photos offered in the Polaroid booth ---------------------- */
  photos: [
    { id: 'p1', src: '', caption: 'the day we got lost on purpose', alt: 'Sample photo: sunset over the sea' },
    { id: 'p2', src: '', caption: 'you, laughing at nothing',       alt: 'Sample photo: mountains under a moon' },
    { id: 'p3', src: '', caption: 'our favourite kind of evening',  alt: 'Sample photo: city lights at night' },
    { id: 'p4', src: '', caption: 'one more day, please',           alt: 'Sample photo: a pastel beach' },
    { id: 'p5', src: '', caption: 'the long way home',              alt: 'Sample photo: a road through hills' },
    { id: 'p6', src: '', caption: 'same sky, different window',     alt: 'Sample photo: a lavender dusk' },
  ],

  /* Chapter 04: the scrapbook ----------------------------------------------
     The memories themselves (dates, captions, photos) live in js/memories.js. */
  scrapbook: {
    // What is written on the outside of the book
    cover: { title: 'Our Little Love Book', subtitle: 'All the places, all the little moments.', back: 'made across the stars' },
    title: "The Places We've Been",
    subtitle: 'reunions, travels, and the days between',
    belongsTo: 'the two of us',
    dedication: 'For you, in Townsville.',
    span: 'December 2025 to December 2026',
    opening: 'All the times we found our way back to each other.',
    // The last, empty spread. Not a memory: it doesn't count towards progress.
    closing: {
      title: "The Story Isn't Over.",
      text: "There are still so many places we haven't been, so many photos we haven't taken, and so many little moments waiting for us.",
      together: 'To be continued, together.',
      frame: 'Reserved for our next adventure.',
    },
  },

  /* Chapter 05: the wish --------------------------------------------------- */
  wish: {
    lines: ['Another year, another sky.', 'And somehow, I still wish for you.'],
    placeholder: 'Write a wish for the new year…',
    maxLength: 90,
    heartChance: 0.1,                  // how often the rare heart firework appears
  },

  /* Chapter 06: the letter ------------------------------------------------- */
  letter: {
    greeting: 'To my favorite person,',
    paragraphs: [
      "We may be celebrating this New Year in different places, but you're still the person I wish I could turn to when the clock strikes midnight.",
      'Thank you for every little memory, every laugh, and every moment that made the distance feel smaller.',
      "I hope this new year brings us more adventures, more photographs, and more days when we don't have to say goodbye.",
      "Until then, I'll keep looking up at the same sky as you.",
    ],
    signoff: 'Happy New Year, my love.',
    closing: "Here's to another year of us.",
    lockedNote: "This one is sealed for now. It opens once you've wandered through the scrapbook and sent a wish into the sky.",
  },

  /* Little details ---------------------------------------------------------- */
  nextAdventure: {
    plaque: 'Reserved for our next adventure.',
    message: "Some of our favorite memories haven't happened yet.",
  },

  surprises: {
    constellation: {
      name: 'The Two of Us',
      note: 'Two bright stars, a long way apart, and one line that joins them.',
    },
    toast: 'Cheers. To us, and to every time zone in between.',
    stars: [
      'You found the first star. It has been keeping an eye on you for me.',
      "This one is ours. When you can't sleep, it's awake too.",
      'Every night I pick one and say goodnight to you. Tonight it was this one.',
    ],
  },

  /* Sound --------------------------------------------------------------------
     All sound is synthesised in the browser, so nothing needs to be downloaded.
     To use your own recordings, put files in assets/audio/ and list them here,
     for example  shutter: 'assets/audio/shutter.mp3'. Missing files fall back
     to the built-in sound, and if audio is unavailable everything stays silent. */
  audio: {
    volume: 0.8,
    files: {
      // shutter: '', print: '', page: '', envelope: '', firework: '',
    },
  },
};
