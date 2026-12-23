const STORAGE_KEY = "dog_breed_ranker_v2_state";

const WEIGHT_LABELS = {
  "toy-small": "Toy & Small",
  "medium": "Medium",
  "large": "Large",
  "giant": "Giant",
};

const WEIGHT_COLORS = {
  "toy-small": "#60A5FA",
  "medium": "#34D399",
  "large": "#FBBF24",
  "giant": "#FB7185",
};

const SLIDER_DEFS = [
  { key: "shedding", label: "Shedding Tolerance", low: "Low shed only", high: "Heavy okay", type: "tolerance" },
  { key: "energy", label: "Ideal Energy Level", low: "Chill / calm", high: "High energy", type: "target" },
  { key: "trainability", label: "Trainability Priority", low: "Flexible", high: "Must be easy", type: "priority" },
  { key: "friendliness", label: "Friendliness Priority", low: "Aloof okay", high: "Super social", type: "priority" },
  { key: "familyFriendly", label: "Family Friendly Priority", low: "Not a must", high: "Great with family", type: "priority" },
  { key: "grooming", label: "Grooming Tolerance", low: "Low upkeep", high: "High upkeep ok", type: "tolerance" },
  { key: "barking", label: "Barking Tolerance", low: "Quiet please", high: "Vocal is fine", type: "tolerance" },
  { key: "apartmentFit", label: "Apartment Fit Priority", low: "Have big yard", high: "Small space", type: "priority" },
  { key: "lifespan", label: "Long Lifespan Priority", low: "Any lifespan", high: "Longest life", type: "priority" },
];

const DEFAULT_STATE = {
  elo: {},
  wins: {},
  losses: {},
  dislikes: {},
  ties: {},
  history: [],
  backdrop: "coat",
  poolWeight: "all",
  poolGroup: "all",
  qWeight: "all",
  qGroup: "all",
  blend: 50,
  hardFilters: {
    lowShedding: false,
    apartment: false,
    longLife: false,
    trainable: false,
    family: false,
    quiet: false,
  },
  sliders: {
    shedding: 3,
    energy: 3,
    trainability: 4,
    friendliness: 4,
    familyFriendly: 3,
    grooming: 3,
    barking: 3,
    apartmentFit: 3,
    lifespan: 4,
  },
  radarIds: [],
  barMode: "overall",
  scatterMode: "lifeWeight",
  aura: "medium",
  bdBase: "gradient",
  bdRim: false,
  bdVignette: false,
  tableSort: { key: "overallScore", dir: "desc" },
};

// ==================== CHANGES & UNDO (FEATURE FLAGS) ====================
const FEATURES_KEY = "dog_breed_ranker_feature_flags_v1";
// Each later addition registers itself here so it can be undone with one click.
const FEATURE_REGISTRY = [];
FEATURE_REGISTRY.push({
  id: "aura",
  title: "Coat Aura Intensity + Snappy Pick Animations",
  desc: "Adds a Subtle / Medium / Vivid Aura control for the dark Coat-Matched backdrops and a quick gold-border pick pulse with a paw pop when you choose a breed.",
});
let featureFlags = loadFeatureFlags();

function loadFeatureFlags() {
  try {
    const raw = localStorage.getItem(FEATURES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveFeatureFlags() {
  try {
    localStorage.setItem(FEATURES_KEY, JSON.stringify(featureFlags));
  } catch {
    // ignore quota errors
  }
}

function isFeatureOn(id) {
  return featureFlags[id] !== false; // additions are enabled by default
}

function applyFeatureFlags() {
  for (const f of FEATURE_REGISTRY) {
    document.body.classList.toggle("feat-off-" + f.id, !isFeatureOn(f.id));
  }
  renderChangesDrawer();
}

function setFeature(id, on) {
  featureFlags[id] = Boolean(on);
  saveFeatureFlags();
  applyFeatureFlags();
  if (breeds.length) renderAll();
  refreshOpenBreedModal();
}

function setAllFeatures(on) {
  for (const f of FEATURE_REGISTRY) featureFlags[f.id] = Boolean(on);
  saveFeatureFlags();
  applyFeatureFlags();
  if (breeds.length) renderAll();
  refreshOpenBreedModal();
}

function renderChangesDrawer() {
  const list = document.getElementById("changes-list");
  if (!list) return;
  const activeCount = FEATURE_REGISTRY.filter(f => isFeatureOn(f.id)).length;
  const badge = document.getElementById("changes-badge");
  if (badge) badge.textContent = String(activeCount);

  if (FEATURE_REGISTRY.length === 0) {
    list.innerHTML = '<p class="muted-note">No additions since v1 yet.</p>';
    return;
  }
  list.innerHTML = FEATURE_REGISTRY.map((f, i) => {
    const on = isFeatureOn(f.id);
    return '<div class="change-item ' + (on ? "" : "is-off") + '" data-feature="' + f.id + '">' +
      '<div class="change-info">' +
        '<div class="change-title"><span class="change-num">#' + (i + 1) + '</span> ' + f.title +
          ' <span class="change-status ' + (on ? "on" : "off") + '">' + (on ? "Active" : "Undone") + '</span>' +
        '</div>' +
        '<p class="change-desc">' + f.desc + '</p>' +
      '</div>' +
      '<button type="button" class="' + (on ? "ghost-btn danger" : "primary-btn") + ' small change-toggle" data-feature-toggle="' + f.id + '" aria-pressed="' + on + '">' +
        (on ? "↩ Undo" : "↻ Redo") +
      '</button>' +
    '</div>';
  }).join("");
}

function openChangesDrawer() {
  renderChangesDrawer();
  document.getElementById("changes-drawer").hidden = false;
}

function closeChangesDrawer() {
  document.getElementById("changes-drawer").hidden = true;
}

function bindChangesDrawer() {
  document.getElementById("changes-btn").addEventListener("click", openChangesDrawer);
  document.getElementById("changes-close-btn").addEventListener("click", closeChangesDrawer);
  document.getElementById("changes-drawer").addEventListener("click", e => {
    if (e.target.id === "changes-drawer") closeChangesDrawer();
    const t = e.target.closest("[data-feature-toggle]");
    if (t) setFeature(t.dataset.featureToggle, !isFeatureOn(t.dataset.featureToggle));
  });
  document.getElementById("changes-undo-all-btn").addEventListener("click", () => setAllFeatures(false));
  document.getElementById("changes-redo-all-btn").addEventListener("click", () => setAllFeatures(true));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !document.getElementById("changes-drawer").hidden) closeChangesDrawer();
  });
  applyFeatureFlags();
}

// Declared before "state = loadState()" below: loadState() calls sanitizeBackdropSettings(),
// which validates the saved bdBase against this list. Declaring it later left it in the
// temporal dead zone during startup, so loadState() threw and fell back to defaults.
const BD_BASES = ["gradient", "matte", "halo", "frosted"];

let breeds = [];
function refreshOpenBreedModal() {
  const modal = document.getElementById("breed-modal");
  if (modal && !modal.hidden && typeof activeModalBreedId !== "undefined" && activeModalBreedId && breeds.length) {
    openBreedModal(activeModalBreedId);
  }
}
let breedById = new Map();
let state = loadState();
let currentPair = [null, null];
let lastPairKey = "";
let activeModalBreedId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    const loaded = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      hardFilters: { ...DEFAULT_STATE.hardFilters, ...(parsed.hardFilters || {}) },
      sliders: { ...DEFAULT_STATE.sliders, ...(parsed.sliders || {}) },
      tableSort: { ...DEFAULT_STATE.tableSort, ...(parsed.tableSort || {}) },
    };
    return sanitizeBackdropSettings(loaded);
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function getElo(id) {
  return state.elo[id] ?? 1500;
}

function getVotes(id) {
  return (state.wins[id] || 0) + (state.losses[id] || 0);
}

function getBackdropStyle(breed) {
  if (state.backdrop === "black") {
    return "#0B0B0D";
  }
  let c = breed.backdropColor || "#1c1f29";
  let stop = 100;
  if (isFeatureOn("aura")) {
    const lvl = AURA_LEVELS[state.aura] || AURA_LEVELS.medium;
    c = scaleHexDark(c, lvl.mult, lvl.maxLum);
    stop = lvl.stop;
  }
  return "radial-gradient(circle at 50% 45%, " + c + " 0%, #0B0B0D " + stop + "%)";
}

// Aura intensity: multiplies the (already dark) coat color; result luminance is always capped well below "bright".
const AURA_LEVELS = {
  subtle: { mult: 0.62, stop: 78, maxLum: 40 },
  medium: { mult: 1.0, stop: 100, maxLum: 60 },
  vivid: { mult: 1.5, stop: 100, maxLum: 82 },
};

function scaleHexDark(hex, mult, maxLum) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  let rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => v * mult);
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  if (lum > maxLum) rgb = rgb.map(v => v * (maxLum / lum));
  return "#" + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
}

// ==================== SCORING ENGINE ====================
function computeQualityScore(b) {
  const s = state.sliders;
  let total = 0;
  let maxTotal = 0;

  // Tolerance metrics: if breed <= tolerance, full score; if above, penalized proportionally
  const tolKeys = ["shedding", "grooming", "barking"];
  for (const k of tolKeys) {
    const tol = s[k];
    const weight = 6 - tol; // stricter tolerance = higher weight
    const diff = Math.max(0, b[k] - tol);
    const score = Math.max(0, 1 - diff / 4);
    total += score * weight;
    maxTotal += weight;
  }

  // Target metric: energy
  const eDiff = Math.abs(b.energy - s.energy);
  const eScore = Math.max(0, 1 - eDiff / 4);
  total += eScore * 3.5;
  maxTotal += 3.5;

  // Priority metrics: higher breed stat = better, weighted by user priority
  const prioKeys = ["trainability", "friendliness", "apartmentFit"];
  // Family Friendly (#10) counts only while that addition is active; breeds missing the
  // field fall back to a neutral 3 so older data can never produce NaN.
  if (isFeatureOn("familyFriendly")) prioKeys.push("familyFriendly");
  for (const k of prioKeys) {
    const w = typeof s[k] === "number" ? s[k] : 3;
    const raw = typeof b[k] === "number" ? b[k] : 3;
    const score = (raw - 1) / 4;
    total += score * w;
    maxTotal += w;
  }

  // Lifespan priority (normalize avgLifespan 7..16 yrs -> 0..1)
  const lNorm = Math.max(0, Math.min(1, (b.avgLifespan - 7) / 9));
  total += lNorm * s.lifespan;
  maxTotal += s.lifespan;

  return Math.round((total / (maxTotal || 1)) * 100);
}

function computeAllScores() {
  const elos = breeds.map(b => getElo(b.id));
  const minElo = Math.min(...elos);
  const maxElo = Math.max(...elos);
  const span = Math.max(120, maxElo - minElo);
  const appWeight = state.blend / 100;
  const qualWeight = 1 - appWeight;

  return breeds.map(b => {
    const elo = Math.round(getElo(b.id));
    const appNorm = maxElo === minElo ? 50 : Math.round(((elo - minElo) / span) * 100);
    const qualityScore = computeQualityScore(b);
    const overallScore = Math.round(appNorm * appWeight + qualityScore * qualWeight);
    return {
      ...b,
      elo,
      wins: state.wins[b.id] || 0,
      losses: state.losses[b.id] || 0,
      votes: getVotes(b.id),
      appNorm,
      qualityScore,
      overallScore,
    };
  });
}

// ==================== ELO MATCHUP ENGINE ====================
function getMatchupPool() {
  return breeds.filter(b => {
    if (state.poolWeight !== "all" && b.weightClass !== state.poolWeight) return false;
    if (state.poolGroup !== "all" && b.group !== state.poolGroup) return false;
    return true;
  });
}

function pickSmartPair() {
  const pool = getMatchupPool();
  if (pool.length < 2) {
    currentPair = [pool[0] || null, null];
    return;
  }

  // Prefer under-voted breeds first, then pair with similar Elo
  const sortedByVotes = [...pool].sort((a, b) => getVotes(a.id) - getVotes(b.id));
  const minVotes = getVotes(sortedByVotes[0].id);
  const lowVoted = sortedByVotes.filter(b => getVotes(b.id) <= minVotes + 1);
  const candidatePool = lowVoted.length >= 2 ? lowVoted : pool;

  let bestA = candidatePool[Math.floor(Math.random() * candidatePool.length)];
  const eloA = getElo(bestA.id);

  // Pick B with similar Elo (weighted random among closest 12 opponents)
  const opponents = pool
    .filter(b => b.id !== bestA.id)
    .sort((a, b) => {
      const diffA = Math.abs(getElo(a.id) - eloA) + getVotes(a.id) * 8;
      const diffB = Math.abs(getElo(b.id) - eloA) + getVotes(b.id) * 8;
      return diffA - diffB;
    });

  const topK = opponents.slice(0, Math.min(10, opponents.length));
  let bestB = topK[Math.floor(Math.random() * topK.length)];

  const key = [bestA.id, bestB.id].sort().join("|");
  if (key === lastPairKey && opponents.length > 1) {
    bestB = opponents[1];
  }
  lastPairKey = [bestA.id, bestB.id].sort().join("|");

  // Randomize left/right side
  currentPair = Math.random() < 0.5 ? [bestA, bestB] : [bestB, bestA];
}

