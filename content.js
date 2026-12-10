/* ============================================================================
   SHAKSDEN — everything you can edit lives here. Change text, dates, prices and
   links, save the file, refresh the page. Leave a link empty ("") and the site
   shows "Coming soon".
   ========================================================================== */
window.SHAKSDEN = {
  // Paste your mailing-list form URL here (Mailchimp, Formspree, etc). Until you do, the form opens the visitor's email app, addressed to the email below.
  signupUrl: "",
  tagline: "The Real Rave Experience",
  coords: ["51.5074°N / 0.1278°W", "London / UK", "Est. MMXXVI"],
  status: "Coming soon 2026",
  headline: ["Hard", "Industrial", "Underground", "Techno"],
  facts: ["Unmarked locations\nDoors 22:00 → 06:00+", "The core operators\nNo guests advertised", "Filmed in the dark\nRespect the soundsystem"],
  email: "events@shaksden.com",
  social: [{ name: "Instagram", link: "https://www.instagram.com/shaksden_uk/" }, { name: "SoundCloud", link: "" }, { name: "Resident Advisor", link: "" }],
  // Operations. Each slide can set: kicker (small red label), day + month (the big number, optional), meta (line above the tags),
  // about (paragraph on its detail page), rows (the facts on its detail page), and its moving background:
  // forge ("heat", "pressure", "metal" or "sparks"), or video (the name of a clip in assets, e.g. "forge1"). sound: true plays the clip's own sound while its slide is in front. focus: where the action is in the clip (0 = left edge, 1 = right), so phones crop to it.
  events: [
    { kicker: "Forge Festival", day: "01", month: "First edition", name: "Forge Festival", lineup: "RAAV × SHAKSDEN present", meta: "Greatness is not found. It is forged.", tags: ["Raw", "Transformative", "Unforgettable"], tickets: "", video: "forge1", sound: true, focus: 0.18,
      about: "A hard and industrial techno festival from RAAV and SHAKSDEN. Forging turns raw metal into something stronger through heat, pressure and precision. FORGE does the same with sound, stage and crowd: raw potential, shaped into something extraordinary.",
      rows: { Festival: "Forge Festival", "Presented by": "RAAV × SHAKSDEN", Sound: "Hard / Industrial techno", Edition: "Inaugural" } },
    { kicker: "Forge / Location", name: "Location Coming Soon", lineup: "Venue coming soon", tags: ["Coming soon"], tickets: "", forge: "heat",
      about: "Where the first FORGE lands will be revealed soon. Sign up and you'll hear first.",
      rows: { Location: "Coming soon", Venue: "Coming soon" } },
    { kicker: "Forge / Lineup", name: "Lineup Coming Soon", lineup: "Headliners · Tickets · Stage reveal", tags: ["Coming soon"], tickets: "", forge: "sparks",
      about: "Headliners, tickets and the stage reveal drop soon. Sign up and you'll hear first.",
      rows: { Lineup: "Coming soon", Tickets: "Coming soon", "Stage reveal": "Coming soon" } },
  ],
  // Residents are switched off for now. To bring the section back, list them here, e.g.
  // { name: "VEXA", genre: "Hard Groove", link: "" },
  residents: [],
  // Recorded sets. by: who made it. link: its SoundCloud address; leave "" and the set shows Coming soon with a Notify me button.
  sets: [
    { title: "Concrete Ritual // Closing", by: "Producer TBA", link: "" },
    { title: "Strobe Theory Mix 01", by: "Producer TBA", link: "" },
    { title: "Acid Den Sessions 03", by: "Producer TBA", link: "" },
  ],
  footage: [
    { title: "Concrete Ritual — Recap", video: "foot1" },
    { title: "Behind The Den", video: "foot2" },
    { title: "Strobe Theory Aftermovie", video: "foot3" },
  ],
  apparel: [
    { name: "Den Tee", price: "£28", tag: "New", image: "tee", link: "" },
    { name: "Ritual Hoodie", price: "£55", tag: "", image: "hoodie", link: "" },
    { name: "Trident Cap", price: "£22", tag: "", image: "cap", link: "" },
    { name: "Sticker Set", price: "£6", tag: "Cheap", image: "stickers", link: "" },
  ],
};
