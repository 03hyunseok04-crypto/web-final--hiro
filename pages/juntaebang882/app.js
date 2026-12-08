/* 페이지: 플러스원 대전 식당 지도(pages/juntaebang882/index.html)   만든 사람: 방준태(juntaebang882) */

const API_BASE_URL = "https://apis.data.go.kr/6300000/openapi2022/restrnt/getrestrnt";
const API_PARAMS = {
  pageNo: "1",
  numOfRows: "100"
};

let mapInstance = null;
let markerLayer = null;
let allFoods = [];
let visibleFoods = [];
const geocodeCache = new Map();

function safeEscape(str) {
  if (typeof escapeHTML === "function") {
    return escapeHTML(str);
  }
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeSetState(el, state, msg) {
  if (!el) return;
  if (typeof setState === "function") {
    setState(el, state, msg);
    return;
  }
  el.dataset.state = state;
  if (msg) {
    el.innerHTML = '<li class="food-status">' + safeEscape(msg) + "</li>";
  }
}

function ensureDomStructure() {
  const main = document.querySelector("main") || document.body;

  let controls = document.querySelector(".food-controls");
  if (!controls) {
    controls = document.createElement("div");
    controls.className = "food-controls";
    controls.style.display = "flex";
    controls.style.gap = "8px";
    controls.style.alignItems = "center";
    controls.style.margin = "12px 0";
    main.appendChild(controls);
  }

  let input = document.getElementById("foodQuery");
  if (!input) {
    input = document.createElement("input");
    input.id = "foodQuery";
    input.type = "search";
    input.placeholder = "예: 칼국수, 서구, 유성";
    controls.appendChild(input);
  }

  let btn = document.getElementById("foodSearchBtn");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "foodSearchBtn";
    btn.type = "button";
    btn.textContent = "검색";
    controls.appendChild(btn);
  }

  let countEl = document.getElementById("foodCount");
  if (!countEl) {
    countEl = document.createElement("span");
    countEl.id = "foodCount";
    countEl.textContent = "0곳";
    controls.appendChild(countEl);
  }

  let mapEl = document.getElementById("foodMap");
  if (!mapEl) {
    mapEl = document.createElement("div");
    mapEl.id = "foodMap";
    mapEl.className = "food-map";
    main.appendChild(mapEl);
  }
  mapEl.style.width = "100%";
  mapEl.style.height = "420px";
  mapEl.style.display = "block";
  mapEl.style.marginBottom = "16px";

  let listEl = document.getElementById("foodList");
  if (!listEl) {
    listEl = document.createElement("ul");
    listEl.id = "foodList";
    listEl.className = "food-list";
    main.appendChild(listEl);
  }

  return { input, btn, countEl, mapEl, listEl };
}

function buildApiUrl(key, extraParams) {
  const parts = ["serviceKey=" + key];
  const merged = Object.assign({}, API_PARAMS, extraParams || {});
  for (const [k, v] of Object.entries(merged)) {
    parts.push(encodeURIComponent(k) + "=" + encodeURIComponent(String(v)));
  }
  const sep = API_BASE_URL.includes("?") ? "&" : "?";
  return API_BASE_URL + sep + parts.join("&");
}

function parseXmlItems(xmlText) {
  const doc = new DOMParser().parseFromString(xmlText, "text/xml");
  return Array.from(doc.querySelectorAll("item")).map((node) => {
    const obj = {};
    for (const child of Array.from(node.children)) {
      obj[child.tagName] = child.textContent ? child.textContent.trim() : "";
    }
    return obj;
  });
}

async function fetchFoodRawList(key) {
  const url = buildApiUrl(key, { _type: "json" });
  const res = await fetch(url);
  const text = await res.text();
  if (!res.ok) {
    throw new Error("HTTP " + res.status);
  }

  const trimmed = text.trim();
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    const data = JSON.parse(trimmed);
    const raw =
      data?.response?.body?.items?.item ||
      data?.body?.items?.item ||
      data?.items ||
      [];
    return Array.isArray(raw) ? raw : [raw].filter(Boolean);
  }

  return parseXmlItems(trimmed);
}