function recordVote(winnerIdx) {
  if (pickAnimating) return;
  const winner = currentPair[winnerIdx];
  const loser = currentPair[1 - winnerIdx];
  if (!winner || !loser) return;

  const rw = getElo(winner.id);
  const rl = getElo(loser.id);
  const expectedW = 1 / (1 + Math.pow(10, (rl - rw) / 400));
  const expectedL = 1 - expectedW;
  const K = 32;

  const newRw = rw + K * (1 - expectedW);
  const newRl = rl + K * (0 - expectedL);

  state.history.push({
    winnerId: winner.id,
    loserId: loser.id,
    prevW: rw,
    prevL: rl,
  });
  if (state.history.length > 500) state.history.shift();

  state.elo[winner.id] = newRw;
  state.elo[loser.id] = newRl;
  state.wins[winner.id] = (state.wins[winner.id] || 0) + 1;
  state.losses[loser.id] = (state.losses[loser.id] || 0) + 1;

  saveState();

  // Brief visual pulse on picked card
  const cardEl = document.getElementById(winnerIdx === 0 ? "card-left" : "card-right");

  if (isFeatureOn("aura")) {
    // Snappy winner feedback (~180ms) BEFORE advancing to the next pair
    pickAnimating = true;
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    cardEl.classList.add("picked-snappy");
    const paw = document.getElementById(winnerIdx === 0 ? "paw-left" : "paw-right");
    if (paw) paw.classList.add("show");
    renderHeaderStats();
    setTimeout(() => {
      cardEl.classList.remove("picked-snappy");
      if (paw) paw.classList.remove("show");
      pickAnimating = false;
      pickSmartPair();
      renderAll();
    }, reduceMotion ? 60 : 180);
    return;
  }

  cardEl.classList.add("picked");
  setTimeout(() => cardEl.classList.remove("picked"), 160);

  pickSmartPair();
  renderAll();
}
let pickAnimating = false;

let dislikeToastTimer = null;
function showDislikeToast(text) {
  const t = document.getElementById("dislike-toast");
  if (!t) return;
  if (!text.startsWith("🤝")) t.classList.remove("tie-toast");
  t.textContent = text;
  t.hidden = false;
  t.classList.remove("show");
  void t.offsetWidth;
  t.classList.add("show");
  clearTimeout(dislikeToastTimer);
  dislikeToastTimer = setTimeout(() => { t.hidden = true; t.classList.remove("show"); }, 1400);
}

// Each breed "loses" to a virtual opponent rated at the current pool's average Elo (K = 32),
// so a breed sitting at the pool average drops exactly 16 points.
function dislikeLoss(rating, opponent) {
  const expected = 1 / (1 + Math.pow(10, (opponent - rating) / 400));
  return rating - 32 * expected;
}

function dislikeBoth() {
  if (!isFeatureOn("dislikeboth")) return;
  if (pickAnimating) return;
  if (isFeatureOn("bracket") && typeof arenaMode !== "undefined" && arenaMode === "bracket") return;
  const [a, b] = currentPair;
  if (!a || !b) return;
  if (!state.dislikes || typeof state.dislikes !== "object") state.dislikes = {};

  const pool = getMatchupPool();
  const basis = pool.length ? pool : breeds;
  const avg = basis.length ? basis.reduce((sum, x) => sum + getElo(x.id), 0) / basis.length : 1500;

  const ra = getElo(a.id);
  const rb = getElo(b.id);
  const na = dislikeLoss(ra, avg);
  const nb = dislikeLoss(rb, avg);

  state.history.push({
    type: "dislike-both",
    winnerId: a.id, // left breed (kept as winnerId/loserId so older backup imports keep the entry)
    loserId: b.id,
    prevW: ra,
    prevL: rb,
    prevWinsW: state.wins[a.id] || 0,
    prevWinsL: state.wins[b.id] || 0,
    prevLossW: state.losses[a.id] || 0,
    prevLossL: state.losses[b.id] || 0,
    prevDisW: state.dislikes[a.id] || 0,
    prevDisL: state.dislikes[b.id] || 0,
  });
  if (state.history.length > 500) state.history.shift();

  state.elo[a.id] = na;
  state.elo[b.id] = nb;
  state.losses[a.id] = (state.losses[a.id] || 0) + 1;
  state.losses[b.id] = (state.losses[b.id] || 0) + 1;
  state.dislikes[a.id] = (state.dislikes[a.id] || 0) + 1;
  state.dislikes[b.id] = (state.dislikes[b.id] || 0) + 1;
  saveState();

  showDislikeToast("🙅 Both disliked: " + a.name + " −" + Math.round(ra - na) + " · " + b.name + " −" + Math.round(rb - nb) + " Elo");

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cards = [document.getElementById("card-left"), document.getElementById("card-right")];
  pickAnimating = true;
  cards.forEach(c => c && c.classList.add("disliked-both"));
  renderHeaderStats();
  setTimeout(() => {
    cards.forEach(c => c && c.classList.remove("disliked-both"));
    pickAnimating = false;
    pickSmartPair();
    renderAll();
  }, reduceMotion ? 40 : 220);
}

// ==================== #8 TIE (LOVE BOTH) BUTTON ====================
// Exact positive mirror of Dislike Both: each breed "beats" a virtual opponent rated at the
// current pool's average Elo (K = 32), so a breed sitting at the pool average gains exactly 16 points.
function tieWin(rating, opponent) {
  const expected = 1 / (1 + Math.pow(10, (opponent - rating) / 400));
  return rating + 32 * (1 - expected);
}

function tieBoth() {
  if (!isFeatureOn("tieboth")) return;
  if (pickAnimating) return;
  if (isFeatureOn("bracket") && typeof arenaMode !== "undefined" && arenaMode === "bracket") return;
  const [a, b] = currentPair;
  if (!a || !b) return;
  if (!state.ties || typeof state.ties !== "object") state.ties = {};

  const pool = getMatchupPool();
  const basis = pool.length ? pool : breeds;
  const avg = basis.length ? basis.reduce((sum, x) => sum + getElo(x.id), 0) / basis.length : 1500;

  const ra = getElo(a.id);
  const rb = getElo(b.id);
  const na = tieWin(ra, avg);
  const nb = tieWin(rb, avg);

  state.history.push({
    type: "tie-both",
    winnerId: a.id, // left breed (kept as winnerId/loserId so older backup imports keep the entry)
    loserId: b.id,
    prevW: ra,
    prevL: rb,
    prevWinsW: state.wins[a.id] || 0,
    prevWinsL: state.wins[b.id] || 0,
    prevLossW: state.losses[a.id] || 0,
    prevLossL: state.losses[b.id] || 0,
    prevTieW: state.ties[a.id] || 0,
    prevTieL: state.ties[b.id] || 0,
  });
  if (state.history.length > 500) state.history.shift();

  state.elo[a.id] = na;
  state.elo[b.id] = nb;
  state.wins[a.id] = (state.wins[a.id] || 0) + 1;
  state.wins[b.id] = (state.wins[b.id] || 0) + 1;
  state.ties[a.id] = (state.ties[a.id] || 0) + 1;
  state.ties[b.id] = (state.ties[b.id] || 0) + 1;
  saveState();

  showTieToast("🤝 Tie! " + a.name + " +" + Math.round(na - ra) + " · " + b.name + " +" + Math.round(nb - rb) + " Elo");

  const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cards = [document.getElementById("card-left"), document.getElementById("card-right")];
  pickAnimating = true;
  cards.forEach(c => c && c.classList.add("tied-both"));
  renderHeaderStats();
  setTimeout(() => {
    cards.forEach(c => c && c.classList.remove("tied-both"));
    pickAnimating = false;
    pickSmartPair();
    renderAll();
  }, reduceMotion ? 40 : 220);
}

function showTieToast(text) {
  const t = document.getElementById("dislike-toast");
  if (!t) return;
  t.classList.add("tie-toast");
  showDislikeToast(text);
}

function undoLastVote() {
  const last = state.history.pop();
  if (!last) return;
  const toastEl = document.getElementById("dislike-toast");
  if (toastEl && last.type === "tie-both") toastEl.classList.remove("tie-toast");
  if (last.type === "tie-both") {
    if (!state.ties || typeof state.ties !== "object") state.ties = {};
    state.elo[last.winnerId] = last.prevW;
    state.elo[last.loserId] = last.prevL;
    state.wins[last.winnerId] = last.prevWinsW ?? Math.max(0, (state.wins[last.winnerId] || 1) - 1);
    state.wins[last.loserId] = last.prevWinsL ?? Math.max(0, (state.wins[last.loserId] || 1) - 1);
    state.losses[last.winnerId] = last.prevLossW ?? (state.losses[last.winnerId] || 0);
    state.losses[last.loserId] = last.prevLossL ?? (state.losses[last.loserId] || 0);
    state.ties[last.winnerId] = last.prevTieW ?? Math.max(0, (state.ties[last.winnerId] || 1) - 1);
    state.ties[last.loserId] = last.prevTieL ?? Math.max(0, (state.ties[last.loserId] || 1) - 1);
    saveState();
    currentPair = [breedById.get(last.winnerId), breedById.get(last.loserId)];
    renderAll();
    return;
  }
  if (last.type === "dislike-both") {
    if (!state.dislikes || typeof state.dislikes !== "object") state.dislikes = {};
    state.elo[last.winnerId] = last.prevW;
    state.elo[last.loserId] = last.prevL;
    state.wins[last.winnerId] = last.prevWinsW ?? (state.wins[last.winnerId] || 0);
    state.wins[last.loserId] = last.prevWinsL ?? (state.wins[last.loserId] || 0);
    state.losses[last.winnerId] = last.prevLossW ?? Math.max(0, (state.losses[last.winnerId] || 1) - 1);
    state.losses[last.loserId] = last.prevLossL ?? Math.max(0, (state.losses[last.loserId] || 1) - 1);
    state.dislikes[last.winnerId] = last.prevDisW ?? Math.max(0, (state.dislikes[last.winnerId] || 1) - 1);
    state.dislikes[last.loserId] = last.prevDisL ?? Math.max(0, (state.dislikes[last.loserId] || 1) - 1);
    saveState();
    currentPair = [breedById.get(last.winnerId), breedById.get(last.loserId)];
    renderAll();
    return;
  }
  state.elo[last.winnerId] = last.prevW;
  state.elo[last.loserId] = last.prevL;
  state.wins[last.winnerId] = Math.max(0, (state.wins[last.winnerId] || 1) - 1);
  state.losses[last.loserId] = Math.max(0, (state.losses[last.loserId] || 1) - 1);
  saveState();
  currentPair = [breedById.get(last.winnerId), breedById.get(last.loserId)];
  renderAll();
}

// ==================== RENDERERS ====================
function renderHeaderStats() {
  const totalVotes = state.history.length;
  const ratedCount = breeds.filter(b => getVotes(b.id) > 0).length;
  document.getElementById("hdr-breed-count").textContent = String(breeds.length);
  document.getElementById("hdr-vote-pill").textContent = `${totalVotes} ${totalVotes === 1 ? "vote" : "votes"}`;
  document.getElementById("hdr-rated-pill").textContent = `${ratedCount}/${breeds.length} rated`;
  document.getElementById("undo-btn").disabled = state.history.length === 0;
}

function renderMatchup() {
  const pool = getMatchupPool();
  const ratedInPool = pool.filter(b => getVotes(b.id) > 0).length;
  document.getElementById("pool-status-text").textContent =
    `Pool: ${pool.length} breeds · ${ratedInPool} rated`;

  document.getElementById("bg-coat-btn").classList.toggle("active", state.backdrop === "coat");
  document.getElementById("bg-black-btn").classList.toggle("active", state.backdrop === "black");

  const auraSwitch = document.getElementById("aura-switch");
  if (auraSwitch) {
    auraSwitch.hidden = !(isFeatureOn("aura") && state.backdrop === "coat");
    renderCoatMixBar();
    renderStylePanel();
    auraSwitch.querySelectorAll("[data-aura]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.aura === (state.aura || "medium"));
    });
  }

  const sides = [
    { idx: 0, prefix: "left" },
    { idx: 1, prefix: "right" },
  ];

  for (const { idx, prefix } of sides) {
    const b = currentPair[idx];
    const card = document.getElementById(`card-${prefix}`);
    if (!b) {
      document.getElementById(`name-${prefix}`).textContent = "Need ≥2 breeds in pool";
      document.getElementById(`img-${prefix}`).removeAttribute("src");
      document.getElementById(`wc-${prefix}`).textContent = "—";
      document.getElementById(`elo-${prefix}`).textContent = "—";
      card.style.opacity = "0.5";
      continue;
    }
    card.style.opacity = "1";
    const stage = document.getElementById(`stage-${prefix}`);
    applyBackdrop(stage, b);

    const img = document.getElementById(`img-${prefix}`);
    img.src = b.image;
    img.alt = b.name;

    document.getElementById(`name-${prefix}`).textContent = b.name;
    const wcEl = document.getElementById(`wc-${prefix}`);
    wcEl.textContent = `${WEIGHT_LABELS[b.weightClass]} · ${b.weightMin}–${b.weightMax} lb`;
    wcEl.className = `wc-pill wc-${b.weightClass}`;

    const eloVal = Math.round(getElo(b.id));
    const v = getVotes(b.id);
    document.getElementById(`elo-${prefix}`).textContent = `Elo ${eloVal}${v ? ` (${v})` : ""}`;
  }

  // Mini leaderboard of top 6 in current pool
  const top6 = [...pool]
    .sort((a, b) => getElo(b.id) - getElo(a.id) || getVotes(b.id) - getVotes(a.id))
    .slice(0, 6);

  const grid = document.getElementById("mini-board-grid");
  grid.innerHTML = top6.map((b, i) => `
    <div class="mini-card" data-inspect="${b.id}">
      <div ${backdropAttrWith(b, "mini-thumb")}>
        <img src="${b.image}" alt="${b.name}" loading="lazy" />
      </div>
      <div class="mini-info">
        <div class="mini-rank">#${i + 1} · Elo ${Math.round(getElo(b.id))}</div>
        <div class="mini-name">${b.name}</div>
        <div class="mini-elo">${state.wins[b.id] || 0}W–${state.losses[b.id] || 0}L</div>
      </div>
    </div>
  `).join("");
}

