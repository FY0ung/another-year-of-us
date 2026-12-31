/* ─────────────────────────────────────────────────────────────────────────────
   OUR TIMELINE: every memory in the scrapbook, in order.

   Photos arrive by themselves: name them  DD_MM_YY(number).jpg  in the photo folder
   and run  node scripts/sync-memories.mjs . They are matched to a memory by date.
   Number (1) is the featured one. To write on their borders, add for example
     photoCaptions: ['first photo', '', 'third photo'],

   A photo can also be listed here by hand, and then comes before the imported ones:
     photos: [{ src: 'assets/photos/ngong-ping-1.jpg', caption: 'optional words', alt: 'what the photo shows' }]

   An empty or wrong `src` simply shows a labelled placeholder.

   Fields
     id        stable and unique; reading progress is saved under it, so don't rename it later
     date      YYYY-MM-DD (Gregorian). `until` marks a period; `dateLabel` overrides the printed date
     title, location, caption    the words on the page
     layout    reunion | adventure | everyday | newyear | goodbye | distance
               journey | stroll | anniversary | horizon            (spreads)
               adventure | everyday | arrival | homeward           (single pages)
     size      'spread' (two pages) or 'page' (one page; neighbours share a spread)
     tickets   [{ kind, from?, to, who? }]   leave out `from` if it isn't certain
     labels    tiny handwritten tags beside the drawings (optional)
     art       a drawing from js/scrapbook-art.js (optional); `artText` fills the words inside it
     diorama   a 3D pop-up from js/dioramas.js: cable-car | castle | mountains | flight-path | skytree | fuji | kamakura |
               shibuya | carousel | night-street | home-thailand | home-townsville (optional)
     tone      'night' prints a single page on midnight blue (optional)
     sticker   mountain | star | plane | wave | shell | sun | heart | suitcase | flower (optional)

   A blank page is slipped in automatically if a 'page' memory has no neighbour.
   ───────────────────────────────────────────────────────────────────────────── */

const empty = (n) => Array.from({ length: n }, () => ({ src: '', caption: '', alt: '' }));

