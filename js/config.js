/* ─────────────────────────────────────────────────────────────────────────────
   ACROSS THE STARS — everything you'd want to personalise lives in this file.

   Every line the visitor reads is below. Change it freely.
   Memories and their photos are in  js/memories.js .
   ───────────────────────────────────────────────────────────────────────────── */

export const CONFIG = {

  /* Two places, one sky ---------------------------------------------------- */
  places: {
    // `lat` and `lon` place the sun and moon: the little world's sky is Bangkok's, for both of you.
    home: { country: 'Thailand',  city: 'Bangkok', timeZone: 'Asia/Bangkok', lat: 13.7563, lon: 100.5018 },
    // Townsville, Queensland keeps Brisbane time: UTC+10 all year, no daylight saving.
    // `city` is the name shown on screen; `timeZone` is the IANA zone the clocks are calculated from.
    away: { country: 'Australia', city: 'Townsville', timeZone: 'Australia/Brisbane' },
  },

  newYear: {
    year: 2027,
    countdownFollows: 'home',          // 'home' or 'away': which midnight the countdown starts on
  },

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
  },

  /* Inside the cottage ------------------------------------------------------ */
  house: {
    living: 'Our Living Room',
    bedroom: 'Our Bedroom',
    gaming: 'Our Gaming Room',
    kitchen: 'Our Little Kitchen',
  },

  /* The two of us in the garden: what a screen reader and the keyboard call them */
  people: { me: 'The one with the glasses', love: 'The one with the wavy hair' },

  /* Little details ---------------------------------------------------------- */
  nextAdventure: {
    plaque: 'Reserved for our next adventure.',
    message: "Some of our favorite memories haven't happened yet.",
  },

  surprises: {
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
     for example  page: 'assets/audio/page.mp3'. Missing files fall back
     to the built-in sound, and if audio is unavailable everything stays silent. */
  audio: {
    volume: 0.8,
    files: {
      // page: '', envelope: '', firework: '',
    },
  },
};