function renderQualities(scored) {
  document.getElementById("blend-slider").value = String(state.blend);
  document.getElementById("blend-label").textContent =
    `${state.blend}% Appearance · ${100 - state.blend}% Qualities`;

  // Update hard-filter chip states
  document.querySelectorAll("#hard-filter-chips .chip-btn").forEach(btn => {
    btn.classList.toggle("active", Boolean(state.hardFilters[btn.dataset.filter]));
  });

  const filtered = scored.filter(b => {
    if (state.qWeight !== "all" && b.weightClass !== state.qWeight) return false;
    if (state.qGroup !== "all" && b.group !== state.qGroup) return false;
    if (state.hardFilters.lowShedding && b.shedding > 2) return false;
    if (state.hardFilters.apartment && b.apartmentFit < 4) return false;
    if (state.hardFilters.longLife && b.avgLifespan < 12) return false;
    if (state.hardFilters.trainable && b.trainability < 4) return false;
    if (state.hardFilters.family && (isFeatureOn("familyFriendly") ? (b.familyFriendly ?? 3) : b.friendliness) < 4) return false;
    if (state.hardFilters.quiet && b.barking > 2) return false;
    return true;
  }).sort((a, b) => b.overallScore - a.overallScore || b.elo - a.elo);

  document.getElementById("shortlist-count").textContent = String(filtered.length);

  const container = document.getElementById("shortlist-grid");
  if (filtered.length === 0) {
    container.innerHTML = `<p class="muted-note">No breeds match all active hard filters — try toggling one off!</p>`;
    return;
  }

  container.innerHTML = filtered.slice(0, 60).map((b, idx) => `
    <article class="short-card" data-inspect="${b.id}">
      <div ${backdropAttrWith(b, "short-stage")}>
        <img src="${b.image}" alt="${b.name}" loading="lazy" />
        <span class="score-badge">#${idx + 1} · ${b.overallScore}</span>
      </div>
      <div class="short-body">
        <h3 class="short-name">${b.name}</h3>
        <div class="short-sub">${b.group} · ${b.weightMin}–${b.weightMax} lb · ${b.lifespanMin}–${b.lifespanMax} yr</div>
        <div class="short-traits">
          <span class="meta-pill">Elo ${b.elo}</span>
          <span class="meta-pill">Qual ${b.qualityScore}%</span>
          <span class="meta-pill">Shed ${b.shedding}/5</span>
          <span class="meta-pill">Energy ${b.energy}/5</span>
        </div>
      </div>
    </article>
  `).join("");
}