export const MEMORIES = [
  {
    id: '2025-12-25-back-in-thailand',
    date: '2025-12-25',
    title: "You're Back.",
    location: 'Thailand',
    caption: 'December felt a little warmer the moment you came back.',
    layout: 'reunion', size: 'spread',
    photos: empty(3),
    tickets: [{ kind: 'Arrival', to: 'Thailand' }],
    labels: ['welcome home'],
    art: 'suitcases',
    sticker: 'heart',
  },
  {
    id: '2025-12-29-ngong-ping',
    date: '2025-12-29',
    title: 'Our Hong Kong Adventure.',
    location: 'Ngong Ping, Hong Kong',
    caption: 'Our first day in Hong Kong, up above the city together.',
    layout: 'adventure', size: 'spread',
    photos: empty(3),
    tickets: [{ kind: 'Cable car', to: 'Ngong Ping' }],
    diorama: 'cable-car',
    sticker: 'mountain',
  },
  {
    // To confirm: the name of the waterfront. Add it to `location` when you know it.
    id: '2025-12-30-waterfront',
    date: '2025-12-30',
    title: 'A Walk by the Water.',
    location: 'Hong Kong',
    caption: 'Just walking together, with the city lights around us.',
    layout: 'everyday', size: 'spread',
    photos: empty(3),
    art: 'waterfront',
    sticker: 'wave',
  },
  {
    id: '2025-12-31-disneyland-countdown',
    date: '2025-12-31',
    title: 'Midnight at Disneyland.',
    location: 'Hong Kong Disneyland',
    caption: 'Ending one year and beginning another, right beside you.',
    layout: 'newyear', size: 'spread',
    photos: empty(3),
    labels: ['our New Year countdown'],
    diorama: 'castle',
    sticker: 'star',
  },
  {
    id: '2026-01-01-back-to-thailand',
    date: '2026-01-01',
    title: 'Back Home, Together.',
    location: 'Hong Kong to Thailand',
    caption: 'Another flight, another little chapter of us.',
    layout: 'adventure', size: 'page',
    photos: empty(2),
    tickets: [{ kind: 'Boarding pass', from: 'Hong Kong', to: 'Thailand' }],
    art: 'window-seat', artText: ['HONG KONG', 'THAILAND'],
  },
  {
    // To confirm: the name of the frog porridge restaurant.
    id: '2026-01-02-singapore',
    date: '2026-01-02',
    title: 'One More Adventure.',
    location: 'Singapore',
    caption: 'HEYTEA, frog porridge, and another city to remember.',
    layout: 'everyday', size: 'page',
    photos: empty(2),
    labels: ['HEYTEA', 'frog porridge'],
    art: 'singapore',
  },
  {
    id: '2026-01-03-until-we-meet-again',
    date: '2026-01-03',
    title: 'Different Flights, Same Love.',
    location: 'Townsville and Thailand',
    caption: 'Back to our own worlds, but never really apart.',
    layout: 'goodbye', size: 'spread',
    photos: empty(1),
    tickets: [{ kind: 'Flight', to: 'Townsville', who: 'yours' }, { kind: 'Flight', to: 'Thailand', who: 'mine' }],
    art: 'two-planes', artText: ['THAILAND', 'TOWNSVILLE'],
  },
  {
    id: '2026-days-between',
    date: '2026-01-04', until: '2026-11-08', dateLabel: 'January – November 2026',
    title: 'The Days Between.',
    location: 'Thailand and Australia',
    caption: 'Different cities, different routines, but always finding our way back to each other.',
    layout: 'distance', size: 'spread',
    photos: empty(2),                                  // one hangs on each side of the thread
    sides: [{ place: 'Thailand', clock: [8, 0] }, { place: 'Australia', clock: [11, 0] }],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'],
  },
  {
    id: '2026-11-09-here-again',
    date: '2026-11-09',
    title: "You're Here Again.",
    location: 'Thailand',
    caption: 'After all those months, we were finally in the same country again.',
    layout: 'reunion', size: 'spread',
    photos: empty(3),
    tickets: [{ kind: 'Arrival', to: 'Thailand' }],
    art: 'suitcase-flowers',
    sticker: 'flower',
  },
  {
    // My partner's own trip; the page shouldn't suggest we went together.
    id: '2026-11-12-phetchabun',
    date: '2026-11-12',
    title: 'A Little Stop in Phetchabun.',
    location: 'Phetchabun, Thailand',
    caption: 'A little chapter in Phetchabun.',
    layout: 'adventure', size: 'page',
    photos: empty(2),
    tickets: [{ kind: 'Travel ticket', to: 'Phetchabun', who: 'yours' }],
    diorama: 'mountains',
  },
  {
    id: '2026-11-26-sushi-date',
    date: '2026-11-26',
    title: 'Finally, a Sushi Date.',
    location: 'Sushiro, Bangkok',
    caption: 'Back together in Bangkok, with a little sushi date.',
    layout: 'everyday', size: 'page',
    photos: empty(2),
    labels: ['Sushiro', 'our sushi date'],
    art: 'sushi', artText: ['Sushiro'],
  },
  {
    // To confirm: which city in Vietnam.
    id: '2026-12-02-vietnam',
    date: '2026-12-02',
    title: 'Off to Vietnam.',
    location: 'Vietnam',
    caption: "Another country, another memory we're making together.",
    layout: 'adventure', size: 'page',
    photos: empty(2),
    tickets: [{ kind: 'Flight', to: 'Vietnam' }],
    art: 'packed-bags',
  },
  {
    // The flight from Vietnam and the first day in Tokyo share one date, so they share one page.
    id: '2026-12-03-vietnam-to-japan',
    date: '2026-12-03',
    title: 'Hello Again, Tokyo.',
    location: 'Vietnam to Tokyo, Japan',
    caption: 'From Vietnam to Japan, with a little more exploring and another sushi date together.',
    layout: 'arrival', size: 'page',
    photos: empty(2),
    tickets: [{ kind: 'Flight', from: 'Vietnam', to: 'Japan' }],
    labels: ['Tokyo Skytree', 'Sushiro'],
    diorama: 'skytree',
  },
  {
    id: '2026-12-04-fuji-kamakura',
    date: '2026-12-04',
    title: 'Mountains, Sea & Yakiniku.',
    location: 'Mount Fuji and Kamakura, Japan',
    caption: 'From Fuji-san to Kamakura, ending the day with something delicious.',
    layout: 'journey', size: 'spread',
    photos: empty(3),
    stops: [{ name: 'Mount Fuji', diorama: 'fuji' }, { name: 'Kamakura', diorama: 'kamakura' }, { name: 'yakiniku' }],
  },
  {
    id: '2026-12-05-shibuya',
    date: '2026-12-05',
    title: 'A Day in Shibuya.',
    location: 'Shibuya, Tokyo',
    caption: 'Another day in Tokyo, wandering around Shibuya together.',
    layout: 'stroll', size: 'spread',
    photos: empty(3),
    diorama: 'shibuya',
  },
  {
    // Clicking the date (or the 6 on the calendar) sets off the little hidden moment.
    id: '2026-12-06-anniversary',
    date: '2026-12-06',
    title: 'One Year, Three Months of Us.',
    location: 'Tokyo DisneySea, Japan',
    caption: 'One year, three months, and so many memories later. I still love every adventure with you.',
    layout: 'anniversary', size: 'spread',
    milestone: '1 Year · 3 Months',
    secret: 'My favorite place is wherever you are.',
    photos: empty(2),                                  // the first one is the large anniversary photo
    diorama: 'carousel',
  },
  {
    id: '2026-12-07-roppongi',
    date: '2026-12-07',
    title: 'One More Night in Tokyo.',
    location: 'Roppongi, Tokyo',
    caption: 'Another little memory from our time in Tokyo.',
    layout: 'adventure', size: 'page', tone: 'night',
    photos: empty(2),
    diorama: 'night-street',
  },
  {
    id: '2026-12-08-homeward',
    date: '2026-12-08',
    title: 'Homeward Bound.',
    location: 'Japan to Thailand',
    caption: 'Leaving Japan with another collection of memories to keep.',
    layout: 'homeward', size: 'page',
    photos: empty(1),
    tickets: [{ kind: 'Boarding pass', from: 'Japan', to: 'Thailand', who: 'yours' }, { kind: 'Boarding pass', from: 'Japan', to: 'Thailand', who: 'mine' }],
    art: 'homeward', artText: ['JAPAN', 'THAILAND'],
  },
  {
    // The last memory of 2026. The two clocks are live and follow these time zones.
    id: '2026-12-11-until-we-meet-again',
    date: '2026-12-11',
    title: 'Until We Meet Again.',
    location: 'Thailand and Townsville, Australia',
    caption: "Back to our own routines, our own time zones, and the distance between us. Until the next time we're together.",
    layout: 'horizon', size: 'spread',
    photos: [],                                        // optional here; up to one per side is shown if you add some
    sides: [
      { place: 'Thailand', clock: 'Bangkok', timeZone: 'Asia/Bangkok', diorama: 'home-thailand' },
      { place: 'Townsville, Australia', clock: 'Townsville', timeZone: 'Australia/Brisbane', diorama: 'home-townsville' },
    ],
    footer: ['Different places. Same sky.', 'Until we meet again.'],
  },

  // The next memories go here.
];
