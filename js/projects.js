/* ==========================================================================
   PROJECTS
   Add, remove or reorder projects here. Each one becomes a tile on
   projects.html. Clicking a tile opens `url` in a new tab.

   image: path to a screenshot (put files in images/projects/).
          16:10 works best, e.g. 1600x1000 or 800x500.
   ========================================================================== */

const PROJECTS = [
  {
    title: "Powershell Tools",
    description:
      "Collection of Automation scripts I created to help with my IT Help Desk Job",
    image: "images/projects/powershell.webp",
    url: "https://github.com/TorbenKWIT/Automation-Scripts",
    tags: ["PowerShell", "Automation", "Help-Desk", "IT"],
  },
  {
    title: "Windows Active Directory Lab",
    description:
      "Used Windows Server 2022 and Windows client VM to setup a Domain Controller and Active directory",
    image: "images/projects/win-server-logo.webp",
    url: "",
    tags: ["Windows", "VM", "Windows Server", "Active Directory", "SMB/FileShare"],
  },
  {
    title: "IT Fundamentls Storage Mediums Project",
    description:
      "IT Fundamentls Project comparing differnt storage mediums",
    image: "images/projects/project-1.png",
    url: "https://torben.krahnstoever.com/comp-1010/index.html",
    tags: ["html", "css"],
  },
  {
    title: "Neurodivergent Club Discord Bot",
    description:
      "Discord bot for managing the Wentworth Neurodivergent Club discord server",
    image: "images/projects/project-2.svg",
    url: "https://github.com/TorbenKWIT/Neurodivergent-Discord-Bot",
    tags: ["Python", "Docker", "Gemini", "SQlite", "Discord Bot"],
  },
  {
    title: "Minecraft Seed Map",
    description:
      "Interactive Minecraft Java Edition seed map powered by cubiomes compiled to WebAssembly. Displays biomes and structures across Overworld, Nether, and End with per-structure filters and one-click /tp coordinate copying.",
    image: "images/projects/seed-map.png",
    url: "seed-map/dist/index.html",
    tags: ["TypeScript", "WebAssembly", "C", "Canvas", "Web Workers"],
  },
  {
    title: "MBTA-Train-Tracker",
    description:
      "Train tracker that hooks into the MBTA API to get live train information.",
    image: "images/projects/project-3.svg",
    url: "https://github.com/TorbenKWIT/MBTA-Train-Tracker/tree/master",
    tags: ["Java", "RestAPI", "GUI"],
  },
  { 
    title: "Minecraft GPT",
    description:
      "A Minecraft server pluign that connects to ChatGPTs API and lets players talk to chat gpt in minecraft. I made this plugin in 2023, ~2 months after chatgpt was released.",
    image: "images/projects/project-4.svg",
    url: "https://www.spigotmc.org/resources/chatgpt-in-minecraft.107115/",
    tags: ["Spigot Plugin", "Java", "ChatGPT"],
  }
];

/* ---------- Rendering (no need to edit below) ---------- */

(function renderProjects() {
  const grid = document.getElementById("project-grid");
  if (!grid) return;

  for (const p of PROJECTS) {
    const tile = document.createElement("a");
    tile.className = "project-tile";
    tile.href = p.url;
    tile.target = "_blank";
    tile.rel = "noopener noreferrer";
    tile.setAttribute("aria-label", `${p.title} (opens in a new tab)`);

    const thumb = document.createElement("div");
    thumb.className = "project-thumb";
    const img = document.createElement("img");
    img.src = p.image;
    img.alt = `Screenshot of ${p.title}`;
    img.loading = "lazy";
    thumb.appendChild(img);

    const body = document.createElement("div");
    body.className = "project-body";

    const h3 = document.createElement("h3");
    h3.textContent = p.title;
    const arrow = document.createElement("span");
    arrow.className = "arrow";
    arrow.setAttribute("aria-hidden", "true");
    arrow.textContent = "↗";
    h3.appendChild(arrow);

    const desc = document.createElement("p");
    desc.textContent = p.description;

    body.append(h3, desc);

    if (p.tags && p.tags.length) {
      const tags = document.createElement("ul");
      tags.className = "tags";
      for (const t of p.tags) {
        const li = document.createElement("li");
        li.textContent = t;
        tags.appendChild(li);
      }
      body.appendChild(tags);
    }

    tile.append(thumb, body);
    grid.appendChild(tile);
  }
})();
