#!/usr/bin/env node
/**
 * Renders assets/github-stats-card-amber.svg — a committed amber stats card
 * for the profile README, replacing the flaky github-readme-stats.vercel.app
 * image. Regenerated daily by .github/workflows/profile-heatmap.yml.
 *
 * - Commits (last year): read from site/data/contributions.json, which the
 *   workflow already fetches — no extra API call.
 * - Repos + stars: GitHub REST API; GITHUB_TOKEN optional (unauthenticated
 *   is fine at this volume).
 *
 * Env: GH_USERNAME (default KetanHu), GH_TOKEN / GITHUB_TOKEN (optional),
 *      OUTPUT_PATH (default assets/github-stats-card-amber.svg)
 *
 * If the API fails, the existing card is left untouched and the script
 * exits 0 so a deploy never breaks because of a network hiccup.
 */

import fs from "node:fs";
import path from "node:path";

const LOGIN = process.env.GH_USERNAME || "KetanHu";
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || "";
const OUT = process.env.OUTPUT_PATH || "assets/github-stats-card-amber.svg";
const SNAPSHOT = process.env.SNAPSHOT_PATH || "site/data/contributions.json";

async function api(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "profile-stats-card", ...(TOKEN ? { Authorization: `token ${TOKEN}` } : {}) },
  });
  if (!res.ok) throw new Error(`${url} → ${res.status}`);
  return res.json();
}

function svg({ commits, repos, stars }) {
  const tiles = [
    [commits, "COMMITS · LAST YEAR"],
    [repos, "PUBLIC REPOSITORIES"],
    [stars, "STARS EARNED"],
  ];
  const cols = [200, 600, 1000];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 300" width="1200" height="300" role="img" aria-label="GitHub at a glance">
  <title>GitHub at a glance — ${commits} commits last year, ${repos} public repositories, ${stars} stars</title>
  <defs>
    <linearGradient id="gs-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#17120E"/><stop offset="1" stop-color="#100C09"/></linearGradient>
    <radialGradient id="gs-glow" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="#A96024" stop-opacity=".35"/><stop offset="1" stop-color="#302317" stop-opacity="0"/></radialGradient>
  </defs>
  <style>
    .gs-serif { font-family: Georgia, "Iowan Old Style", "Palatino Linotype", "Times New Roman", serif; }
    .gs-sans { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif; }
    .gs-in { animation: gs-in 0.9s cubic-bezier(.16,1,.3,1) both; }
    .gs-in-1 { animation-delay: .15s; }
    .gs-in-2 { animation-delay: .3s; }
    .gs-in-3 { animation-delay: .45s; }
    .gs-pulse { animation: gs-pulse 3.2s ease-in-out 1.6s infinite; }
    @keyframes gs-in { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: none; } }
    @keyframes gs-pulse { 0%,100% { stroke-opacity: .16; } 50% { stroke-opacity: .45; } }
    @media (prefers-reduced-motion: reduce) { .gs-in, .gs-pulse { animation: none; } }
  </style>
  <rect width="1200" height="300" rx="20" fill="url(#gs-bg)"/>
  <rect width="1200" height="300" rx="20" fill="url(#gs-glow)"/>
  <rect class="gs-pulse" x="0.5" y="0.5" width="1199" height="299" rx="19.5" fill="none" stroke="#C8792C" stroke-opacity=".16"/>
  <g class="gs-in">
    <text class="gs-serif" x="600" y="72" text-anchor="middle" font-size="34" font-style="italic" fill="#C8792C">GitHub at a glance</text>
    <line x1="80" y1="104" x2="1120" y2="104" stroke="#C8792C" stroke-opacity=".25"/>
  </g>
${tiles.map((tile, i) => `  <g class="gs-in gs-in-${i + 1}">
    <text class="gs-serif" x="${cols[i]}" y="210" text-anchor="middle" font-size="72" font-weight="bold" fill="#FFF2D6">${tile[0]}</text>
    <text class="gs-sans" x="${cols[i]}" y="252" text-anchor="middle" font-size="17" letter-spacing="4" fill="#8C7255">${tile[1]}</text>
  </g>`).join("\n")}
  <line x1="400" y1="150" x2="400" y2="240" stroke="#302317" stroke-width="1.5"/>
  <line x1="800" y1="150" x2="800" y2="240" stroke="#302317" stroke-width="1.5"/>
</svg>
`;
}

async function main() {
  let commits = 0;
  try {
    commits = JSON.parse(fs.readFileSync(SNAPSHOT, "utf8")).total ?? 0;
  } catch {
    console.warn("No contributions snapshot yet; card will show 0 commits for now.");
  }

  let user, repoList;
  try {
    [user, repoList] = await Promise.all([
      api(`https://api.github.com/users/${LOGIN}`),
      api(`https://api.github.com/users/${LOGIN}/repos?per_page=100&type=owner`),
    ]);
  } catch (err) {
    console.warn(`Could not refresh stats card (${err.message}); keeping existing card.`);
    return;
  }

  const stars = repoList.reduce((sum, r) => sum + r.stargazers_count, 0);
  const out = svg({ commits, repos: user.public_repos, stars });
  // self-check: the card must always render exactly three stat tiles
  if (out.match(/font-size="72"/g)?.length !== 3) throw new Error("self-check: expected 3 stat tiles");

  const file = path.resolve(OUT);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out, "utf8");
  console.log(`Wrote stats card: ${commits} commits, ${user.public_repos} repos, ${stars} stars → ${OUT}`);
}

main();
