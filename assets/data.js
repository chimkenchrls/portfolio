/* ==========================================================================
   Portfolio content — the only file to edit when updating the site.
   - Use null (never "") for anything you don't have yet; the page shows a
     "coming soon" state instead.
   - URLs must start with https://.
   - Stack icons are local simple-icons SVGs; color is the brand hex or null
     for a monochrome mark that follows the theme.
   - After editing, run: node --test tests/*.test.js
   ========================================================================== */
const PORTFOLIO_DATA = {
  profile: {
    name: "Kenneth Charles Valdez",
    siteName: "Kenneth Charles", // Public name used in browser tabs.
    title: "Aspiring DevOps Engineer",
    availability: "Seeking a DevOps internship or OJT",
    location: "Sariaya, Quezon, Philippines",
    bio: "A 4th-year BS Computer Science student at STI College Lucena, building side projects and learning how to make deployments smooth and scalable.",
    email: "valdez.kennethcharles@gmail.com",
    github: "https://github.com/chimkenchrls",
    githubUsername: "chimkenchrls",
    linkedin: "https://www.linkedin.com/in/kennethcharlesvaldez",
    discord: "de4dicated",
    // Social profile URLs for Links. Keep missing URLs null.
    discordUrl: null,
    tiktok: "https://www.tiktok.com/@chimkenchrls",
    facebook: "https://www.facebook.com/kencharlesv",
    // Put the PDF in ./assets/ and set this to "./assets/resume.pdf" to show a
    // "Resume" button next to "Email me". null hides the button.
    resume: "./assets/resume.pdf",
  },

  // Personal introduction on More about me. A blank line starts a paragraph.
  more: {
    title: "More about me",
    intro:
      "I’m a fourth-year Computer Science student at STI College Lucena. I led the frontend and infrastructure work on Thready, our thesis project for a local garment business. I used GitHub Actions to automate testing and deploy six containers to Azure with Docker Compose.",
    caseStudy: { project: "Thready", label: "Read the Thready case study" },
  },

  // Optional current update on More about me; null keeps the section hidden.
  now: null,

  projectsPage: {
    title: "Projects",
    homeTitle: "Selected projects",
    caseLabel: "Read case study",
    copyLabel: "Copy link",
    intro:
      "Side projects and practical tools, with a focus on how they’re built, shipped, and run.",
  },

  stackPage: {
    title: "Stack",
    intro:
      "Tools I use and explore across development, deployment, and infrastructure.",
  },

  resourcesPage: {
    title: "Resources",
    intro: "The tools and agent skills I build with, collected in one place.",
  },

  // The Resume page (./?view=resume): the PDF's wording as a sheet on the page, with
  // the PDF to download beside it. Keep it in step with assets/resume.pdf. Keep
  // phone numbers out of both the public page and downloadable PDF. Bullets are text, or
  // { label, text } for a bold lead-in.
  resumePage: {
    title: "Résumé",
    intro: "The same résumé as the PDF, to read here. Download it to send or print.",
    name: "Kenneth Charles A. Valdez",
    website: "https://www.kencharles.me",
    linkLabels: { linkedin: "LinkedIn", github: "GitHub", website: "Portfolio" },
    summaryTitle: "Summary",
    summary:
      "4th-year Computer Science student at STI College Lucena who builds and deploys web and mobile applications using TypeScript, React, Docker, and GitHub Actions on Microsoft Azure and Google Cloud. Seeking a 300-hour Software Engineering or DevOps internship (OJT) to gain industry experience and contribute to reliable software.",
    sections: [
      {
        title: "Education",
        items: [
          {
            heading: "Bachelor of Science in Computer Science",
            aside: "Expected Graduation: July 2027",
            sub: "STI College Lucena — Lucena City, Philippines",
            bullets: [
              { label: "Cumulative GWA", text: "1.66 (as of SY 2025-2026, 2nd Term)" },
              { label: "Relevant Coursework", text: "Network Technology, Operating Systems, Data Structures & Algorithms, Software Engineering, Information Assurance & Security, Artificial Intelligence, and Database Management Systems" },
            ],
          },
        ],
      },
      {
        title: "Technical Skills",
        items: [
          {
            bullets: [
              { label: "Cloud Platforms", text: "Microsoft Azure, Google Cloud, Cloudflare Workers, Cloudflare Tunnel, Vercel, Netlify" },
              { label: "DevOps Tools", text: "Docker, Docker Compose, Terraform, Git, GitHub Actions, CI/CD, Tailscale, Caddy" },
              { label: "Operating Systems & Scripting", text: "Linux (Fedora, Ubuntu), Bash, Python" },
              { label: "Frontend & Mobile", text: "TypeScript, Next.js, React, React Native, Tailwind CSS, Vite" },
              { label: "Backend & Databases", text: "Node.js, Java, PHP, MySQL, SQLite, Firestore" },
              { label: "Testing", text: "Playwright, Vitest, Lighthouse CI" },
            ],
          },
        ],
      },
      {
        title: "Projects",
        items: [
          {
            heading: "Kepler: An Android Budget Tracker with an AI Assistant",
            aside: "December 2026",
            sub: "Independent Developer | keplerph.vercel.app",
            bullets: [
              "Built and released a React Native app for logging cash, e-wallet accounts, and bank spending, with an AI assistant that logs expenses from text, voice, and receipt photos.",
              "Provisioned the Google Cloud backend with Terraform, including a containerized Cloud Run service, Firestore, Secret Manager for the AI key, and billing alerts.",
              "Secured the login-free API with Google Play Integrity checks and a monthly AI spending cap.",
              "Automated 550+ tests, linting, and Terraform validation on every push with GitHub Actions.",
            ],
          },
          {
            heading: "Thready: An AI-Enhanced Web-Based Production Management System",
            aside: "November 2026",
            sub: "DevOps and Frontend Lead (Thesis) | about.thready.dev",
            bullets: [
              "Led frontend development for a local garment business’s system, covering production orders, multi-employee task assignments, and quality checks.",
              "Deployed a six-container Docker Compose stack to an Azure VM, with GitHub Actions CI/CD that tests, redeploys, and health-checks every merge through a self-hosted runner.",
              "Exposed the app through a Cloudflare Tunnel, with no open web ports and admin access over Tailscale.",
            ],
          },
          {
            heading: "Pakisuyo Express: An Ordering Site for a Local Delivery Service",
            aside: "September 2026",
            sub: "Independent Developer | pakisuyoexpress.netlify.app",
            bullets: [
              "Built a mobile-first ordering site with a validated order form, map-pin location checks, and a 150+ store list.",
              "Set up GitHub Actions CI with Playwright and Lighthouse gates, a preview deploy for each pull request, and production releases limited to the latest tested commit.",
            ],
          },
        ],
      },
      {
        title: "Certifications & Awards",
        items: [
          {
            bullets: [
              "Champion, Local CodeFest Competition (Tagisan ng Talino) — STI College Lucena, 2026",
              "Hackathon Entry: OwlSet, Frontend and DevOps Lead — AppBuildersPH, 2026",
              "Linux Essentials — Cisco Networking Academy, In Progress",
              "Java Fundamentals — Oracle Academy, 2024",
              "AI Career Readiness Training — ASEAN Foundation, 2026",
            ],
          },
        ],
      },
    ],
  },
  linksPage: {
    title: "Links",
    intro: "Find me online, or get in touch.",
    groups: [
      {
        title: "Work",
        items: [
          { key: "linkedin", label: "LinkedIn" },
          { key: "github", label: "GitHub" },
          { key: "email", label: "Email" },
          { key: "resume", label: "View résumé" },
        ],
      },
      {
        title: "Social",
        items: [
          { key: "discord", label: "Discord" },
          { key: "tiktok", label: "TikTok" },
          { key: "facebook", label: "Facebook" },
        ],
      },
    ],
  },

  // The Resources page (./?view=resources), laid out like Links. An item's icon is a
  // file in ./assets/icons/stack/ (with an optional brand color); null shows the
  // item without one. href null shows the item without a link.
  resources: [
    {
      category: "Tools I use",
      items: [
        { name: "Claude Code", note: "Pro plan", href: "https://claude.com/product/claude-code", icon: "claudecode", color: "#D97757" },
        { name: "Claude Design", note: "For designing", href: null, icon: "claude", color: "#D97757" },
        { name: "VS Code", note: "My editor", href: "https://code.visualstudio.com/", icon: "visualstudiocode", color: "#007ACC" },
      ],
    },
    {
      category: "Skills I use",
      items: [
        { name: "Wayfinder", note: "Project planning through issue tickets, by Matt Pocock", href: "https://github.com/mattpocock/skills/tree/main/skills/engineering/wayfinder", icon: null, color: null },
        { name: "Superpowers", note: "Test-driven development and code review, by Jesse Vincent", href: "https://github.com/obra/superpowers", icon: null, color: null },
        { name: "Ponytail", note: "Rules for writing less code, by Dietrich Gebert", href: "https://ponytail.dev", icon: null, color: null },
        { name: "Impeccable", note: "UI design and critique, by Paul Bakaus", href: "https://impeccable.style", icon: null, color: null },
      ],
    },
    {
      category: "Plugins I use",
      items: [
        { name: "Context7", note: "Current library docs, by Upstash", href: "https://context7.com", icon: null, color: null },
        { name: "Code Simplifier", note: "Cleanup agent, by Anthropic", href: "https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-simplifier", icon: null, color: null },
      ],
    },
    {
      category: "Behind the portfolio",
      items: [
        { name: "TypeScript", note: "Browser interactions and routing", href: "https://www.typescriptlang.org/", icon: "typescript", color: "#3178C6" },
        { name: "Vite", note: "Development server and production build", href: "https://vite.dev/", icon: "vite", color: "#9135FF" },
        { name: "Geist", note: "Fonts, by Vercel", href: "https://vercel.com/font", icon: "vercel", color: null },
        { name: "Simple Icons", note: "Brand icons", href: "https://simpleicons.org", icon: "simpleicons", color: null },
        { name: "Vercel", note: "Hosting", href: "https://vercel.com", icon: "vercel", color: null },
        { name: "Cloudflare Workers", note: "Chat, pokes and contact form", href: "https://workers.cloudflare.com", icon: "cloudflareworkers", color: "#F38020" },
      ],
    },
  ],

  assistant: {
    // Public endpoint only. Keep the Gemini API key in the server's environment.
    // The Cloudflare Worker (worker/index.mjs). For the local Node server use "./api/chat".
    endpoint: "https://kenchrls-api.kenchrls.workers.dev/api/chat",
    // The pixel character speaks as Ken in the first person; "name" is his speaker tag.
    name: "CK",
    launcher: "Chat with me",
    title: "Chat with me",
    greeting:
      "Hey, I’m CK. Ask me about my projects, my stack, or what I’m looking for.",
    suggestions: [
      "What have you built?",
      "What’s your tech stack?",
      "Are you looking for an internship?",
    ],
  },

  // The shared poke counter. null keeps pokes private to each visitor's browser;
  // set it to the deployed Worker's HTTPS URL (…/api/pokes) to count every device.
  pokes: { endpoint: "https://kenchrls-api.kenchrls.workers.dev/api/pokes" },

  // The contact form under the terminal. Messages are emailed to me by the Worker
  // (through Resend). null hides the form and leaves the terminal and email links.
  contact: {
    endpoint: "https://kenchrls-api.kenchrls.workers.dev/api/contact",
  },

  // chimken: the site owner's high score shown as the score to beat.
  game: { owner: "ck", highScore: 3236 },

  experience: [
    {
      title: "Thesis Project",
      org: "STI College Lucena",
      dates: "2026 — Present",
      current: true,
      bullets: [
        "Thready: An AI Enhanced Web-Based Production Management System with Computer Vision for Garments Monitoring for Shiela and Joel Garments",
      ],
    },
  ],

  education: [
    {
      school: "STI College Lucena",
      degree: "Bachelor of Science in Computer Science",
      // Shown big on Home's About with the year: "BSCS · 4th year". null hides it.
      short: "BSCS",
      year: 4,
      dates: "2023 — Current",
      current: true,
      bullets: [
        "Champion in Local CodeFest Competition Tagisan ng Talino 2026.",
      ],
      // Relevant coursework, shown as a short list under the degree.
      // An array of course names, or null to leave the list out.
      coursework: [
        "Platform Technology (Operating Systems)",
        "Network Technology",
        "Information Assurance & Security",
        "Database Management Systems",
        "Software Engineering",
        "Software Quality Assurance",
        "Web Development",
        "Data Structures & Algorithms",
      ],
    },
  ],

  stack: [
    // Brand colors: https://github.com/simple-icons/simple-icons/blob/master/data/simple-icons.json
    {
      category: "DevOps & Cloud",
      items: [
        { name: "GitHub Actions", icon: "githubactions", color: "#2088FF" },
        { name: "Docker + Compose", icon: "docker", color: "#2496ED" },
        { name: "Terraform", icon: "terraform", color: "#844FBA" },
        { name: "Google Cloud Run", icon: "googlecloud", color: "#4285F4" },
        { name: "Azure", icon: "microsoftazure", color: "#0078D4" },
        { name: "Cloudflare", icon: "cloudflare", color: "#F38020" },
        { name: "Caddy", icon: "caddy", color: "#1F88C0" },
      ],
    },
    {
      category: "Security & Identity",
      items: [
        { name: "Tailscale", icon: "tailscale", color: null },
        { name: "WireGuard", icon: "wireguard", color: "#88171A" },
      ],
    },
    {
      category: "Backend",
      items: [
        { name: "Node.js", icon: "nodedotjs", color: "#5FA04E" },
        { name: "Java", icon: "openjdk", color: null },
        { name: "Python", icon: "python", color: "#3776AB" },
        { name: "PHP", icon: "php", color: "#777BB4" },
        { name: "Express", icon: "express", color: null },
        { name: "MySQL", icon: "mysql", color: "#4479A1" },
      ],
    },
    {
      category: "Frontend",
      items: [
        { name: "HTML", icon: "html5", color: "#E34F26" },
        { name: "TypeScript", icon: "typescript", color: "#3178C6" },
        { name: "Tailwind CSS", icon: "tailwindcss", color: "#06B6D4" },
        { name: "Next.js", icon: "nextdotjs", color: null },
        { name: "React", icon: "react", color: "#61DAFB" },
        { name: "Bootstrap", icon: "bootstrap", color: "#7952B3" },
        { name: "Vite", icon: "vite", color: "#9135FF" },
      ],
    },
    {
      category: "AI & Machine Learning",
      items: [
        { name: "Ultralytics (YOLOv8)", icon: "ultralytics", color: "#111F68" },
        { name: "Hugging Face", icon: "huggingface", color: "#FFD21E" },
      ],
    },
    {
      category: "Developer Tools",
      items: [
        { name: "Git", icon: "git", color: "#F03C2E" },
        { name: "GitHub", icon: "github", color: null },
        { name: "VS Code", icon: "visualstudiocode", color: "#007ACC" },
        { name: "Vitest", icon: "vitest", color: "#00FF74" },
        { name: "Claude Code", icon: "claudecode", color: "#D97757" },
        { name: "Codex", icon: "openai", color: null },
      ],
    },
  ],

  // The three projects shown on Home, by name in lower case with dashes. null shows none.
  featured: ["kepler", "thready", "ambiancy"],
  // The homepage shows the featured projects first, then these additional covers.
  showcase: {
    additionalProjects: ["pakisuyo-express", "owlset"],
    outsidePhotos: [3, 5, 0],
    skills: [
      ["Infrastructure", "Terraform & Google Cloud Run"],
      ["CI/CD", "GitHub Actions"],
      ["Containers", "Docker & Compose"],
      ["Networking", "Cloudflare Tunnel & Tailscale"],
    ],
  },

  // On Projects, pair the summary with one detail from "How it ships".
  // Pick up to three cardTags from tags. Stack and case studies use the full list.
  // Preview dimensions are for the cover, desktop screenshot or bot avatar, in that order.
  projects: [
    {
      title: "Kepler",
      previewSize: [1440, 900],
      summary:
        "An Android budget app that answers one question: how much can I spend today?",
      deployment:
        "Terraform deploys the AI assistant’s backend to Google Cloud Run, where it scales to zero when idle.",
      cardTags: ["React Native", "Terraform", "Google Cloud Run"],
      kind: "Android App",
      demo: {
        src: "./assets/projects/kepler-demo.mp4",
        poster: "./assets/projects/kepler-demo.webp",
        captions: "./assets/projects/kepler-demo.vtt",
        title: "Kepler in 75 seconds",
        playLabel: "Play video",
        summary:
          "A short promo with music and no voice: Safe to spend, Orbi logging from text, voice and a receipt, Where it went, a savings goal and the streak. The phones in it are drawn from the landing page's screen pictures; the screens below are the app itself.",
      },
      role: "Independent developer",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      caseStudy: {
        problem:
          "People in the Philippines spend with cash, GCash, Maya and bank accounts at once, and cash is easy to lose track of. Most budget apps lead with a monthly report. Kepler leads with one number for today, and it is also a portfolio project for the cloud work behind it.",
        built:
          "A React Native, Expo and TypeScript app for Android. Everything stays on the phone in SQLite, with no login. Safe to spend is the money in your spending accounts divided by the days until the next allowance or salary. Around it: a monthly budget with category limits, savings goals, a spending-by-category chart, CSV export, backup and an app lock.\n\nOrbi, the app's assistant, logs entries from Taglish text, voice, receipts and payment screenshots. It runs on Gemini, which the app never calls itself: it calls a TypeScript server, and only the server holds the API key.",
        ships:
          "Orbi's server is a Node 24 container on Google Cloud Run in Singapore that scales to zero and to at most two instances. All of its cloud setup is in Terraform: the container registry, a service account that can only read one secret and use the database, Secret Manager for the Gemini key (added by a script, never through Terraform or git), Firestore for usage counts that delete themselves when they expire, and a billing budget that emails at 50, 90 and 100 percent.\n\nThe app has no login, so the server is public, and it checks a Google Play Integrity token on every request: it only answers the real Kepler app, signed with a known certificate, on a genuine phone. If Google cannot be reached it refuses rather than lets the request through. Spending stops at 5 USD a month, and each install gets 30 messages a month.\n\nEvery push runs CI: type check, lint, tests and Expo's dependency check for the app, type check and tests for the server, and Terraform format and validate. A deploy script refuses uncommitted changes, builds the image with Cloud Build tagged with the commit, and rolls it out with terraform apply. The APK is built with EAS from a separate public profile and published in GitHub Releases.",
        learned:
          "gcloud uploads the whole server folder to Cloud Build, and that folder held a local .env with the Gemini key. A .gcloudignore now keeps it out of every build. The development build is never published either, because it can run any code under the app's signing key.\n\nI also tested the cheaper model before choosing it: on 23 Taglish messages, twice, it matched the larger one at about an eighth of the cost and six times the speed.\n\nStill open: deploys run by hand from my machine rather than from CI, and there is one environment, with no separate development and production.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Push or pull request", note: "any branch" },
            { name: "CI", note: "app · server · Terraform checks" },
            { name: "Cloud Build", note: "image tagged with the commit" },
            { name: "Terraform apply", note: "Cloud Run, Singapore" },
            { name: "EAS Build", note: "APK in GitHub Releases" },
          ],
        },
        // Captured from the app's own code, run in a browser at phone size against a made-up demo dataset.
        screens: [
          { kind: "mobile", src: "./assets/projects/kepler-phone-home.webp", caption: "Home: Safe to spend for today" },
          { kind: "mobile", src: "./assets/projects/kepler-phone-add.webp", caption: "Adding an expense" },
          { kind: "mobile", src: "./assets/projects/kepler-phone-entries.webp", caption: "The month's entries, by day" },
          { kind: "mobile", src: "./assets/projects/kepler-phone-budget.webp", caption: "The monthly budget and category limits" },
          { kind: "mobile", src: "./assets/projects/kepler-phone-spending.webp", caption: "Where it went, by category" },
          { kind: "mobile", src: "./assets/projects/kepler-phone-accounts.webp", caption: "Accounts and a savings goal" },
        ],
        screensNote: "Screens from the real app, filled with demo data: the name and the numbers are made up.",
      },
      meta: "v1.0.1",
      status: "in-progress",
      description:
        "A budget tracker for people in the Philippines who spend with cash, GCash, Maya and bank accounts. It leads with Safe to spend, how much you can spend today, and Orbi logs entries from Taglish text, voice and receipts through a Gemini server on Google Cloud Run, set up with Terraform.",
      tags: [
        "React Native",
        "Expo",
        "TypeScript",
        "SQLite",
        "Google Gemini API",
        "Google Cloud Run",
        "Terraform",
        "Firestore",
        "GitHub Actions",
        "Vercel",
      ],
      links: {
        source: "https://github.com/chimkenchrls/kepler",
        live: "https://keplerph.vercel.app",
      },
      media: {
        desktop: "./assets/projects/kepler-desktop.webp",
        mobile: "./assets/projects/kepler-mobile.webp",
        cover: "./assets/projects/kepler-cover.webp",
      },
    },
    {
      title: "Ambiancy",
      previewSize: [1448, 905],
      summary:
        "An ambient sound mixer for building and sharing your own atmosphere.",
      deployment:
        "Docker Compose runs separate containers for the app and audio. The live site bundles both on Vercel.",
      cardTags: ["React", "Docker Compose", "nginx"],
      kind: "Sound Mixer",
      demo: {
        src: "./assets/projects/ambiancy-demo.mp4",
        poster: "./assets/projects/ambiancy-demo.webp",
        captions: "./assets/projects/ambiancy-demo.vtt",
        title: "Ambiancy in action",
        playLabel: "Play demo",
        summary:
          "A silent walkthrough: start Rainy café, adjust the rain volume, set a 15-minute sleep timer, copy the mix link, and pause playback.",
      },
      role: "Independent developer",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      caseStudy: {
        problem:
          "Most of my projects were about the app. This one is about the delivery. The app is small on purpose, an ambient sound mixer, so that the work goes into how it is built, shipped and run.",
        built:
          "A React and TypeScript player that layers sounds such as rain, a fireplace and a coffee shop, with a volume for each layer, a sleep and focus timer, and a mix you can share as a link. The mix is encoded in the link itself, so sharing needs no account and no server.",
        ships:
          "The app is built into a two-stage Docker image: a Node stage builds the static files, then a small nginx image serves only those files, leaving Node and the source code behind. Docker Compose runs that container next to a second nginx container that serves the audio, so the app and its media stay separate. The live site is on Vercel, with the media bundled alongside it.",
        learned:
          "The first pass failed quietly in three places: the timer reset when you changed pages, a sound that failed to load showed nothing, and a missing file could be cached as if it were real. All three are fixed.\n\nStill open: the repository has no CI pipeline yet, and the media is bundled with the site instead of being served from object storage, which is what the design calls for.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Source", note: "React · TypeScript · Vite" },
            { name: "Docker build", note: "Node 22 stage" },
            { name: "nginx image", note: "static files only" },
            { name: "Compose stack", note: "web + media server" },
          ],
        },
      },
      meta: "in progress",
      status: "in-progress",
      description:
        "A free ambient sound mixer. Layer sounds such as rain, a fireplace and a coffee shop, set each one's volume, and share the mix by link. Built as a DevOps portfolio project: the app is small, and the way it is built, shipped and run is the point.",
      tags: [
        "React",
        "TypeScript",
        "Vite",
        "Vitest",
        "Docker Compose",
        "nginx",
      ],
      links: {
        source: "https://github.com/chimkenchrls/ambiancy",
        live: "https://ambiancy.vercel.app",
      },
      // Screenshots live in ./assets/projects/ (desktop and/or mobile).
      media: {
        desktop: "./assets/projects/ambiancy-desktop.webp",
        mobile: "./assets/projects/ambiancy-mobile.webp",
        cover: "./assets/projects/ambiancy-cover.webp",
      },
    },
    {
      title: "Pakisuyo Express",
      previewSize: [1200, 750],
      summary:
        "A local delivery website with an order form, map pins, and a store directory.",
      deployment:
        "Each pull request gets a Netlify preview. Only the commit that passed CI goes live.",
      cardTags: ["GitHub Actions", "Playwright", "Lighthouse CI"],
      kind: "Delivery Website",
      demo: null,
      role: "Independent developer",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      caseStudy: {
        problem:
          "Pakisuyo Express is a food and drink delivery service in Sariaya, Quezon that takes every order by hand through Facebook Messenger. I built this site as a portfolio piece, with the owner's permission, to replace that manual form with a structured order flow.",
        built:
          "A mobile-first site with one validated order form: Philippine mobile numbers, address, landmark, store, order list and payment method. The order is formatted in the layout the business already uses and handed to Messenger. A map with a draggable pin checks the location against the Sariaya boundary, a directory lists more than 150 stores sourced from OpenStreetMap, and a tap-through preview shows a possible delivery app. Nothing is stored on a server.",
        ships:
          "Every change reaches the main branch through a pull request, and the branch is protected. Three checks must pass: unit tests and builds, Playwright end-to-end tests on a phone-sized screen, and Lighthouse CI, which fails the change if the median performance score drops below 90 or accessibility below 95. Each pull request gets its own preview deploy on Netlify with the link posted on the pull request. Production deploys only the exact commit that passed, then runs smoke checks against the live site.",
        learned:
          "A risk I had to design around: the deploy job starts when CI finishes, so re-running an old CI run could have redeployed an old commit and quietly rolled the site back. The deploy now checks that the tested commit is still the newest one on main, and production deploys run one at a time.\n\nThe deploy tool is also installed from its own lockfile before the deploy token is present, so a compromised package cannot read it.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Pull request", note: "protected main" },
            { name: "CI", note: "unit · end-to-end · Lighthouse" },
            { name: "Preview deploy", note: "Netlify, per pull request" },
            { name: "Production deploy", note: "the tested commit only" },
            { name: "Smoke checks", note: "against the live site" },
          ],
        },
      },
      meta: "2026",
      status: "in-progress",
      description:
        "A website for a local food delivery service whose orders were taken entirely by hand through Facebook Messenger. The site provides a validated order form with map-pin location capture, a directory of more than 150 stores in Sariaya and Lucena sourced from OpenStreetMap, and an interactive preview of a future delivery app.",
      tags: [
        "Vite",
        "GitHub Actions",
        "Lighthouse CI",
        "Playwright",
        "Netlify",
      ],
      links: {
        source: "https://github.com/chimkenchrls/pakisuyo-express",
        live: "https://pakisuyoexpress.netlify.app",
      },
      media: {
        desktop: "./assets/projects/pakisuyo-express-desktop.webp",
        mobile: "./assets/projects/pakisuyo-express-mobile.webp",
      },
    },
    {
      title: "OwlSet",
      previewSize: [1440, 900],
      summary:
        "An Android app that turns client conversations into project scopes.",
      deployment:
        "EAS Build packages the APK. GitHub Actions deploys the companion site to Vercel only after CI passes on main.",
      cardTags: ["React Native", "Expo", "GitHub Actions"],
      kind: "Android App",
      demo: null,
      role: "Hackathon submission · Frontend and DevOps lead",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      caseStudy: {
        problem:
          "Freelancers agree on work in chat, and later requests grow past what was agreed. OwlSet, a team entry for the AppBuildersPH hackathon, turns a client conversation into a confirmed scope, checks new requests against it, and drafts a change proposal when a request goes beyond it.",
        built:
          "An Android app in React Native and Expo. Data stays in a local SQLite database on the phone, and the AI can run on the phone itself through llama.rn with no internet connection, using a model the user imports once. A phone with too little memory can use a model on the local network instead, or a rule-based fallback with no AI. I led the frontend and the delivery pipeline; a companion website carries an interactive demo.",
        ships:
          "One CI job runs on every push and pull request: lint, type check, tests, an Expo dependency compatibility check and a production web build. Actions are pinned to exact commits and the job has a read-only token. A separate CD workflow publishes the website to Vercel only for a commit that CI has just verified on main, from a push, in this repository, and one deploy at a time. The Android app is built as an installable APK with EAS Build.",
        learned:
          "Running a model on a phone was the hard part. Long conversations overflowed what the model could take, and calls into the native library had to be made one at a time. We capped the input, serialised access to the model, and made a failed model import leave the working model in place.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Push or pull request", note: "main" },
            { name: "CI", note: "lint · types · tests · web build" },
            { name: "CD gate", note: "verified commit on main" },
            { name: "Vercel", note: "website + demo" },
          ],
        },
      },
      meta: "in progress",
      status: "in-progress",
      description:
        "An Android app for freelancers that turns client conversations into project scopes, checks new requests against confirmed agreements, and drafts change proposals. It stores data locally in SQLite and supports on-device AI through llama.rn, with a companion website and interactive demo.",
      tags: [
        "React Native",
        "Expo",
        "TypeScript",
        "SQLite",
        "llama.rn",
        "GitHub Actions",
        "Vercel",
      ],
      links: {
        source: "https://github.com/chimkenchrls/appbuildersph-hackathon",
        live: "https://owlsetph.vercel.app",
      },
      media: {
        desktop: "./assets/projects/owlset-desktop.webp",
        mobile: "./assets/projects/owlset-mobile.webp",
      },
    },
    {
      title: "Thready",
      previewSize: [1240, 775],
      summary:
        "Production management and computer vision for a local garment business.",
      deployment:
        "A self-hosted runner rebuilds six containers on Azure and waits for health checks to pass.",
      cardTags: ["Docker Compose", "Azure", "GitHub Actions"],
      kind: "Thesis Project",
      demo: null,
      role: "Thesis project · Frontend and DevOps lead",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      caseStudy: {
        problem:
          "A thesis project for a local garment business, Shiela and Joel Garments: one system to manage production orders, who is working on each step, and quality checks, with computer vision to count garments.",
        built:
          "A Next.js, TypeScript and Tailwind frontend, a Node.js backend, a MySQL 8 database, and a separate Python service that runs a YOLO model for garment counting. It covers production planning, orders, assigning several employees to a step, a quality-control role with reason codes, and sign-in hardening such as one-time codes, a single active session and login lockout. I led the frontend and the infrastructure.",
        ships:
          "The app runs on an Arm64 Ubuntu 24.04 virtual machine on Azure. Six containers run there under Docker Compose: Caddy, a Cloudflare Tunnel connector, the frontend, the backend, MySQL and the counting service. Only Caddy publishes a port, and it is bound to the private network. Employees reach the app through the Cloudflare Tunnel, which only connects outward, so no inbound port is open to the internet. Admins reach it over Tailscale.\n\nEvery pull request runs four checks: frontend lint, tests and a dependency audit; backend tests and audit; Python tests for the counting service with the model mocked, so no GPU is needed; and validation of the Compose files. On a push to main, once all four pass, a self-hosted GitHub Actions runner on the production server pulls the commit, rebuilds and restarts the stack, and waits for the health checks. There is no SSH access from outside.",
        learned:
          "A deploy that changed only the Caddy configuration reported success while the site kept serving the old configuration, because the running container never re-read the file. From the outside it looked like a broken certificate.\n\nSeparately, after Caddy was recreated, the tunnel container could no longer find it and the public site returned 502 errors until it retried. Both containers are now restarted on every deploy, in that order, whether or not they changed.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Pull request", note: "four checks" },
            { name: "Merge to main", note: "all checks green" },
            { name: "Self-hosted runner", note: "on the Azure VM" },
            { name: "Compose rebuild", note: "six containers" },
            { name: "Health checks", note: "before the deploy passes" },
          ],
        },
        // Captures of the real frontend, run against a synthetic demo dataset (no real orders or people).
        screens: [
          { kind: "desktop", src: "./assets/projects/thready-orders.webp", caption: "The orders list, with a filter for each stage" },
          { kind: "desktop", src: "./assets/projects/thready-create-order.webp", caption: "Create Order, with the receipt scanner beside the form" },
          { kind: "desktop", src: "./assets/projects/thready-assign.webp", caption: "Assigning an order: several employees per step" },
          { kind: "desktop", src: "./assets/projects/thready-floor.webp", caption: "The production floor, step by step" },
          { kind: "desktop", src: "./assets/projects/thready-qc-queue.webp", caption: "QC Queue: finished work waiting for inspection" },
          { kind: "desktop", src: "./assets/projects/thready-threadit-review.webp", caption: "thREADit: checking a counted batch against its target" },
          { kind: "mobile", src: "./assets/projects/thready-phone-tasks.webp", caption: "An employee's tasks" },
          { kind: "mobile", src: "./assets/projects/thready-phone-update.webp", caption: "Logging finished pieces" },
          { kind: "mobile", src: "./assets/projects/thready-phone-records.webp", caption: "Weekly records" },
        ],
        screensNote: "Screens from the real app, filled with demo data: the names and orders are made up.",
      },
      meta: "defended",
      status: "done",
      description:
        "AI-enhanced, web-based production management system with computer vision for garment monitoring, built as a thesis project for Shiela and Joel Garments.",
      tags: [
        "TypeScript",
        "Next.js",
        "Tailwind CSS",
        "Node.js",
        "MySQL",
        "Docker Compose",
        "GitHub Actions",
        "Cloudflare Tunnel",
        "Cloudflare",
        "Caddy",
        "Azure",
        "Tailscale",
      ],
      links: { source: null, live: "https://about.thready.dev" },
      media: {
        desktop: "./assets/projects/thready-desktop.webp",
        mobile: "./assets/projects/thready-mobile.webp",
        cover: "./assets/projects/thready-cover.webp",
      },
    },
    {
      title: "AmIgo",
      previewSize: [384, 384],
      summary:
        "A Taglish Discord bot with conversation memory, study mode, and games.",
      deployment:
        "The bot runs as one Node.js process with a local SQLite file. A deploy script registers slash commands.",
      cardTags: ["Discord.js", "TypeScript", "SQLite3"],
      kind: "Discord Bot",
      demo: null,
      role: "Independent developer",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      caseStudy: {
        problem:
          "The aim was a Discord bot that feels like one of the group chat: it talks in casual Taglish, joins in when mentioned or called by name, and remembers things about the server instead of starting fresh with every message.",
        built:
          "A discord.js and TypeScript bot backed by Google's Gemini API. It keeps conversation memory per channel in SQLite, has commands to save, list and forget notes, a study mode, a photo roast, and a Werewolf game. A background job distils settled channel chat into durable notes, so the bot can recall them later.",
        ships:
          "GitHub Actions runs a type check and the test suite on every push and pull request, covering the game, the commands, the AI layer and the storage. The bot runs as a single Node.js process with its SQLite file beside it, and slash commands are registered with a deploy script.",
        learned:
          "A slow or unreachable Gemini used to leave a reply waiting. Requests now time out after 15 seconds, and network failures are reported as the AI being unavailable instead of a generic error.\n\nStill open: the bot is not containerised, and CI tests it but does not deploy it.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Push or pull request", note: "any branch" },
            { name: "CI", note: "type check · tests" },
            { name: "Deploy script", note: "registers slash commands" },
            { name: "Node.js process", note: "bot + SQLite" },
          ],
        },
      },
      meta: "2026",
      status: "done",
      description:
        "AmIgo is a Discord AI bot that acts like a chaotic, performative group chat friend chatting in casual Taglish when mentioned, replied to, or called by name. Powered by Google's Gemini API with per-channel conversation memory, with a study mode, and a persistent-facts system so it can remember and recall things about the server over time.",
      tags: ["Discord.js", "TypeScript", "SQLite3", "Google Gemini API"],
      links: { source: null, live: null },
      // A real conversation with the bot, replayed in a chat window. The wording
      // is as it happened (minus the book emoji). **bold** and `code` are supported.
      chat: {
        bot: "AmIgo",
        previewScene: "banter",
        user: "ck",
        botAvatar: "./assets/projects/amigo-avatar.png", // the bot's picture
        userIcon: "chimken", // an icon from ./assets/icons/ for my messages
        scenes: [
          {
            label: "study mode",
            messages: [
              { from: "system", text: "ck used /study" },
              {
                from: "bot",
                text: "**Study mode on.** Paste your notes or name a topic, then `@mention` me to have it explained, or say **quiz me** and I'll drill you on it. `/study` again to stop.",
              },
              { from: "user", text: "amigo explain how CI/CD works" },
              {
                from: "bot",
                text: 'CI/CD (Continuous Integration / Continuous Delivery) automates the process of building, testing, and releasing software so you can push updates quickly and safely.\n\n**Worked Example:**\nImagine you add a new "Dark Mode" button to your app on GitHub.\n1. **CI:** As soon as you push your code, an automated pipeline runs tests to make sure your new button didn\'t break existing features.\n2. **CD:** Once the tests pass, the pipeline automatically deploys the updated app to your live web server for users to see.\n\n**Quick Check:**\nIf a developer pushes code with a syntax error, at which stage—Continuous Integration (testing/building) or Continuous Deployment (releasing)—should the pipeline catch and stop the broken code?',
              },
              { from: "system", text: "ck used /study" },
              { from: "bot", text: "**Study mode off** — back to normal." },
            ],
          },
          {
            label: "banter",
            messages: [
              { from: "user", text: "hello amigo" },
              {
                from: "bot",
                text: "yo, ano'ng ganap? ako lang ba 'yung 6'0 ft, family oriented, at marunong sumagot ng po at opo dito? haha, kamusta bro?",
              },
            ],
          },
        ],
      },
      // How it fits together (from the bot's own code; no hosting claims).
      diagram: {
        flow: [
          { name: "Discord", note: "mentions · slash commands" },
          { name: "AmIgo", note: "Node.js · TypeScript · discord.js" },
          { name: "Gemini API", note: "streamed replies" },
        ],
        store: { name: "SQLite", note: "chat memory · saved notes" },
      },
    },
    {
      title: "kencharles.me",
      summary:
        "This site: a static Vite build, checked in CI, with a small Cloudflare Worker API.",
      deployment:
        "CI builds and checks every page on each push to main and pull request. Vercel serves the site with an enforced Content-Security-Policy.",
      cardTags: ["GitHub Actions", "Vercel", "Cloudflare Workers"],
      kind: "Portfolio Site",
      demo: null,
      role: "Independent developer",
      // Case study, shown at ./project-<slug>.html. Each part is plain text; a blank
      // line starts a new paragraph. Use null for a part that is not written yet.
      // Every claim here is in this repository: deploy.yml, vercel.json, vite.config.mjs, worker/ and server/.
      caseStudy: {
        problem:
          "A portfolio is the one project every visitor actually uses, so it should meet the same standard as the work it shows. The repository is public, so the build, the checks, the security headers and the API limits described here can all be read in the code.",
        built:
          "HTML, CSS and strict TypeScript, built by Vite into a static _site/ folder. All of the content lives in one file, data.js, which the browser, the build and the API all read. The build writes a page for every project with a case study, like this one, with its own title and link preview, and it versions data.js by a hash of its contents so an edit is never served from an old cache.\n\nThe site calls one small API, a Cloudflare Worker: CK's chat, which answers through Gemini from data.js alone; a shared poke counter in a D1 database; and the contact form, sent by email through Resend.",
        ships:
          "Every push to main and every pull request runs one GitHub Actions job: npm ci, the type check and build, the Node test suite, then html-validate on every built page and lychee on every link and asset path. Actions are pinned to full commit SHAs, checkout keeps no credentials, the check job's token is read-only, and Dependabot opens grouped weekly updates for the actions and the npm packages. On main, the checked _site/ is published to a GitHub Pages mirror.\n\nThe main site is on Vercel, which builds each push to main from the connected repository and publishes only _site/. It sends an enforced Content-Security-Policy that allows the two inline scripts and the 404 page's inline style by their sha256 hashes, with no unsafe-inline, plus nosniff, X-Frame-Options, Referrer-Policy and Permissions-Policy. Only Vite's fingerprinted bundle/ folder is cached for a year. A test fails CI if an inline script changes without its hash in the policy.\n\nThe Worker is deployed separately with Wrangler. It answers only the site's own origins, refuses bodies over 32 KB, limits each visitor per minute, and keeps daily totals in D1: 100 chat requests and 50 emails. The Gemini and Resend keys are Worker secrets, never in the repository. The contact form has a hidden trap field for bots and refuses an email whose domain cannot receive mail.",
        learned:
          "The CSP could not be enforced while the Google Fonts stylesheet loaded through an inline onload handler, so the handler moved into the script. Later every font moved onto the site itself, and the policy no longer names any Google host.\n\nThe build was also shipping files twice. Images Vite had already fingerprinted into bundle/ were still copied into assets/, and CK's reaction sprite downloaded twice because the chat preloaded its plain path while the stylesheet used the fingerprinted copy. The build now skips a fingerprinted file unless something still asks for its plain path, and a test checks that each of those paths ships. Six source images that nothing referenced, about 3.4 MB, left the repository. CI used to validate only the home page; it now checks every built page, including the generated case studies.\n\nStill open: Vercel runs the build and the type check but not the tests, and nothing in the repository makes it wait for CI, so only the GitHub Pages copy is gated. The Worker is deployed by hand, so after I edit data.js, CK answers from the old text until I redeploy it. The browser tests run in Docker on my machine, not in CI.",
        pipeline: {
          oneWay: true,
          flow: [
            { name: "Push or pull request", note: "main · any pull request" },
            { name: "CI", note: "build · tests · every page checked" },
            { name: "GitHub Pages", note: "main, after CI passes" },
            { name: "Vercel", note: "builds main · CSP headers" },
            { name: "Wrangler deploy", note: "the Worker, by hand" },
          ],
        },
      },
      meta: "2026",
      status: "in-progress",
      description:
        "The site you are on. HTML, CSS and strict TypeScript built by Vite into static pages, served by Vercel with a GitHub Pages mirror, and a Cloudflare Worker for CK's chat, the poke counter and the contact form.",
      tags: [
        "TypeScript",
        "Vite",
        "HTML",
        "GitHub Actions",
        "Vercel",
        "GitHub Pages",
        "Cloudflare",
        "Cloudflare Workers",
        "Cloudflare D1",
        "Google Gemini API",
        "Resend",
        "Playwright",
      ],
      links: {
        source: "https://github.com/chimkenchrls/portfolio",
        live: "https://www.kencharles.me",
      },
      // No screenshots: the page keeps the site's own link preview (assets/og.jpg).
      media: null,
    },
  ],

  // "Outside the IDE" photo deck. Photos live in ./assets/outside/.
  // outside-1 (second) is a Live Photo: `video` loops while it is the top card
  // (an .mp4 plus a same-named .webm for browsers without H.264).
  outsideIntro:
    "Life away from the terminal. The places, things, and little moments that recharge me between builds.",
  outsideHint: {
    action: "Tap or click a photo to bring it forward",
    controls: "Swipe · ← → keys · hold for color",
  },
  outside: [
    { photo: "./assets/outside/outside-0.webp" },
    {
      photo: "./assets/outside/outside-1.webp",
      video: "./assets/outside/outside-1.mp4",
    },
    { photo: "./assets/outside/outside-2.webp" },
    { photo: "./assets/outside/outside-3.webp" },
    { photo: "./assets/outside/outside-4.webp" },
    { photo: "./assets/outside/outside-5.webp" },
    { photo: "./assets/outside/outside-6.webp" },
    { photo: "./assets/outside/outside-7.webp" },
    { photo: "./assets/outside/outside-8.webp" },
  ],

  // Add issuer logos and certificate photos in ./assets/certifications/.
  // `thumb` is a small copy (about 480px wide) for the list; tapping opens `photo`.
  // Keep missing assets null; in-progress entries do not offer a preview.
  certifications: [
    {
      title: "AI Career Readiness Training",
      issuer: "ASEAN Foundation",
      status: "completed",
      date: "2026",
      logo: "./assets/certifications/asean-foundation-logo.webp",
      photo: "./assets/certifications/asean-ai-career-readiness-certificate.webp",
      thumb: "./assets/certifications/asean-ai-career-readiness-certificate-thumb.webp",
      link: null,
    },
    {
      title: "Champion in Local CodeFest Competition",
      issuer: "STI College Lucena",
      status: "completed",
      date: "2026",
      logo: "./assets/certifications/sti-logo.webp",
      photo: "./assets/certifications/sti-codefest-original.webp",
      thumb: "./assets/certifications/sti-codefest-original-thumb.webp",
      // Crop the original photo in the viewer; keep its pixels untouched.
      photoCrop: { aspectRatio: 768 / 745, positionY: 25.1 },
      link: null,
    },
    {
      title: "Certificate of Participation on AppBuildersPH Hackathon",
      issuer: "AppBuildersPH",
      status: "completed",
      date: "2026",
      logo: "./assets/certifications/appbuildersph-logo-black.webp",
      photo: "./assets/certifications/appbuildersph-certificate.webp",
      thumb: "./assets/certifications/appbuildersph-certificate-thumb.webp",
      link: null,
    },
    {
      title: "Java Fundamentals",
      issuer: "Oracle Academy",
      status: "completed",
      date: "2024",
      logo: null,
      photo: "./assets/certifications/oracle-java-fundamentals.webp",
      thumb: "./assets/certifications/oracle-java-fundamentals-thumb.webp",
      link: null,
    },
  ],
  certificationsPending:
    "Currently working toward certifications. Check back soon.",
};

if (typeof module !== "undefined" && module.exports) {
  module.exports = PORTFOLIO_DATA;
}