// ==================== RADAR / WEB CHART ====================
function renderRadar(scored) {
  const scoredById = new Map(scored.map(b => [b.id, b]));
  if (state.radarIds.length !== 3 || state.radarIds.some(id => !scoredById.has(id))) {
    const top3 = [...scored].sort((a, b) => b.overallScore - a.overallScore).slice(0, 3);
    state.radarIds = top3.map(b => b.id);
  }

  const sortedAlpha = [...breeds].sort((a, b) => a.name.localeCompare(b.name));
  const optionsHtml = sortedAlpha.map(b => `<option value="${b.id}">${b.name}</option>`).join("");
  for (let i = 0; i < 3; i++) {
    const sel = document.getElementById(`radar-select-${i}`);
    if (sel.options.length !== sortedAlpha.length) sel.innerHTML = optionsHtml;
    sel.value = state.radarIds[i];
  }

  const axes = [
    { label: "Energy", fn: b => b.energy },
    { label: "Trainability", fn: b => b.trainability },
    { label: "Friendliness", fn: b => b.friendliness },
    { label: "Low Shedding", fn: b => 6 - b.shedding },
    { label: "Low Grooming", fn: b => 6 - b.grooming },
    { label: "Apartment Fit", fn: b => b.apartmentFit },
    { label: "Lifespan", fn: b => Math.max(1, Math.min(5, 1 + ((b.avgLifespan - 7) / 9) * 4)) },
  ];
  if (isFeatureOn("familyFriendly")) {
    axes.splice(3, 0, { label: "Family Friendly", short: ["Family", "Friendly"], fn: b => b.familyFriendly ?? 3 });
  }

  const radarSubtitle = document.getElementById("radar-subtitle");
  if (radarSubtitle) radarSubtitle.textContent = axes.length === 8
    ? "Compare up to 3 breeds across Energy, Trainability, Friendliness, Family Friendly, Low Shedding, Low Grooming, Apartment Fit & Lifespan"
    : "Compare up to 3 breeds across Energy, Trainability, Friendliness, Low Shedding, Low Grooming, Apartment Fit & Lifespan";
  const radarHeading = document.getElementById("radar-heading");
  if (radarHeading) radarHeading.textContent = `🕸️ ${axes.length}-Axis Breed Comparison Radar ("Web" Chart)`;
  const cx = 230, cy = 205, R = 140;
  const n = axes.length;
  const angle = i => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i, val) => {
    const r = (val / 5) * R;
    return [cx + r * Math.cos(angle(i)), cy + r * Math.sin(angle(i))];
  };

  let rings = "";
  for (let lvl = 1; lvl <= 5; lvl++) {
    const pts = axes.map((_, i) => pt(i, lvl).map(v => v.toFixed(1)).join(",")).join(" ");
    rings += `<polygon points="${pts}" fill="none" stroke="#2A3042" stroke-width="1" />`;
  }

  let spokes = "";
  let labels = "";
  axes.forEach((ax, i) => {
    const [x, y] = pt(i, 5);
    spokes += `<line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="#2A3042" stroke-width="1" />`;
    const [lx, ly] = pt(i, 5.85);
    const anchor = Math.abs(lx - cx) < 12 ? "middle" : (lx > cx ? "start" : "end");
    if (ax.short && anchor !== "middle") {
      // Two-line side label keeps long names like "Family Friendly" inside the chart edges.
      labels += `<text x="${lx.toFixed(1)}" y="${(ly - 3).toFixed(1)}" fill="#C5CCE0" font-size="11.5" font-weight="600" text-anchor="${anchor}"><tspan x="${lx.toFixed(1)}">${ax.short[0]}</tspan><tspan x="${lx.toFixed(1)}" dy="13">${ax.short[1]}</tspan></text>`;
    } else {
      labels += `<text x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}" fill="#C5CCE0" font-size="11.5" font-weight="600" text-anchor="${anchor}">${ax.label}</text>`;
    }
  });

  const colors = ["#F5A623", "#38D9C0", "#FF6B7A"];
  let polys = "";
  state.radarIds.forEach((id, idx) => {
    const b = scoredById.get(id);
    if (!b) return;
    const pts = axes.map((ax, i) => pt(i, ax.fn(b)).map(v => v.toFixed(1)).join(",")).join(" ");
    polys += `
      <polygon points="${pts}" fill="${colors[idx]}" fill-opacity="0.20" stroke="${colors[idx]}" stroke-width="2.4" />
      ${axes.map((ax, i) => {
        const [px, py] = pt(i, ax.fn(b));
        return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="${colors[idx]}" />`;
      }).join("")}
    `;
  });

  document.getElementById("radar-chart-wrap").innerHTML = `
    <svg viewBox="${axes.length === 8 ? "-16 -2 492 414" : "0 0 460 410"}" role="img" aria-label="${axes.length}-axis breed comparison radar chart">
      ${rings}
      ${spokes}
      ${polys}
      ${labels}
    </svg>
  `;
}

// ==================== TOP 15 BAR CHART ====================
function renderTop15(scored) {
  document.getElementById("bar-overall-btn").classList.toggle("active", state.barMode === "overall");
  document.getElementById("bar-elo-btn").classList.toggle("active", state.barMode === "elo");

  const key = state.barMode === "elo" ? "elo" : "overallScore";
  const top15 = [...scored].sort((a, b) => b[key] - a[key]).slice(0, 15);
  const maxVal = state.barMode === "elo" ? Math.max(1600, top15[0]?.elo || 1600) : 100;
  const minVal = state.barMode === "elo" ? Math.min(1400, top15[top15.length - 1]?.elo || 1400) : 0;

  document.getElementById("top15-chart").innerHTML = top15.map((b, i) => {
    const pct = Math.max(8, Math.round(((b[key] - minVal) / Math.max(1, maxVal - minVal)) * 100));
    return `
      <div class="bar-row" data-inspect="${b.id}">
        <span class="bar-label">${i + 1}. ${b.name}</span>
        <div class="bar-track"><div class="bar-fill" style="width: ${pct}%"></div></div>
        <span class="bar-val">${b[key]}</span>
      </div>
    `;
  }).join("");
}

// ==================== WEIGHT CLASS BREAKDOWN ====================
function renderWeightBreakdown(scored) {
  const order = ["toy-small", "medium", "large", "giant"];
  const html = order.map(wc => {
    const list = scored.filter(b => b.weightClass === wc);
    const avgOverall = list.length ? Math.round(list.reduce((s, b) => s + b.overallScore, 0) / list.length) : 0;
    const avgElo = list.length ? Math.round(list.reduce((s, b) => s + b.elo, 0) / list.length) : 1500;
    const topBreed = [...list].sort((a, b) => b.overallScore - a.overallScore)[0];
    return `
      <div class="wc-row">
        <div class="wc-row-top">
          <span><i class="dot wc-${wc}" style="margin-right:6px"></i>${WEIGHT_LABELS[wc]} (${list.length} breeds)</span>
          <span style="color:#FFD166">Avg ${avgOverall}</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${avgOverall}%; background:${WEIGHT_COLORS[wc]}"></div>
        </div>
        <div class="wc-row-sub">
          <span>Avg Elo: ${avgElo}</span>
          <span>Leader: ${topBreed ? topBreed.name : "—"}</span>
        </div>
      </div>
    `;
  }).join("");
  document.getElementById("wc-breakdown-chart").innerHTML = html;
}

// ==================== INTERACTIVE SCATTER PLOT ====================
function renderScatter(scored) {
  document.getElementById("scat-lw-btn").classList.toggle("active", state.scatterMode === "lifeWeight");
  document.getElementById("scat-es-btn").classList.toggle("active", state.scatterMode === "energyShed");

  const W = 720, H = 310, padL = 48, padR = 20, padT = 18, padB = 40;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const isLW = state.scatterMode === "lifeWeight";

  const xMin = isLW ? 0 : 0.6, xMax = isLW ? 190 : 5.4;
  const yMin = isLW ? 6 : 0.6, yMax = isLW ? 17 : 5.4;
  const xLabel = isLW ? "Average Weight (lbs)" : "Energy Level (1–5)";
  const yLabel = isLW ? "Average Lifespan (years)" : "Shedding Level (1–5)";

  const sx = v => padL + ((v - xMin) / (xMax - xMin)) * plotW;
  const sy = v => padT + plotH - ((v - yMin) / (yMax - yMin)) * plotH;

  // Deterministic tiny jitter for discrete 1-5 plot so overlapping breeds are visible
  const jitter = (id, salt) => {
    let h = salt;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 997;
    return ((h / 997) - 0.5) * 0.34;
  };

  let grid = "";
  const xTicks = isLW ? [0, 25, 55, 90, 130, 175] : [1, 2, 3, 4, 5];
  const yTicks = isLW ? [7, 9, 11, 13, 15, 17] : [1, 2, 3, 4, 5];

  for (const xt of xTicks) {
    const x = sx(xt).toFixed(1);
    grid += `<line x1="${x}" y1="${padT}" x2="${x}" y2="${padT + plotH}" stroke="#232838" stroke-dasharray="3,3" />`;
    grid += `<text x="${x}" y="${H - 22}" fill="#9BA3B4" font-size="10.5" text-anchor="middle">${xt}</text>`;
  }
  for (const yt of yTicks) {
    const y = sy(yt).toFixed(1);
    grid += `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="#232838" stroke-dasharray="3,3" />`;
    grid += `<text x="${padL - 8}" y="${(Number(y) + 3.5).toFixed(1)}" fill="#9BA3B4" font-size="10.5" text-anchor="end">${yt}</text>`;
  }

  const dots = scored.map(b => {
    const xv = isLW ? Math.min(185, b.avgWeight) : b.energy + jitter(b.id, 17);
    const yv = isLW ? b.avgLifespan : b.shedding + jitter(b.id, 53);
    const cx = sx(xv).toFixed(1);
    const cy = sy(yv).toFixed(1);
    const col = WEIGHT_COLORS[b.weightClass];
    return `<circle class="scat-dot" data-id="${b.id}" cx="${cx}" cy="${cy}" r="5" fill="${col}" fill-opacity="0.82" stroke="#0B0B0D" stroke-width="1" style="cursor:pointer" />`;
  }).join("");

  const wrap = document.getElementById("scatter-chart-wrap");
  const tooltip = document.getElementById("scatter-tooltip");
  wrap.querySelector("svg")?.remove();
  wrap.insertAdjacentHTML("afterbegin", `
    <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${yLabel} versus ${xLabel}">
      ${grid}
      <text x="${padL + plotW / 2}" y="${H - 4}" fill="#C5CCE0" font-size="11.5" font-weight="650" text-anchor="middle">${xLabel}</text>
      <text x="14" y="${padT + plotH / 2}" fill="#C5CCE0" font-size="11.5" font-weight="650" text-anchor="middle" transform="rotate(-90 14 ${padT + plotH / 2})">${yLabel}</text>
      ${dots}
    </svg>
  `);

  const scoredMap = new Map(scored.map(b => [b.id, b]));
  wrap.querySelectorAll(".scat-dot").forEach(dot => {
    const showTip = (ev) => {
      const b = scoredMap.get(dot.dataset.id);
      if (!b) return;
      tooltip.hidden = false;
      tooltip.innerHTML = `
        <strong>${b.name}</strong><br/>
        ${WEIGHT_LABELS[b.weightClass]} · ${b.avgWeight} lb · ${b.avgLifespan} yr<br/>
        Energy ${b.energy}/5 · Shed ${b.shedding}/5 · Overall ${b.overallScore}
      `;
      const rect = wrap.getBoundingClientRect();
      const x = Math.min(rect.width - 190, Math.max(8, ev.clientX - rect.left + 12));
      const y = Math.max(8, ev.clientY - rect.top - 58);
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
    };
    dot.addEventListener("mouseenter", showTip);
    dot.addEventListener("mousemove", showTip);
    dot.addEventListener("mouseleave", () => { tooltip.hidden = true; });
    dot.addEventListener("click", () => openBreedModal(dot.dataset.id));
  });
}

// ==================== FULL BREED TABLE ====================
function renderTable(scored) {
  const q = (document.getElementById("table-search").value || "").trim().toLowerCase();
  const ranked = [...scored]
    .sort((a, b) => b.overallScore - a.overallScore || b.elo - a.elo)
    .map((b, i) => ({ ...b, rank: i + 1 }));

  let rows = ranked;
  if (q) {
    rows = rows.filter(b =>
      b.name.toLowerCase().includes(q) ||
      b.group.toLowerCase().includes(q) ||
      b.temperament.toLowerCase().includes(q) ||
      b.origin.toLowerCase().includes(q)
    );
  }

  if (!isFeatureOn("familyFriendly") && state.tableSort.key === "familyFriendly") {
    state.tableSort = { key: "overallScore", dir: "desc" };
  }
  const { key, dir } = state.tableSort;
  const mult = dir === "asc" ? 1 : -1;
  rows.sort((a, b) => {
    if (typeof a[key] === "string") return a[key].localeCompare(b[key]) * mult;
    return (a[key] - b[key]) * mult;
  });

  document.getElementById("breed-table-body").innerHTML = rows.map(b => `
    <tr data-inspect="${b.id}">
      <td>#${b.rank}</td>
      <td>
        <div class="table-breed-cell">
          <img src="${b.image}" alt="" loading="lazy" ${backdropAttrWith(b, "table-thumb")} />
          <span>${b.name}</span>
        </div>
      </td>
      <td>${b.group}</td>
      <td>${b.weightMin}–${b.weightMax} lb</td>
      <td>${b.lifespanMin}–${b.lifespanMax} yr</td>
      <td>${b.elo}</td>
      <td>${b.qualityScore}%</td>
      ${isFeatureOn("familyFriendly") ? `<td class="ff-col">${b.familyFriendly ?? "–"}/5</td>` : ""}
      <td><strong style="color:#FFD166">${b.overallScore}</strong></td>
    </tr>
  `).join("");
}

// ==================== BREED PROFILE MODAL ====================
function openBreedModal(id) {
  const scored = computeAllScores();
  const b = scored.find(x => x.id === id);
  if (!b) return;
  activeModalBreedId = id;

  applyBackdrop(document.getElementById("modal-hero"), b);
  const img = document.getElementById("modal-img");
  img.src = b.image;
  img.alt = b.name;
  document.getElementById("modal-title").textContent = b.name;
  document.getElementById("modal-sub").textContent = `${b.group} Group · Origin: ${b.origin}`;
  document.getElementById("modal-overall-badge").textContent = `Score ${b.overallScore}`;

  document.getElementById("modal-pills").innerHTML = `
    <span class="wc-pill wc-${b.weightClass}">${WEIGHT_LABELS[b.weightClass]} (${b.weightMin}–${b.weightMax} lb)</span>
    <span class="meta-pill">Lifespan ${b.lifespanMin}–${b.lifespanMax} yr</span>
    <span class="meta-pill">Elo ${b.elo} (${b.wins}W–${b.losses}L)</span>
    <span class="meta-pill">Quality ${b.qualityScore}%</span>
  `;

  document.getElementById("modal-temperament").textContent = `Temperament: ${b.temperament}`;

  const stats = [
    ["Energy", b.energy],
    ["Trainability", b.trainability],
    ["Friendliness", b.friendliness],
    ["Shedding", b.shedding],
    ["Grooming", b.grooming],
    ["Barking", b.barking],
    ["Apartment Fit", b.apartmentFit],
  ];
  if (isFeatureOn("familyFriendly") && typeof b.familyFriendly === "number") {
    stats.push(["Family Friendly", b.familyFriendly]);
  }

  document.getElementById("modal-stats-grid").innerHTML = stats.map(([label, val]) => `
    <div class="stat-bar-item${label === "Family Friendly" ? " ff-stat" : ""}">
      <div class="stat-bar-head"><span>${label}</span><strong>${val}/5</strong></div>
      <div class="bar-track"><div class="bar-fill" style="width:${val * 20}%"></div></div>
    </div>
  `).join("");

  renderModalCoats(b);
  document.getElementById("breed-modal").hidden = false;
}

function closeBreedModal() {
  document.getElementById("breed-modal").hidden = true;
}

// ==================== MASTER RENDER ====================
function renderAll() {
  const scored = computeAllScores();
  renderHeaderStats();
  renderMatchup();
  renderQualities(scored);
  renderRadar(scored);
  renderTop15(scored);
  renderWeightBreakdown(scored);
  renderScatter(scored);
  renderTable(scored);
  renderBracket();
  renderLifestyle(scored);
  renderBackupShare();
}

// ==================== WIRING ====================
function buildQualitySliders() {
  const wrap = document.getElementById("quality-sliders");
  wrap.innerHTML = SLIDER_DEFS.map(def => `
    <div class="slider-row${def.key === "familyFriendly" ? " ff-slider-row" : ""}">
      <div class="slider-top">
        <label for="sl-${def.key}">${def.label}</label>
        <span class="slider-val" id="sl-val-${def.key}">${state.sliders[def.key]}/5</span>
      </div>
      <input type="range" id="sl-${def.key}" min="1" max="5" step="1" value="${state.sliders[def.key]}" />
      <div class="blend-ends"><span>${def.low}</span><span>${def.high}</span></div>
    </div>
  `).join("");

  for (const def of SLIDER_DEFS) {
    const el = document.getElementById(`sl-${def.key}`);
    el.addEventListener("input", () => {
      state.sliders[def.key] = Number(el.value);
      document.getElementById(`sl-val-${def.key}`).textContent = `${el.value}/5`;
      saveState();
      renderAll();
    });
  }
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".tab-panel").forEach(p => {
    p.classList.toggle("active", p.id === `tab-${tabName}`);
  });
}

function bindEvents() {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Matchup card clicks & keyboard accessibility
  document.getElementById("card-left").addEventListener("click", () => recordVote(0));
  document.getElementById("card-right").addEventListener("click", () => recordVote(1));
  document.getElementById("info-left").addEventListener("click", e => {
    e.stopPropagation();
    if (currentPair[0]) openBreedModal(currentPair[0].id);
  });
  document.getElementById("info-right").addEventListener("click", e => {
    e.stopPropagation();
    if (currentPair[1]) openBreedModal(currentPair[1].id);
  });

  document.getElementById("bg-coat-btn").addEventListener("click", () => {
    state.backdrop = "coat"; saveState(); renderAll();
  });
  document.getElementById("bg-black-btn").addEventListener("click", () => {
    state.backdrop = "black"; saveState(); renderAll();
  });
  document.querySelectorAll("#aura-switch [data-aura]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.aura = btn.dataset.aura; saveState(); renderAll();
    });
  });

  document.getElementById("pool-weight-select").value = state.poolWeight;
  document.getElementById("pool-group-select").value = state.poolGroup;
  document.getElementById("pool-weight-select").addEventListener("change", e => {
    state.poolWeight = e.target.value; saveState(); pickSmartPair(); renderAll();
  });
  document.getElementById("pool-group-select").addEventListener("change", e => {
    state.poolGroup = e.target.value; saveState(); pickSmartPair(); renderAll();
  });

  document.getElementById("undo-btn").addEventListener("click", undoLastVote);
  document.getElementById("skip-btn").addEventListener("click", () => { pickSmartPair(); renderMatchup(); });
  const dislikeBtn = document.getElementById("dislike-both-btn");
  if (dislikeBtn) dislikeBtn.addEventListener("click", dislikeBoth);
  const tieBtn = document.getElementById("tie-both-btn");
  if (tieBtn) tieBtn.addEventListener("click", tieBoth);

  // Reset confirmation modal
  const resetModal = document.getElementById("reset-modal");
  document.getElementById("reset-btn").addEventListener("click", () => { resetModal.hidden = false; });
  document.getElementById("reset-cancel-btn").addEventListener("click", () => { resetModal.hidden = true; });
  document.getElementById("reset-confirm-btn").addEventListener("click", () => {
    state.elo = {}; state.wins = {}; state.losses = {}; state.dislikes = {}; state.ties = {}; state.history = [];
    saveState(); resetModal.hidden = true; pickSmartPair(); renderAll();
  });

  // Tab 2: Owner Qualities
  document.getElementById("blend-slider").addEventListener("input", e => {
    state.blend = Number(e.target.value); saveState(); renderAll();
  });
  document.getElementById("q-weight-select").value = state.qWeight;
  document.getElementById("q-group-select").value = state.qGroup;
  document.getElementById("q-weight-select").addEventListener("change", e => {
    state.qWeight = e.target.value; saveState(); renderAll();
  });
  document.getElementById("q-group-select").addEventListener("change", e => {
    state.qGroup = e.target.value; saveState(); renderAll();
  });
  document.querySelectorAll("#hard-filter-chips .chip-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const k = btn.dataset.filter;
      state.hardFilters[k] = !state.hardFilters[k];
      saveState(); renderAll();
    });
  });
  document.getElementById("clear-qualities-btn").addEventListener("click", () => {
    state.qWeight = "all"; state.qGroup = "all"; state.blend = 50;
    state.hardFilters = structuredClone(DEFAULT_STATE.hardFilters);
    state.sliders = structuredClone(DEFAULT_STATE.sliders);
    document.getElementById("q-weight-select").value = "all";
    document.getElementById("q-group-select").value = "all";
    buildQualitySliders();
    saveState(); renderAll();
  });

  // Tab 3: Charts
  for (let i = 0; i < 3; i++) {
    document.getElementById(`radar-select-${i}`).addEventListener("change", e => {
      state.radarIds[i] = e.target.value; saveState(); renderRadar(computeAllScores());
    });
  }
  document.getElementById("compare-top3-btn").addEventListener("click", () => {
    const top3 = computeAllScores().sort((a, b) => b.overallScore - a.overallScore).slice(0, 3);
    state.radarIds = top3.map(b => b.id);
    saveState(); renderRadar(computeAllScores());
  });
  document.getElementById("bar-overall-btn").addEventListener("click", () => {
    state.barMode = "overall"; saveState(); renderTop15(computeAllScores());
  });
  document.getElementById("bar-elo-btn").addEventListener("click", () => {
    state.barMode = "elo"; saveState(); renderTop15(computeAllScores());
  });
  document.getElementById("scat-lw-btn").addEventListener("click", () => {
    state.scatterMode = "lifeWeight"; saveState(); renderScatter(computeAllScores());
  });
  document.getElementById("scat-es-btn").addEventListener("click", () => {
    state.scatterMode = "energyShed"; saveState(); renderScatter(computeAllScores());
  });
  document.getElementById("table-search").addEventListener("input", () => renderTable(computeAllScores()));
  document.querySelectorAll("#breed-table th[data-sort]").forEach(th => {
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      if (state.tableSort.key === k) {
        state.tableSort.dir = state.tableSort.dir === "desc" ? "asc" : "desc";
      } else {
        state.tableSort = { key: k, dir: k === "name" || k === "group" || k === "rank" ? "asc" : "desc" };
      }
      saveState(); renderTable(computeAllScores());
    });
  });

  // Delegated inspect click across mini-board, shortlist, bar chart, and table
  document.body.addEventListener("click", e => {
    const target = e.target.closest("[data-inspect]");
    if (target) openBreedModal(target.dataset.inspect);
  });

  // Profile modal buttons
  document.getElementById("modal-close-btn").addEventListener("click", closeBreedModal);
  document.getElementById("modal-done-btn").addEventListener("click", closeBreedModal);
  document.getElementById("breed-modal").addEventListener("click", e => {
    if (e.target.id === "breed-modal") closeBreedModal();
  });
  document.getElementById("modal-radar-btn").addEventListener("click", () => {
    if (activeModalBreedId) {
      state.radarIds = [activeModalBreedId, state.radarIds[0], state.radarIds[1]].filter(Boolean).slice(0, 3);
      saveState();
      closeBreedModal();
      switchTab("charts");
      renderAll();
    }
  });

  // Keyboard shortcuts for rapid Elo ranking
  document.addEventListener("keydown", e => {
    if (e.target.matches("input, select, textarea")) return;
    if (!document.getElementById("breed-modal").hidden) {
      if (e.key === "Escape") closeBreedModal();
      return;
    }
    if (!document.getElementById("tab-matchup").classList.contains("active")) return;
    if (isFeatureOn("bracket") && arenaMode === "bracket") {
      const playing = bracket && !bracket.champion && !bracketForceSetup;
      if (playing && (e.key === "ArrowLeft" || e.key === "1")) { e.preventDefault(); advanceBracket(0); }
      else if (playing && (e.key === "ArrowRight" || e.key === "2")) { e.preventDefault(); advanceBracket(1); }
      return;
    }
    if (e.key === "ArrowLeft" || e.key === "1") { e.preventDefault(); recordVote(0); }
    else if (e.key === "ArrowRight" || e.key === "2") { e.preventDefault(); recordVote(1); }
    else if (e.key === "s" || e.key === "S" || e.key === "ArrowDown") { e.preventDefault(); pickSmartPair(); renderMatchup(); }
    else if (e.key === "z" || e.key === "Z" || e.key === "Backspace") { e.preventDefault(); undoLastVote(); }
    else if ((e.key === "d" || e.key === "D") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); dislikeBoth(); }
    else if ((e.key === "t" || e.key === "T") && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); tieBoth(); }
  });
}


// ==================== BEST IN SHOW KNOCKOUT BRACKET ====================
FEATURE_REGISTRY.push({
  id: "bracket",
  title: "Best in Show Knockout Bracket Mode",
  desc: "Adds a Knockout Bracket mode to the Appearance tab: 8 or 16 breeds battle head-to-head through elimination rounds to crown a Best in Show champion.",
});

const BRACKET_KEY = "dog_breed_ranker_bracket_v1";
let arenaMode = "elo";
let bracketSetup = { size: 8, source: "top", weight: "medium" };
let bracket = loadBracket();
let bracketShowTree = false;
let bracketAnimating = false;

function loadBracket() {
  try {
    const raw = localStorage.getItem(BRACKET_KEY);
    const b = raw ? JSON.parse(raw) : null;
    return b && Array.isArray(b.rounds) ? b : null;
  } catch {
    return null;
  }
}
function saveBracket() {
  try {
    if (bracket) localStorage.setItem(BRACKET_KEY, JSON.stringify(bracket));
    else localStorage.removeItem(BRACKET_KEY);
  } catch {}
}

function bracketRoundName(teamsInRound, size) {
  if (teamsInRound === 2) return "Final";
  if (teamsInRound === 4) return "Semifinals";
  if (teamsInRound === 8) return "Quarterfinals";
  if (teamsInRound === 16) return "Round of 16";
  return "Round of " + teamsInRound;
}

function shuffleArr(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function bracketContenders() {
  const n = bracketSetup.size;
  let pool;
  if (bracketSetup.source === "top") {
    pool = [...breeds].sort((a, b) => getElo(b.id) - getElo(a.id) || getVotes(b.id) - getVotes(a.id)).slice(0, n);
    // Seeded bracket: 1 vs n, etc. Shuffle positions a little by pairing seeds.
    const seeds = pool.map(b => b.id);
    const order = n === 8 ? [0, 7, 3, 4, 1, 6, 2, 5] : [0, 15, 7, 8, 3, 12, 4, 11, 1, 14, 6, 9, 2, 13, 5, 10];
    return { ids: order.map(i => seeds[i]), seeds };
  }
  if (bracketSetup.source === "weight") {
    pool = breeds.filter(b => b.weightClass === bracketSetup.weight);
  } else {
    pool = getMatchupPool();
  }
  const pick = shuffleArr(pool).slice(0, n);
  return { ids: pick.map(b => b.id), seeds: null, short: pool.length < n };
}

function startBracket() {
  const c = bracketContenders();
  if (c.ids.length < bracketSetup.size) {
    document.getElementById("bracket-setup-note").textContent =
      "Only " + c.ids.length + " breeds available here — need " + bracketSetup.size + ". Try a smaller bracket or a wider filter.";
    return;
  }
  const first = [];
  for (let i = 0; i < c.ids.length; i += 2) first.push({ a: c.ids[i], b: c.ids[i + 1], winner: null });
  bracket = {
    size: bracketSetup.size,
    source: bracketSetup.source,
    weight: bracketSetup.weight,
    seeds: c.seeds,
    rounds: [first],
    round: 0,
    match: 0,
    champion: null,
  };
  bracketShowTree = false;
  saveBracket();
  renderBracket();
}

function bracketSeedOf(id) {
  if (!bracket || !bracket.seeds) return null;
  const i = bracket.seeds.indexOf(id);
  return i >= 0 ? i + 1 : null;
}

function advanceBracket(side) {
  if (!bracket || bracket.champion || bracketAnimating) return;
  const m = bracket.rounds[bracket.round][bracket.match];
  if (!m) return;
  m.winner = side === 0 ? m.a : m.b;
  const finish = () => {
    const cur = bracket.rounds[bracket.round];
    bracket.match += 1;
    if (bracket.match >= cur.length) {
      if (cur.length === 1) {
        bracket.champion = cur[0].winner;
      } else {
        const next = [];
        for (let i = 0; i < cur.length; i += 2) next.push({ a: cur[i].winner, b: cur[i + 1].winner, winner: null });
        bracket.rounds.push(next);
        bracket.round += 1;
        bracket.match = 0;
      }
    }
    saveBracket();
    renderBracket();
  };
  if (isFeatureOn("aura")) {
    bracketAnimating = true;
    const card = document.getElementById(side === 0 ? "bcard-left" : "bcard-right");
    const paw = document.getElementById(side === 0 ? "bpaw-left" : "bpaw-right");
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.classList.add("picked-snappy");
    if (paw) paw.classList.add("show");
    setTimeout(() => {
      card.classList.remove("picked-snappy");
      if (paw) paw.classList.remove("show");
      bracketAnimating = false;
      finish();
    }, reduceMotion ? 60 : 180);
  } else {
    finish();
  }
}

function fillBracketSide(prefix, id) {
  const b = breedById.get(id);
  const card = document.getElementById("bcard-" + prefix);
  if (!b) { card.style.opacity = "0.5"; return; }
  card.style.opacity = "1";
  applyBackdrop(document.getElementById("bstage-" + prefix), b);
  const img = document.getElementById("bimg-" + prefix);
  img.src = b.image;
  img.alt = b.name;
  document.getElementById("bname-" + prefix).textContent = b.name;
  const wcEl = document.getElementById("bwc-" + prefix);
  wcEl.textContent = WEIGHT_LABELS[b.weightClass] + " · " + b.weightMin + "–" + b.weightMax + " lb";
  wcEl.className = "wc-pill wc-" + b.weightClass;
  document.getElementById("belo-" + prefix).textContent = "Elo " + Math.round(getElo(b.id));
  const seed = bracketSeedOf(id);
  const seedEl = document.getElementById("bseed-" + prefix);
  seedEl.hidden = seed === null;
  seedEl.textContent = seed === null ? "" : "Seed #" + seed;
}

function renderBracketTree() {
  const wrap = document.getElementById("bracket-tree-wrap");
  wrap.hidden = !(bracket && bracketShowTree);
  if (wrap.hidden) return;
  const cols = [];
  const totalRounds = Math.log2(bracket.size);
  for (let r = 0; r < totalRounds; r++) {
    const matches = bracket.rounds[r] || [];
    const count = bracket.size / Math.pow(2, r + 1);
    const teamsIn = bracket.size / Math.pow(2, r);
    let html = '<div class="btree-col"><div class="btree-head">' + bracketRoundName(teamsIn) + '</div>';
    for (let i = 0; i < count; i++) {
      const m = matches[i];
      html += '<div class="btree-match">';
      for (const key of ["a", "b"]) {
        const id = m ? m[key] : null;
        const b = id ? breedById.get(id) : null;
        const won = m && m.winner && m.winner === id;
        const lost = m && m.winner && m.winner !== id;
        html += '<div class="btree-team' + (won ? " won" : "") + (lost ? " lost" : "") + '">' +
          (b ? '<img src="' + b.image + '" alt="" loading="lazy" ' + backdropAttr(b) + ' /><span>' + b.name + '</span>' + (won ? '<i>🐾</i>' : '') : '<span class="muted-note">TBD</span>') +
          '</div>';
      }
      html += '</div>';
    }
    html += '</div>';
    cols.push(html);
  }
  const champ = bracket.champion ? breedById.get(bracket.champion) : null;
  cols.push('<div class="btree-col"><div class="btree-head">Champion</div><div class="btree-match champ">' +
    (champ ? '<div class="btree-team won"><img src="' + champ.image + '" alt="" loading="lazy" ' + backdropAttr(champ) + ' /><span>👑 ' + champ.name + '</span></div>' : '<div class="btree-team"><span class="muted-note">TBD</span></div>') +
    '</div></div>');
  document.getElementById("bracket-tree").innerHTML = cols.join("");
}

function renderBracket() {
  const on = isFeatureOn("bracket");
  const row = document.getElementById("arena-mode-row");
  if (!row) return;
  row.hidden = !on;
  if (!on) arenaMode = "elo";
  const inBracket = on && arenaMode === "bracket";

  document.getElementById("mode-elo-btn").classList.toggle("active", !inBracket);
  document.getElementById("mode-bracket-btn").classList.toggle("active", inBracket);
  document.getElementById("bracket-panel").hidden = !inBracket;

  // Elo arena pieces
  const eloPieces = [
    document.querySelector("#tab-matchup .arena-toolbar .filters-group"),
    document.querySelector("#tab-matchup .matchup-meta"),
    document.getElementById("matchup-grid"),
    document.getElementById("undo-btn"),
    document.getElementById("skip-btn"),
  ];
  eloPieces.forEach(el => { if (el) el.classList.toggle("bracket-hidden", inBracket); });

  if (!inBracket) return;

  const playing = bracket && !bracket.champion;
  const done = bracket && bracket.champion;
  const showSetup = !bracket || bracketForceSetup;
  document.getElementById("bracket-setup").hidden = !showSetup;
  document.getElementById("bracket-play").hidden = !(playing && !showSetup);
  document.getElementById("bracket-champion").hidden = !(done && !showSetup);

  // setup controls state
  document.querySelectorAll("[data-bsize]").forEach(b => b.classList.toggle("active", Number(b.dataset.bsize) === bracketSetup.size));
  document.querySelectorAll("[data-bsource]").forEach(b => b.classList.toggle("active", b.dataset.bsource === bracketSetup.source));
  document.getElementById("bracket-wc-opt").hidden = bracketSetup.source !== "weight";
  document.getElementById("bracket-wc-select").value = bracketSetup.weight;
  document.getElementById("bracket-resume-btn").hidden = !bracket;
  document.getElementById("bracket-resume-btn").textContent = bracket && bracket.champion ? "🏆 View Last Champion" : "▶ Resume Current Bracket";
  if (showSetup) {
    const note = document.getElementById("bracket-setup-note");
    if (bracketSetup.source === "random") note.textContent = "Draws from the current Appearance pool filters (weight class & AKC group above).";
    else if (bracketSetup.source === "top") note.textContent = "Your " + bracketSetup.size + " highest Appearance-Elo breeds, seeded #1 vs #" + bracketSetup.size + ".";
    else note.textContent = "Random " + bracketSetup.size + " breeds from the " + WEIGHT_LABELS[bracketSetup.weight] + " weight class.";
  }

  if (playing && !showSetup) {
    const roundMatches = bracket.rounds[bracket.round];
    const m = roundMatches[bracket.match];
    const teamsIn = roundMatches.length * 2;
    document.getElementById("bracket-round-label").textContent =
      bracketRoundName(teamsIn) + " · Match " + (bracket.match + 1) + " of " + roundMatches.length;
    fillBracketSide("left", m.a);
    fillBracketSide("right", m.b);
  }

  if (done && !showSetup) {
    const b = breedById.get(bracket.champion);
    if (b) {
      applyBackdrop(document.getElementById("champion-photo"), b);
      const img = document.getElementById("champion-img");
      img.src = b.image; img.alt = b.name;
      document.getElementById("champion-name").textContent = b.name;
      document.getElementById("champion-pills").innerHTML =
        '<span class="wc-pill wc-' + b.weightClass + '">' + WEIGHT_LABELS[b.weightClass] + ' · ' + b.weightMin + '–' + b.weightMax + ' lb</span>' +
        '<span class="meta-pill">' + b.group + ' Group</span>' +
        '<span class="meta-pill">Elo ' + Math.round(getElo(b.id)) + '</span>' +
        '<span class="meta-pill">' + bracket.size + '-breed bracket</span>';
    }
  }
  renderBracketTree();
}
let bracketForceSetup = false;

function bindBracket() {
  document.getElementById("mode-elo-btn").addEventListener("click", () => { arenaMode = "elo"; renderBracket(); });
  document.getElementById("mode-bracket-btn").addEventListener("click", () => {
    arenaMode = "bracket";
    bracketForceSetup = !bracket;
    renderBracket();
  });
  document.querySelectorAll("[data-bsize]").forEach(b => b.addEventListener("click", () => { bracketSetup.size = Number(b.dataset.bsize); renderBracket(); }));
  document.querySelectorAll("[data-bsource]").forEach(b => b.addEventListener("click", () => { bracketSetup.source = b.dataset.bsource; renderBracket(); }));
  document.getElementById("bracket-wc-select").addEventListener("change", e => { bracketSetup.weight = e.target.value; renderBracket(); });
  document.getElementById("bracket-start-btn").addEventListener("click", () => { bracketForceSetup = false; startBracket(); });
  document.getElementById("bracket-resume-btn").addEventListener("click", () => { bracketForceSetup = false; renderBracket(); });
  document.getElementById("bcard-left").addEventListener("click", () => advanceBracket(0));
  document.getElementById("bcard-right").addEventListener("click", () => advanceBracket(1));
  for (const id of ["bcard-left", "bcard-right"]) {
    document.getElementById(id).addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); advanceBracket(id === "bcard-left" ? 0 : 1); }
    });
  }
  const newBracket = () => { bracketForceSetup = true; bracketShowTree = false; renderBracket(); };
  document.getElementById("bracket-new-btn").addEventListener("click", newBracket);
  document.getElementById("champion-new-btn").addEventListener("click", newBracket);
  const toggleTree = () => { bracketShowTree = !bracketShowTree; renderBracket(); };
  document.getElementById("bracket-tree-toggle-btn").addEventListener("click", toggleTree);
  document.getElementById("champion-tree-btn").addEventListener("click", toggleTree);
  document.getElementById("bracket-tree-close-btn").addEventListener("click", () => { bracketShowTree = false; renderBracket(); });
  document.getElementById("champion-inspect-btn").addEventListener("click", () => { if (bracket && bracket.champion) openBreedModal(bracket.champion); });
}


// ==================== LIFESTYLE PRESETS & HIDDEN GEMS ====================
FEATURE_REGISTRY.push({
  id: "lifestyle",
  title: "Lifestyle Presets & Hidden Gems You Might Love",
  desc: "Adds one-tap lifestyle preset chips on the Owner Qualities tab and a Hidden Gems strip of unrated breeds whose traits match your favorites.",
});

const LIFESTYLE_PRESETS = {
  couch: { label: "Couch Potato", weight: "all", sliders: { shedding: 3, energy: 1, trainability: 3, friendliness: 4, familyFriendly: 3, grooming: 2, barking: 2, apartmentFit: 5, lifespan: 4 }, hard: { quiet: true, apartment: true } },
  trail: { label: "Trail Buddy", weight: "all", sliders: { shedding: 4, energy: 5, trainability: 5, friendliness: 3, familyFriendly: 2, grooming: 2, barking: 3, apartmentFit: 1, lifespan: 4 }, hard: { trainable: true } },
  apartment: { label: "Apartment Low-Shed", weight: "toy-small", sliders: { shedding: 1, energy: 2, trainability: 4, friendliness: 4, familyFriendly: 3, grooming: 4, barking: 2, apartmentFit: 5, lifespan: 4 }, hard: { lowShedding: true, apartment: true } },
  giant: { label: "Gentle Giant", weight: "giant", sliders: { shedding: 4, energy: 2, trainability: 4, friendliness: 5, familyFriendly: 5, grooming: 3, barking: 3, apartmentFit: 2, lifespan: 2 }, hard: { family: true } },
  family: { label: "Family All-Star", weight: "all", sliders: { shedding: 3, energy: 3, trainability: 5, friendliness: 5, familyFriendly: 5, grooming: 3, barking: 3, apartmentFit: 3, lifespan: 4 }, hard: { family: true, trainable: true } },
};
let activePreset = null;

function applyLifestylePreset(key) {
  const p = LIFESTYLE_PRESETS[key];
  if (!p) return;
  state.sliders = { ...state.sliders, ...p.sliders };
  state.hardFilters = { ...structuredClone(DEFAULT_STATE.hardFilters), ...p.hard };
  state.qWeight = p.weight;
  const sel = document.getElementById("q-weight-select");
  if (sel) sel.value = p.weight;
  activePreset = key;
  syncSliderInputs();
  const note = document.getElementById("lifestyle-note");
  if (note) note.textContent = p.label + " preset applied — tweak any slider to make it your own.";
  saveState();
  renderAll();
}

function syncSliderInputs() {
  for (const def of SLIDER_DEFS) {
    const el = document.getElementById("sl-" + def.key);
    if (el) el.value = String(state.sliders[def.key]);
    const v = document.getElementById("sl-val-" + def.key);
    if (v) v.textContent = state.sliders[def.key] + "/5";
  }
}

function resetSlidersOnly() {
  state.sliders = structuredClone(DEFAULT_STATE.sliders);
  activePreset = null;
  syncSliderInputs();
  const note = document.getElementById("lifestyle-note");
  if (note) note.textContent = "Sliders reset to defaults. Tap a preset to set the sliders and hard filters in one go.";
  saveState();
  renderAll();
}

const GEM_TRAITS = ["energy", "trainability", "friendliness", "shedding", "grooming", "barking", "apartmentFit"];

function traitVectorFromBreed(b) {
  const v = GEM_TRAITS.map(k => (b[k] - 1) / 4);
  v.push(Math.max(0, Math.min(1, (b.avgLifespan - 7) / 9)));
  v.push((b.avgWeight - 2) / 160);
  return v;
}

function traitVectorFromSliders(s) {
  // Map preferences to a "target" trait profile
  return [
    (s.energy - 1) / 4,
    0.5 + (s.trainability - 1) / 8,
    0.5 + (s.friendliness - 1) / 8,
    (s.shedding - 1) / 4,
    (s.grooming - 1) / 4,
    (s.barking - 1) / 4,
    0.5 + (s.apartmentFit - 1) / 8,
    0.4 + (s.lifespan - 1) / 6.5,
    0.3,
  ];
}

function computeHiddenGems(scored) {
  const rated = scored.filter(b => b.votes > 0).sort((a, b) => b.elo - a.elo);
  let target;
  let basis;
  if (rated.length >= 3) {
    const favs = rated.slice(0, Math.min(5, rated.length));
    const vecs = favs.map(traitVectorFromBreed);
    target = vecs[0].map((_, i) => vecs.reduce((sum, v) => sum + v[i], 0) / vecs.length);
    basis = "Based on the traits of your top " + favs.length + " Appearance favorites";
  } else {
    target = traitVectorFromSliders(state.sliders);
    basis = "Based on your current Owner Qualities sliders (rank 3+ breeds to personalize from your favorites)";
  }
  const weights = [1, 1, 1, 1.1, 0.8, 0.8, 1, 0.7, 0.9];
  const gems = scored
    .filter(b => b.votes === 0)
    .map(b => {
      const v = traitVectorFromBreed(b);
      const dist = Math.sqrt(v.reduce((sum, x, i) => sum + weights[i] * (x - target[i]) ** 2, 0));
      return { ...b, similarity: Math.max(0, Math.round((1 - dist / Math.sqrt(weights.reduce((a, w) => a + w, 0))) * 100)) };
    })
    .sort((a, b) => b.similarity - a.similarity || b.qualityScore - a.qualityScore)
    .slice(0, 6);
  return { gems, basis };
}

function renderLifestyle(scored) {
  const block = document.getElementById("lifestyle-block");
  const gemsSection = document.getElementById("hidden-gems");
  if (!block || !gemsSection) return;
  const on = isFeatureOn("lifestyle");
  block.hidden = !on;
  gemsSection.hidden = !on;
  document.querySelectorAll("#lifestyle-presets [data-preset]").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.preset === activePreset);
  });
  if (!on) return;

  const { gems, basis } = computeHiddenGems(scored);
  document.getElementById("hidden-gems-note").textContent = basis + " · only breeds you haven't ranked yet";
  const strip = document.getElementById("gems-strip");
  if (!gems.length) {
    strip.innerHTML = '<p class="muted-note">You have ranked every breed — no hidden gems left to discover! 🐾</p>';
    return;
  }
  strip.innerHTML = gems.map(b =>
    '<article class="gem-card">' +
      '<div ' + backdropAttrWith(b, "gem-stage") + ' data-inspect="' + b.id + '">' +
        '<img src="' + b.image + '" alt="' + b.name + '" loading="lazy" />' +
        '<span class="score-badge">💎 ' + b.similarity + '% match</span>' +
      '</div>' +
      '<div class="gem-body">' +
        '<h3 class="short-name">' + b.name + '</h3>' +
        '<div class="short-sub">' + WEIGHT_LABELS[b.weightClass] + ' · ' + b.group + '</div>' +
        '<div class="gem-actions">' +
          '<button type="button" class="ghost-btn small" data-inspect="' + b.id + '">ⓘ Inspect</button>' +
          '<button type="button" class="primary-btn small" data-gem-matchup="' + b.id + '">⚔️ Matchup Now</button>' +
        '</div>' +
      '</div>' +
    '</article>'
  ).join("");
}

function matchupGemNow(id) {
  const gem = breedById.get(id);
  if (!gem) return;
  // Make sure the gem is in the Appearance pool
  if (state.poolWeight !== "all" && state.poolWeight !== gem.weightClass) state.poolWeight = "all";
  if (state.poolGroup !== "all" && state.poolGroup !== gem.group) state.poolGroup = "all";
  document.getElementById("pool-weight-select").value = state.poolWeight;
  document.getElementById("pool-group-select").value = state.poolGroup;
  const pool = getMatchupPool().filter(b => b.id !== gem.id);
  // Opponent: closest Elo among the pool (prefer a rated breed so the gem gets calibrated)
  pool.sort((a, b) => (Math.abs(getElo(a.id) - getElo(gem.id)) - getVotes(a.id) * 4) - (Math.abs(getElo(b.id) - getElo(gem.id)) - getVotes(b.id) * 4));
  const opp = pool[0] || null;
  currentPair = Math.random() < 0.5 ? [gem, opp] : [opp, gem];
  lastPairKey = opp ? [gem.id, opp.id].sort().join("|") : "";
  arenaMode = "elo";
  saveState();
  switchTab("matchup");
  renderAll();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function bindLifestyle() {
  document.querySelectorAll("#lifestyle-presets [data-preset]").forEach(btn => {
    btn.addEventListener("click", () => applyLifestylePreset(btn.dataset.preset));
  });
  document.getElementById("reset-sliders-btn").addEventListener("click", resetSlidersOnly);
  document.getElementById("gems-strip").addEventListener("click", e => {
    const t = e.target.closest("[data-gem-matchup]");
    if (t) { e.stopPropagation(); matchupGemNow(t.dataset.gemMatchup); }
  });
  // Moving a slider by hand clears the preset highlight
  for (const def of SLIDER_DEFS) {
    const el = document.getElementById("sl-" + def.key);
    if (el) el.addEventListener("input", () => { activePreset = null; });
  }
}


// ==================== BACKUP (EXPORT/IMPORT) & TOP 5 PACK CARD ====================
FEATURE_REGISTRY.push({
  id: "backup",
  title: "Cross-Device Backup & Shareable My Top 5 Pack Card",
  desc: "Adds Export/Import Backup (JSON) to move rankings between devices, plus a downloadable My Top 5 Dog Pack PNG card, on the Data & Radar tab.",
});

function exportBackup() {
  const payload = {
    app: "dog-breed-ranker",
    version: 2,
    exportedAt: new Date().toISOString(),
    state: state,
    featureFlags: featureFlags,
    bracket: bracket,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "dog-breed-ranker-backup.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  document.getElementById("backup-status").textContent = "Backup downloaded as dog-breed-ranker-backup.json 🐾";
}

function isPlainObject(x) {
  return x && typeof x === "object" && !Array.isArray(x);
}

function importBackupFile(file) {
  const status = document.getElementById("backup-status");
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      const incoming = isPlainObject(parsed) && isPlainObject(parsed.state) ? parsed.state : parsed;
      if (!isPlainObject(incoming) || !(isPlainObject(incoming.elo) || Array.isArray(incoming.history))) {
        throw new Error("This doesn't look like a Dog Breed Ranker backup.");
      }
      // Keep only known breeds' ids to avoid corrupt data
      const cleanMap = obj => {
        const out = {};
        if (isPlainObject(obj)) for (const [k, v] of Object.entries(obj)) if (breedById.has(k) && typeof v === "number" && isFinite(v)) out[k] = v;
        return out;
      };
      const merged = {
        ...structuredClone(DEFAULT_STATE),
        ...incoming,
        elo: cleanMap(incoming.elo),
        wins: cleanMap(incoming.wins),
        losses: cleanMap(incoming.losses),
        dislikes: cleanMap(incoming.dislikes),
        ties: cleanMap(incoming.ties),
        history: Array.isArray(incoming.history) ? incoming.history.filter(h => h && breedById.has(h.winnerId) && breedById.has(h.loserId)) : [],
        hardFilters: { ...DEFAULT_STATE.hardFilters, ...(isPlainObject(incoming.hardFilters) ? incoming.hardFilters : {}) },
        sliders: { ...DEFAULT_STATE.sliders, ...(isPlainObject(incoming.sliders) ? incoming.sliders : {}) },
        tableSort: { ...DEFAULT_STATE.tableSort, ...(isPlainObject(incoming.tableSort) ? incoming.tableSort : {}) },
        radarIds: Array.isArray(incoming.radarIds) ? incoming.radarIds.filter(id => breedById.has(id)).slice(0, 3) : [],
      };
      state = sanitizeBackdropSettings(merged);
      saveState();
      if (isPlainObject(parsed.featureFlags)) {
        featureFlags = parsed.featureFlags;
        saveFeatureFlags();
      }
      if (isPlainObject(parsed.bracket) && Array.isArray(parsed.bracket.rounds)) {
        bracket = parsed.bracket;
        saveBracket();
      }
      document.getElementById("pool-weight-select").value = state.poolWeight;
      document.getElementById("pool-group-select").value = state.poolGroup;
      document.getElementById("q-weight-select").value = state.qWeight;
      document.getElementById("q-group-select").value = state.qGroup;
      syncSliderInputs();
      applyFeatureFlags();
      pickSmartPair();
      renderAll();
      const votes = state.history.length;
      status.textContent = "Backup restored: " + votes + " votes across " + breeds.filter(b => getVotes(b.id) > 0).length + " rated breeds. 🐶";
    } catch (err) {
      status.textContent = "Import failed: " + err.message;
    }
  };
  reader.onerror = () => { status.textContent = "Import failed: could not read the file."; };
  reader.readAsText(file);
}

function loadImageEl(src) {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function makeTop5Card() {
  const status = document.getElementById("top5-status");
  status.textContent = "Painting your pack… 🎨";
  const scored = computeAllScores();
  const anyRated = scored.some(b => b.votes > 0);
  const top5 = [...scored]
    .sort((a, b) => (anyRated ? (b.elo - a.elo) : (b.overallScore - a.overallScore)) || b.overallScore - a.overallScore)
    .slice(0, 5);
  const imgs = await Promise.all(top5.map(b => loadImageEl(b.image)));

  const W = 1080, H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");

  // Background
  ctx.fillStyle = "#0B0B0D";
  ctx.fillRect(0, 0, W, H);
  const bg = ctx.createRadialGradient(W / 2, 120, 40, W / 2, 400, 900);
  bg.addColorStop(0, "#2a2114");
  bg.addColorStop(1, "#0B0B0D");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Title
  ctx.textAlign = "center";
  ctx.fillStyle = "#FFD166";
  ctx.font = "800 72px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText("🐾 My Top 5 Dog Pack 🐾", W / 2, 120);
  ctx.fillStyle = "#9BA3B4";
  ctx.font = "500 30px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText(anyRated ? "Ranked by my Appearance Elo picks · Dog Breed Ranker" : "Ranked by Overall score (no Appearance votes yet) · Dog Breed Ranker", W / 2, 170);

  const rowH = 200, gap = 18, top = 215, x = 60, w = W - 120;
  const medals = ["#FFD166", "#D6DCE8", "#E0A46B", "#9BA3B4", "#9BA3B4"];
  top5.forEach((b, i) => {
    const y = top + i * (rowH + gap);
    // Row background tinted with the breed's coat color (kept dark)
    const coat = b.backdropColor || "#1c1f29";
    const rg = ctx.createLinearGradient(x, y, x + w, y);
    rg.addColorStop(0, state.backdrop === "black" ? "#101014" : coat);
    rg.addColorStop(1, "#14161D");
    roundRectPath(ctx, x, y, w, rowH, 26);
    ctx.fillStyle = rg;
    ctx.fill();
    ctx.lineWidth = i === 0 ? 4 : 2;
    ctx.strokeStyle = i === 0 ? "rgba(255, 209, 102, 0.85)" : "rgba(255, 255, 255, 0.10)";
    ctx.stroke();

    // Photo
    const px = x + 110, py = y + 16, pw = 250, ph = rowH - 32;
    const img = imgs[i];
    if (img) {
      const scale = Math.min(pw / img.width, ph / img.height);
      const dw = img.width * scale, dh = img.height * scale;
      ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
    }

    // Rank badge
    ctx.beginPath();
    ctx.arc(x + 58, y + rowH / 2, 40, 0, Math.PI * 2);
    ctx.fillStyle = "#0B0B0D";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = medals[i];
    ctx.stroke();
    ctx.fillStyle = medals[i];
    ctx.font = "800 40px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(i + 1), x + 58, y + rowH / 2 + 14);

    // Text
    const tx = px + pw + 30;
    ctx.textAlign = "left";
    ctx.fillStyle = "#F4F5F7";
    let fs = 44;
    ctx.font = "800 " + fs + "px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    while (ctx.measureText(b.name).width > x + w - tx - 30 && fs > 24) {
      fs -= 2;
      ctx.font = "800 " + fs + "px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    }
    ctx.fillText(b.name, tx, y + 78);
    ctx.fillStyle = "#C5CCE0";
    ctx.font = "600 30px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.fillText(WEIGHT_LABELS[b.weightClass] + " · " + b.weightMin + "–" + b.weightMax + " lb · " + b.group, tx, y + 124);
    ctx.fillStyle = "#FFD166";
    ctx.font = "700 30px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.fillText("Elo " + b.elo + "   ·   Overall " + b.overallScore + "   ·   " + b.wins + "W–" + b.losses + "L", tx, y + 166);
  });

  ctx.textAlign = "center";
  ctx.fillStyle = "#6F7789";
  ctx.font = "500 26px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
  ctx.fillText("thecobaltscar.github.io/dog-breed-ranker", W / 2, H - 30);

  const url = canvas.toDataURL("image/png");
  const prev = document.getElementById("top5-preview");
  document.getElementById("top5-preview-img").src = url;
  document.getElementById("top5-download-link").href = url;
  prev.hidden = false;
  status.textContent = "Your Top 5 Pack card is ready — preview below, then Download PNG. 🐕";
  return url;
}

function bindBackupShare() {
  document.getElementById("export-backup-btn").addEventListener("click", exportBackup);
  document.getElementById("import-backup-input").addEventListener("change", e => {
    importBackupFile(e.target.files && e.target.files[0]);
    e.target.value = "";
  });
  document.getElementById("make-top5-btn").addEventListener("click", () => { makeTop5Card().catch(err => { document.getElementById("top5-status").textContent = "Could not create card: " + err.message; }); });
}

function renderBackupShare() {
  const el = document.getElementById("backup-share");
  if (el) el.hidden = !isFeatureOn("backup");
}


// ==================== MULTI-TONE COAT GRADIENTS & MIX-AND-MATCH BACKDROPS ====================
FEATURE_REGISTRY.push({
  id: "coatmix",
  title: "Multi-Tone Coat Gradients & Mix-and-Match Backdrops",
  desc: "Brighter, photo-faithful Coat-Matched backdrops for all 204 breeds: a multi-tone Coat Gradient (2–4 coat colors, snowy non-flashbang white) as the default, plus a compact mix-and-match bar with Rich Matte, Soft Halo and Frosted Photo base styles and + Rim Glow / + Vignette layers. Undo returns to the earlier dark Coat-Matched look without touching your votes.",
});

// (BD_BASES is declared near the top of the file so loadState() can validate saved settings.)
const BD_PROPS = ["background", "background-color", "background-image", "box-shadow", "--bd-photo", "--bd-vig"];

function coatMixActive() {
  return isFeatureOn("coatmix") && state.backdrop === "coat";
}

function bdHexRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || "");
  if (!m) return [120, 120, 128];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function bdRgbHex(rgb) {
  return "#" + rgb.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("").toUpperCase();
}
function bdLum(rgb) { return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]; }
function bdMix(a, b, t) { return a.map((v, i) => v + (b[i] - v) * t); }
function bdScale(rgb, f) { return rgb.map(v => v * f); }
function bdIsSnow(rgb) { return bdLum(rgb) > 205 && Math.max(...rgb) - Math.min(...rgb) < 34; }

// Aura: Subtle softens, Medium is true-to-coat, Vivid deepens/enriches. Snowy whites never go past #F5F4F0.
function bdAura(hex, level) {
  let rgb = bdHexRgb(hex);
  const snow = bdIsSnow(rgb);
  if (level === "subtle") {
    rgb = snow ? bdMix(rgb, [214, 211, 202], 0.42) : bdMix(rgb, [150, 148, 144], 0.26);
  } else if (level === "vivid") {
    if (snow) {
      rgb = bdMix(rgb, [245, 244, 240], 0.55);
    } else {
      const avg = (rgb[0] + rgb[1] + rgb[2]) / 3;
      rgb = rgb.map(v => avg + (v - avg) * 1.22);
      if (bdLum(rgb) > 120) rgb = bdScale(rgb, 0.93);
    }
  }
  // Hard flashbang guard
  if (Math.min(...rgb) > 245) rgb = bdScale(rgb, 245 / Math.max(...rgb));
  if (bdLum(rgb) > 243) rgb = bdScale(rgb, 243 / bdLum(rgb));
  return bdRgbHex(rgb);
}

function bdCoatColors(breed) {
  let cols = Array.isArray(breed.coatColors) ? breed.coatColors.filter(c => /^#[0-9a-f]{6}$/i.test(c)) : [];
  if (cols.length < 2) cols = ["#C9C2B4", "#A9A294"];
  return cols.slice(0, 4);
}

function bdLinear(cols, alpha) {
  const n = cols.length;
  const stops = cols.map((c, i) => {
    const col = alpha == null ? c : c + alpha;
    return n === 1 ? col : col + " " + Math.round((i * 100) / (n - 1)) + "%";
  });
  if (n === 1) stops.push(cols[0] + (alpha || ""));
  return "linear-gradient(135deg, " + stops.join(", ") + ")";
}

function computeBackdrop(breed) {
  // Returns { props: {...}, frost: bool }
  if (state.backdrop === "black") {
    if (!isFeatureOn("coatmix")) return { props: { background: getBackdropStyle(breed) }, frost: false };
    return { props: { background: "#0B0B0D" }, frost: false };
  }
  if (!isFeatureOn("coatmix")) return { props: { background: getBackdropStyle(breed) }, frost: false };

  const level = isFeatureOn("aura") ? (state.aura || "medium") : "medium";
  const cols = bdCoatColors(breed).map(c => bdAura(c, level));
  const base = BD_BASES.includes(state.bdBase) ? state.bdBase : "gradient";
  const props = {};
  let frost = false;
  const rgbs = cols.map(bdHexRgb);
  const primary = cols[0];

  if (base === "matte") {
    props.background = primary;
  } else if (base === "halo") {
    const edgeRgb = bdMix(rgbs[rgbs.length - 1], [14, 14, 18], level === "subtle" ? 0.62 : 0.48);
    const mid = cols.length > 2 ? cols[1] : bdRgbHex(bdMix(rgbs[0], rgbs[rgbs.length - 1], 0.5));
    let bg = "radial-gradient(ellipse at 50% 46%, " + primary + " 0%, " + mid + " 46%, " + bdRgbHex(edgeRgb) + " 100%)";
    if (cols.length >= 3) {
      // third/fourth coat colors glow in from the corners so every coat color is present
      bg = "radial-gradient(circle at 12% 92%, " + cols[2] + "cc 0%, " + cols[2] + "00 52%), " +
        (cols.length >= 4 ? "radial-gradient(circle at 90% 10%, " + cols[3] + "cc 0%, " + cols[3] + "00 52%), " : "") + bg;
    }
    props.background = bg;
  } else if (base === "frosted") {
    frost = true;
    props.background = bdLinear(cols, "b8");
    props["--bd-photo"] = 'url("' + breed.image + '")';
  } else {
    props.background = bdLinear(cols);
  }

  const shadows = [];
  if (state.bdRim) {
    const rimA = cols[0];
    const rimB = cols[1] || cols[0];
    const strength = level === "subtle" ? 0.45 : level === "vivid" ? 0.95 : 0.72;
    const a1 = Math.round(strength * 255).toString(16).padStart(2, "0");
    const a2 = Math.round(strength * 0.8 * 255).toString(16).padStart(2, "0");
    shadows.push("inset 0 0 0 3px " + rimA + a1);
    shadows.push("inset 0 0 " + (level === "vivid" ? 30 : 20) + "px 5px " + rimB + a2);
    shadows.push("0 0 " + (level === "vivid" ? 22 : 14) + "px 2px " + rimA + a2);
  }
  if (shadows.length) props["box-shadow"] = shadows.join(", ");
  if (state.bdVignette) {
    props["--bd-vig"] = level === "vivid" ? "0.62" : level === "subtle" ? "0.34" : "0.48";
  }
  return { props, frost };
}

function applyBackdrop(el, breed) {
  if (!el || !breed) return;
  for (const p of BD_PROPS) el.style.removeProperty(p);
  el.classList.remove("bd-frost", "bd-vig");
  const spec = computeBackdrop(breed);
  for (const [k, v] of Object.entries(spec.props)) el.style.setProperty(k, v);
  el.classList.toggle("bd-frost", spec.frost);
  el.classList.toggle("bd-vig", spec.props["--bd-vig"] != null);
}

function backdropAttr(breed) {
  const spec = computeBackdrop(breed);
  const style = Object.entries(spec.props).map(([k, v]) => k + ":" + v).join(";");
  const cls = (spec.frost ? " bd-frost" : "") + (spec.props["--bd-vig"] != null ? " bd-vig" : "");
  return 'class="' + cls.trim() + '" style="' + style.replace(/"/g, "'") + '"';
}
function backdropAttrWith(breed, baseClass) {
  const spec = computeBackdrop(breed);
  const style = Object.entries(spec.props).map(([k, v]) => k + ":" + v).join(";");
  const cls = baseClass + (spec.frost ? " bd-frost" : "") + (spec.props["--bd-vig"] != null ? " bd-vig" : "");
  return 'class="' + cls + '" style="' + style.replace(/"/g, "'") + '"';
}

function sanitizeBackdropSettings(s) {
  if (!BD_BASES.includes(s.bdBase)) s.bdBase = "gradient";
  s.bdRim = s.bdRim === true;
  s.bdVignette = s.bdVignette === true;
  return s;
}

function renderCoatMixBar() {
  const bar = document.getElementById("coat-mix-bar");
  if (!bar) return;
  bar.hidden = !coatMixActive();
  bar.querySelectorAll("[data-bd-base]").forEach(btn => {
    const on = btn.dataset.bdBase === (state.bdBase || "gradient");
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
  });
  bar.querySelectorAll("[data-bd-layer]").forEach(btn => {
    const on = btn.dataset.bdLayer === "rim" ? Boolean(state.bdRim) : Boolean(state.bdVignette);
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
  });
}

function bindCoatMixBar() {
  const bar = document.getElementById("coat-mix-bar");
  if (!bar) return;
  bar.querySelectorAll("[data-bd-base]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.bdBase = btn.dataset.bdBase; saveState(); renderAll();
    });
  });
  bar.querySelectorAll("[data-bd-layer]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (btn.dataset.bdLayer === "rim") state.bdRim = !state.bdRim;
      else state.bdVignette = !state.bdVignette;
      saveState(); renderAll();
    });
  });
}


// ==================== #6 COLLAPSIBLE BACKDROP STYLE BUTTON ====================
FEATURE_REGISTRY.push({
  id: "stylepanel",
  title: "Collapsible Backdrop Style Button",
  desc: "Tucks the backdrop Style, Mix and Aura controls behind a compact \ud83c\udfa8 Style \u25be button next to Coat-Matched | Pure Black, collapsed by default so the matchup cards jump right up into view. Undo brings the always-visible Style, Mix and Aura rows back without touching your votes or settings.",
});

let stylePanelOpen = false; // collapsed by default on every load

function stylePanelCollapsible() {
  return isFeatureOn("stylepanel");
}

function placeAuraSwitch(inPanel) {
  const aura = document.getElementById("aura-switch");
  if (!aura) return;
  if (inPanel) {
    const body = document.getElementById("style-panel-body");
    if (body && aura.parentElement !== body) body.appendChild(aura);
  } else {
    const group = document.querySelector(".controls-group");
    const actions = group && group.querySelector(".action-btns");
    if (group && aura.parentElement !== group) group.insertBefore(aura, actions || null);
  }
}

function renderStylePanel() {
  const toggle = document.getElementById("style-toggle-btn");
  const panel = document.getElementById("style-panel");
  if (!toggle || !panel) return;
  const coat = state.backdrop === "coat";
  document.body.classList.remove("style-panel-tucked");
  const mixOn = coatMixActive();
  const auraOn = isFeatureOn("aura") && coat;
  const hasControls = coat && (mixOn || auraOn);
  const collapsible = stylePanelCollapsible();

  placeAuraSwitch(collapsible);

  if (!collapsible) {
    toggle.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    panel.hidden = !hasControls; // always-expanded rows, exactly as before
    return;
  }
  toggle.hidden = !hasControls;
  if (!hasControls) stylePanelOpen = false;
  const open = hasControls && stylePanelOpen;
  document.body.classList.toggle("style-panel-tucked", !open);
  toggle.setAttribute("aria-expanded", String(open));
  panel.hidden = !open;

  const dot = document.getElementById("style-dot");
  if (dot) {
    const custom = mixOn && ((state.bdBase && state.bdBase !== "gradient") || state.bdRim || state.bdVignette);
    dot.hidden = !custom;
  }
}

function setStylePanelOpen(open) {
  stylePanelOpen = Boolean(open);
  renderStylePanel();
}

function bindStylePanel() {
  const toggle = document.getElementById("style-toggle-btn");
  const panel = document.getElementById("style-panel");
  const close = document.getElementById("style-panel-close");
  if (!toggle || !panel) return;
  toggle.addEventListener("click", e => {
    e.stopPropagation();
    setStylePanelOpen(!stylePanelOpen);
  });
  if (close) close.addEventListener("click", () => {
    setStylePanelOpen(false);
    toggle.focus({ preventScroll: true });
  });
  document.addEventListener("pointerdown", e => {
    if (!stylePanelOpen || !stylePanelCollapsible()) return;
    if (panel.contains(e.target) || toggle.contains(e.target)) return;
    setStylePanelOpen(false);
    // If the outside tap lands on a breed card, just tuck the panel away — never count it as a pick.
    if (e.target.closest && e.target.closest(".breed-card")) {
      const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); };
      document.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => document.removeEventListener("click", swallow, { capture: true }), 500);
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && stylePanelOpen && stylePanelCollapsible()) {
      setStylePanelOpen(false);
      toggle.focus({ preventScroll: true });
    }
  });
}

async function init() {
  const resp = await fetch("data/breeds.json");
  if (!resp.ok) throw new Error(`Failed to load breeds.json (${resp.status})`);
  breeds = await resp.json();
  breedById = new Map(breeds.map(b => [b.id, b]));
  buildQualitySliders();
  bindEvents();
  bindChangesDrawer();
  bindBracket();
  bindLifestyle();
  bindBackupShare();
  bindCoatMixBar();
  bindStylePanel();
  pickSmartPair();
  renderAll();
}

init().catch(err => {
  console.error(err);
  document.getElementById("pool-status-text").textContent = "Error loading breed data: " + err.message;
});

// ==================== #7 DISLIKE BOTH BREEDS BUTTON ====================
FEATURE_REGISTRY.push({
  id: "dislikeboth",
  title: "Dislike Both Breeds Button",
  desc: "Adds a Dislike Both button (with the paw-over-the-snout pup photo, keyboard shortcut D) next to Skip. Both breeds on screen take an Elo loss against the current pool's average rating, and the matchup Undo button (Z) restores both breeds and the exact pair. Undo here hides the button and the D shortcut without touching your votes or rankings.",
});

FEATURE_REGISTRY.push({
  id: "tieboth",
  title: "Tie (Love Both) Button",
  desc: "Adds a Tie button (with the snoot-boop puppies photo, keyboard shortcut T) next to Skip and Dislike Both. Both breeds on screen gain Elo as a win against the current pool's average rating (the exact positive mirror of Dislike Both), and the matchup Undo button (Z) restores both breeds and the exact pair. Undo here hides the button and the T shortcut without touching your votes or rankings.",
});

// ==================== COAT VARIETIES GALLERY IN MORE INFO (addition #9, undoable) ====================
let activeModalBreedObj = null;
let activeModalPhotoCoats = [];
let activeModalCoatIdx = 0;

function coatSwatchStyle(coat) {
  if (coat.swatch2) {
    return "background:linear-gradient(135deg, " + coat.swatch + " 50%, " + coat.swatch2 + " 50%)";
  }
  return "background:" + (coat.swatch || "#888");
}

function setModalCoat(idx) {
  if (!activeModalBreedObj || !activeModalPhotoCoats.length) return;
  const n = activeModalPhotoCoats.length;
  activeModalCoatIdx = ((idx % n) + n) % n;
  const coat = activeModalPhotoCoats[activeModalCoatIdx];
  const hero = document.getElementById("modal-hero");
  const img = document.getElementById("modal-img");
  if (img && coat.image) {
    img.src = coat.image;
    img.alt = activeModalBreedObj.name + " — " + coat.label + " coat";
  }
  if (hero) {
    applyBackdrop(hero, {
      ...activeModalBreedObj,
      coatColors: coat.coatColors || activeModalBreedObj.coatColors,
      backdropColor: coat.backdropColor || activeModalBreedObj.backdropColor,
    });
  }
  const cap = document.getElementById("modal-coat-caption");
  if (cap) {
    cap.hidden = n <= 1;
    cap.textContent = coat.label + " · " + (activeModalCoatIdx + 1) + " / " + n;
  }
  document.querySelectorAll("#modal-coat-dots .modal-coat-dot").forEach((dot, i) => {
    dot.classList.toggle("active", i === activeModalCoatIdx);
    dot.setAttribute("aria-pressed", String(i === activeModalCoatIdx));
  });
  document.querySelectorAll("#modal-coats-list button.coat-chip.has-photo").forEach(btn => {
    const on = Number(btn.dataset.coatPhotoIdx) === activeModalCoatIdx;
    btn.classList.toggle("active", on);
    btn.setAttribute("aria-pressed", String(on));
  });
}

function renderModalCoats(b) {
  activeModalBreedObj = b;
  const section = document.getElementById("modal-coats-section");
  const list = document.getElementById("modal-coats-list");
  const hint = document.getElementById("modal-coats-hint");
  const prevBtn = document.getElementById("modal-coat-prev");
  const nextBtn = document.getElementById("modal-coat-next");
  const cap = document.getElementById("modal-coat-caption");
  const dots = document.getElementById("modal-coat-dots");

  const coats = Array.isArray(b.coatVarieties) ? b.coatVarieties : [];
  if (!isFeatureOn("coatVarieties") || !coats.length) {
    activeModalPhotoCoats = [];
    activeModalCoatIdx = 0;
    if (section) section.hidden = true;
    if (prevBtn) prevBtn.hidden = true;
    if (nextBtn) nextBtn.hidden = true;
    if (cap) cap.hidden = true;
    if (dots) dots.hidden = true;
    applyBackdrop(document.getElementById("modal-hero"), b);
    const img = document.getElementById("modal-img");
    if (img) { img.src = b.image; img.alt = b.name; }
    return;
  }

  activeModalPhotoCoats = coats.filter(c => Boolean(c.image));
  const multiPhoto = activeModalPhotoCoats.length > 1;
  if (prevBtn) prevBtn.hidden = !multiPhoto;
  if (nextBtn) nextBtn.hidden = !multiPhoto;
  if (cap) cap.hidden = !multiPhoto;
  if (dots) {
    dots.hidden = !multiPhoto;
    dots.innerHTML = multiPhoto
      ? activeModalPhotoCoats.map((c, i) =>
          '<button type="button" class="modal-coat-dot' + (i === 0 ? " active" : "") + '" data-coat-dot="' + i + '" aria-label="Show ' + c.label + ' coat" aria-pressed="' + (i === 0) + '"></button>'
        ).join("")
      : "";
  }

  if (hint) {
    hint.textContent = multiPhoto
      ? "Swipe photo or tap a coat with 📷 (" + activeModalPhotoCoats.length + " photos)"
      : (coats.length === 1 ? "Single signature AKC coat" : "AKC recognized coat colors");
  }

  let photoIdx = 0;
  if (list) {
    list.innerHTML = coats.map(c => {
      const sw = '<span class="coat-swatch" style="' + coatSwatchStyle(c) + '"></span>';
      if (c.image && multiPhoto) {
        const pIdx = photoIdx++;
        return '<button type="button" class="coat-chip has-photo' + (pIdx === 0 ? " active" : "") + '" data-coat-photo-idx="' + pIdx + '" aria-pressed="' + (pIdx === 0) + '">' + sw + "<span>" + c.label + '</span><span class="coat-photo-badge" aria-hidden="true">📷</span></button>';
      }
      if (c.image) photoIdx++;
      return '<span class="coat-chip">' + sw + "<span>" + c.label + "</span></span>";
    }).join("");
  }

  if (section) section.hidden = false;
  if (multiPhoto) {
    setModalCoat(0);
  }
}

(function bindCoatGalleryControls() {
  const prevBtn = document.getElementById("modal-coat-prev");
  const nextBtn = document.getElementById("modal-coat-next");
  const list = document.getElementById("modal-coats-list");
  const dots = document.getElementById("modal-coat-dots");
  const hero = document.getElementById("modal-hero");

  if (prevBtn) prevBtn.addEventListener("click", e => { e.stopPropagation(); setModalCoat(activeModalCoatIdx - 1); });
  if (nextBtn) nextBtn.addEventListener("click", e => { e.stopPropagation(); setModalCoat(activeModalCoatIdx + 1); });
  if (list) {
    list.addEventListener("click", e => {
      const btn = e.target.closest("[data-coat-photo-idx]");
      if (btn) setModalCoat(Number(btn.dataset.coatPhotoIdx));
    });
  }
  if (dots) {
    dots.addEventListener("click", e => {
      const btn = e.target.closest("[data-coat-dot]");
      if (btn) setModalCoat(Number(btn.dataset.coatDot));
    });
  }
  if (hero) {
    let sx = 0, sy = 0, tracking = false;
    hero.addEventListener("touchstart", e => {
      if (activeModalPhotoCoats.length <= 1 || e.touches.length !== 1) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      tracking = true;
    }, { passive: true });
    hero.addEventListener("touchend", e => {
      if (!tracking || activeModalPhotoCoats.length <= 1) return;
      tracking = false;
      const t = e.changedTouches[0];
      if (!t) return;
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
        setModalCoat(activeModalCoatIdx + (dx < 0 ? 1 : -1));
      }
    }, { passive: true });
  }
  document.addEventListener("keydown", e => {
    const modal = document.getElementById("breed-modal");
    if (!modal || modal.hidden || activeModalPhotoCoats.length <= 1) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); setModalCoat(activeModalCoatIdx - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); setModalCoat(activeModalCoatIdx + 1); }
  });
})();

FEATURE_REGISTRY.push({
  id: "coatVarieties",
  title: "Coat Varieties Gallery in More Info (ⓘ)",
  desc: "Adds a swipeable coat-variety photo carousel (25 popular multi-coat breeds like Labrador Retriever, Golden Retriever, Poodle, French Bulldog, and Great Dane) plus AKC recognized coat color swatches for all 204 breeds inside the ⓘ More Info modal, with live coat-matched backdrop updates. Placed inside ⓘ so swiping never interferes with tapping matchup cards. Undo hides the coat gallery and swatches in ⓘ without touching your votes or rankings.",
  apply() {
    const modal = document.getElementById("breed-modal");
    if (modal && !modal.hidden && activeModalBreedId) {
      openBreedModal(activeModalBreedId);
    }
  },
});

// ==================== FAMILY FRIENDLY STAT RATING (addition #10, undoable) ====================
FEATURE_REGISTRY.push({
  id: "familyFriendly",
  title: "Family Friendly Stat Rating",
  desc: "Adds a Family Friendly (1–5) rating for all 204 breeds, based on the AKC's 'Affectionate With Family' and 'Good With Young Children' breed ratings. It shows as an 8th stat bar on each dog's ⓘ info pop-up (a balanced 2×4 grid), as a Family Friendly Priority slider on Owner Qualities (counted in Quality %; the Family All-Star and Gentle Giant presets set it high, and the Family Friendly (≥4) chip now uses this rating), as an extra radar axis, and as a sortable table column on Data & Radar. Undo hides all of that and returns the Family Friendly chip to its earlier Friendliness-based check, without touching your votes or rankings.",
});