function initMap() {
  const { mapEl } = ensureDomStructure();
  if (typeof L === "undefined") {
    mapEl.textContent = "Leaflet 라이브러리가 로드되지 않았습니다.";
    return;
  }

  if (mapInstance) {
    mapInstance.invalidateSize();
    return;
  }

  mapInstance = L.map(mapEl).setView([36.3504, 127.3845], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(mapInstance);
  markerLayer = L.layerGroup().addTo(mapInstance);

  setTimeout(() => {
    if (mapInstance) mapInstance.invalidateSize();
  }, 150);
}

async function geocodePlace(place) {
  const lat = Number(place.y);
  const lng = Number(place.x);
  if (lat && lng) {
    return { lat, lng };
  }

  const queryText = (place.addr && place.addr !== "주소 정보 없음" ? place.addr : place.place_name || "").trim();
  if (!queryText) {
    return null;
  }

  if (geocodeCache.has(queryText)) {
    return geocodeCache.get(queryText);
  }

  try {
    const endpoint =
      "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" +
      encodeURIComponent(queryText);
    const res = await fetch(endpoint, { headers: { Accept: "application/json" } });
    if (!res.ok) {
      geocodeCache.set(queryText, null);
      return null;
    }
    const list = await res.json();
    if (Array.isArray(list) && list.length > 0) {
      const coords = { lat: Number(list[0].lat), lng: Number(list[0].lon) };
      place.y = String(coords.lat);
      place.x = String(coords.lng);
      geocodeCache.set(queryText, coords);
      return coords;
    }
  } catch (_) {
    // 지오코딩 실패 시 null 반환
  }

  geocodeCache.set(queryText, null);
  return null;
}

async function showMap(place) {
  initMap();
  const coords = await geocodePlace(place);
  if (!coords || !mapInstance) {
    return;
  }

  mapInstance.setView([coords.lat, coords.lng], 15);
  if (markerLayer) {
    L.popup()
      .setLatLng([coords.lat, coords.lng])
      .setContent("<strong>" + safeEscape(place.place_name) + "</strong><br>" + safeEscape(place.addr))
      .openOn(markerLayer);
  }
}

function toPlace(raw) {
  return {
    place_name: raw.UPSO_NM || raw.upsoNm || raw.REST_NM || raw.FCLTY_NM || raw.restrntNm || raw.name || "이름 없음",
    x: raw.LNG || raw.X_CRDNT || raw.MAP_X || raw.LO || raw.restrntLo || raw.lng || raw.x || "",
    y: raw.LAT || raw.Y_CRDNT || raw.MAP_Y || raw.LA || raw.restrntLa || raw.lat || raw.y || "",
    addr: raw.ADDR || raw.RDN_ADDR || raw.LNM_ADDR || raw.restrntAddr || raw.addr || "주소 정보 없음",
    menu: raw.MAIN_MENU || raw.BIZCND_NM || raw.rprsMenu || raw.menu || "",
    tel: raw.TEL_NO || raw.restrntTelno || raw.tel || ""
  };
}

async function renderFoods(items, focusFirst) {
  initMap();
  visibleFoods = items;

  const { countEl, listEl } = ensureDomStructure();
  countEl.textContent = items.length + "곳";

  if (markerLayer) {
    markerLayer.clearLayers();
  }

  if (items.length === 0) {
    listEl.innerHTML = "";
    safeSetState(listEl, "empty", "조건에 맞는 식당이 없습니다.");
    return;
  }

  safeSetState(listEl, "done", "");
  listEl.innerHTML = items
    .map((item, idx) =>
      '<li class="food-card" data-idx="' + idx + '" style="cursor:pointer;border:1px solid #d0d7de;padding:12px;border-radius:8px;margin-bottom:8px;">' +
      "<h2>" + safeEscape(item.place_name) + "</h2>" +
      "<p>" + safeEscape(item.addr) + "</p>" +
      (item.menu ? "<p>메뉴/업태: " + safeEscape(item.menu) + "</p>" : "") +
      (item.tel ? "<p>연락처: " + safeEscape(item.tel) + "</p>" : "") +
      "</li>"
    )
    .join("");

  const bounds = [];
  let firstCoords = null;

  for (const item of items.slice(0, 20)) {
    const coords = await geocodePlace(item);
    if (coords && markerLayer) {
      if (!firstCoords) {
        firstCoords = coords;
      }
      L.marker([coords.lat, coords.lng])
        .bindPopup("<strong>" + safeEscape(item.place_name) + "</strong><br>" + safeEscape(item.addr))
        .addTo(markerLayer);
      bounds.push([coords.lat, coords.lng]);
    }
  }

  if (mapInstance && bounds.length > 0) {
    if (focusFirst && firstCoords) {
      mapInstance.setView([firstCoords.lat, firstCoords.lng], 15);
    } else if (bounds.length > 1) {
      mapInstance.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
    } else {
      mapInstance.setView(bounds[0], 14);
    }
  }
}

function runSearch(focusFirst) {
  const { input } = ensureDomStructure();
  const q = input.value.trim().toLowerCase();
  if (!q) {
    renderFoods(allFoods, false);
    return;
  }
  const filtered = allFoods.filter((item) =>
    (item.place_name + " " + item.addr + " " + item.menu + " " + item.tel)
      .toLowerCase()
      .includes(q)
  );
  renderFoods(filtered, Boolean(focusFirst));
}

async function loadFoodPlaces() {
  initMap();
  const { listEl } = ensureDomStructure();
  const foodKey = typeof getKey === "function" ? getKey("FOOD_KEY") : (window.KEYS && window.KEYS.FOOD_KEY) || "";

  if (!foodKey) {
    allFoods = [];
    renderFoods([], false);
    safeSetState(listEl, "error", "pages/juntaebang882/keys.js에 FOOD_KEY가 없습니다.");
    return;
  }

  safeSetState(listEl, "loading", "API에서 식당 정보를 불러오는 중입니다.");
  try {
    const rows = await fetchFoodRawList(foodKey);
    allFoods = rows.map(toPlace);
    runSearch(false);
  } catch (err) {
    allFoods = [];
    renderFoods([], false);
    safeSetState(listEl, "error", "API 호출 오류: " + err.message);
  }
}

function bindEvents() {
  const { input, btn, listEl } = ensureDomStructure();

  btn.addEventListener("click", () => runSearch(true));
  input.addEventListener("input", () => runSearch(true));
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      runSearch(true);
    }
  });
  listEl.addEventListener("click", (e) => {
    const card = e.target.closest(".food-card");
    if (!card) return;
    const idx = Number(card.dataset.idx);
    if (visibleFoods[idx]) {
      showMap(visibleFoods[idx]);
    }
  });
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    initMap();
    loadFoodPlaces();
  });
} else {
  bindEvents();
  initMap();
  loadFoodPlaces();
}