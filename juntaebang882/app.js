/* 페이지: 플러스원 - 대전 모범음식점 지도 찾기(pages/juntaebang882/index.html)   만든 사람: 방준태(juntaebang882)
   맡은 기능: 대전광역시 문화관광(모범음식점) API 조회, 검색/구 필터링, Leaflet 지도 마커 표시
   수업 밖 문법: Leaflet 지도 라이브러리(L.map, L.tileLayer, L.marker)
   // 출처: https://leafletjs.com/reference.html
   생성형 AI 사용 기록: 있음 (플러스원 app.js 지도 연동 작성) */

const FOOD_KEY_NAME = "FOOD_KEY";
// 포털 상세 명세에 오퍼레이션명(예: /getRestrntList)이 붙는 경우 아래 URL 끝에 이어 적으세요.
const MODEL_RESTRNT_ENDPOINT = "https://apis.data.go.kr/6300000/openapi2022/restrnt/getRestrntList";
const DAEJEON_CENTER = [36.3504, 127.3845];

let allRestaurants = [];
let mapInstance = null;
let markerLayer = null;
let markerByIndex = {};
const geocodeCache = {};

function initMap() {
  const mapEl = document.getElementById("map");
  if (!mapEl || typeof L === "undefined") return;

  mapInstance = L.map("map").setView(DAEJEON_CENTER, 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapInstance);

  markerLayer = L.layerGroup().addTo(mapInstance);
}

function buildRestrntUrl(apiKey) {
  const params = new URLSearchParams({
    serviceKey: apiKey,
    pageNo: "1",
    numOfRows: "100",
    type: "json",
  });
  return `${MODEL_RESTRNT_ENDPOINT}?${params.toString()}`;
}

function extractRestrntItems(rawData) {
  if (!rawData) return [];
  if (Array.isArray(rawData)) return rawData;
  if (Array.isArray(rawData.items)) return rawData.items;
  if (Array.isArray(rawData.body)) return rawData.body;
  if (rawData.response && rawData.response.body && rawData.response.body.items) {
    const item = rawData.response.body.items.item;
    return Array.isArray(item) ? item : [item];
  }
  return [];
}

function parseCoordinate(value) {
  const num = Number(value);
  return Number.isFinite(num) && num !== 0 ? num : null;
}

function normalizeRestrnt(item, index) {
  const name = item.restrntNm || item.bplcNm || item.title || item.name || `모범음식점 ${index + 1}`;
  const kind = item.indutyNm || item.uptaeNm || item.foodKnd || item.category || "모범음식점";
  const address = item.addr || item.rdnmadr || item.address || item.siteWhlAddr || "";
  const menu = item.menuNm || item.rprsntMenu || item.mainMenu || "";
  const phone = item.telno || item.tel || item.siteTel || "";

  let lat = parseCoordinate(item.la || item.lat || item.latitude || item.y);
  let lng = parseCoordinate(item.lo || item.lng || item.lon || item.longitude || item.x);

  // 위도·경도가 뒤바뀌어 들어온 경우 보정
  if (lat !== null && lng !== null && lat > 100 && lng < 50) {
    const temp = lat;
    lat = lng;
    lng = temp;
  }

  return {
    id: index,
    name: String(name).trim(),
    kind: String(kind).trim(),
    address: String(address).trim(),
    menu: String(menu).trim(),
    phone: String(phone).trim(),
    lat: lat,
    lng: lng,
  };
}

function filterRestaurants(list, keyword, district) {
  const kw = (keyword || "").trim().toLowerCase();

  return list.filter(function (place) {
    const combined = `${place.name} ${place.kind} ${place.address} ${place.menu}`.toLowerCase();
    if (district && district !== "all" && !place.address.includes(district)) {
      return false;
    }
    if (kw && !combined.includes(kw)) {
      return false;
    }
    return true;
  });
}

async function geocodeAddress(address) {
  const cleanAddr = (address || "").trim();
  if (!cleanAddr) return null;
  if (Object.prototype.hasOwnProperty.call(geocodeCache, cleanAddr)) {
    return geocodeCache[cleanAddr];
  }

  const queryAddr = cleanAddr.includes("대전") ? cleanAddr : `대전광역시 ${cleanAddr}`;
  const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(queryAddr);

  try {
    const res = await fetch(url, {
      headers: { "Accept-Language": "ko" },
    });
    if (!res.ok) {
      geocodeCache[cleanAddr] = null;
      return null;
    }
    const list = await res.json();
    if (Array.isArray(list) && list.length > 0) {
      const coords = {
        lat: Number(list[0].lat),
        lng: Number(list[0].lon),
      };
      geocodeCache[cleanAddr] = coords;
      return coords;
    }
  } catch (e) {
    // 주소 변환 실패 시 null 처리
  }

  geocodeCache[cleanAddr] = null;
  return null;
}

async function ensureCoordinates(places) {
  // 지도 과부하 방지를 위해 좌표가 없는 항목은 상위 12건까지 주소를 좌표로 변환
  let lookupCount = 0;
  for (let i = 0; i < places.length; i += 1) {
    const place = places[i];
    if (place.lat !== null && place.lng !== null) {
      continue;
    }
    if (!place.address || lookupCount >= 12) {
      continue;
    }
    lookupCount += 1;
    const coords = await geocodeAddress(place.address);
    if (coords) {
      place.lat = coords.lat;
      place.lng = coords.lng;
    }
  }
}

function updateMapMarkers(places) {
  const badgeEl = document.getElementById("map-count-badge");
  if (!mapInstance || !markerLayer) return;

  markerLayer.clearLayers();
  markerByIndex = {};

  const bounds = [];

  places.forEach(function (place, idx) {
    if (place.lat === null || place.lng === null) return;

    const popupHtml = `
      <div class="map-popup">
        <strong>${escapeHTML(place.name)}</strong><br>
        <span>${escapeHTML(place.kind)}</span><br>
        <small>${escapeHTML(place.address || "주소 정보 없음")}</small>
        ${place.menu ? `<br><small>대표메뉴: ${escapeHTML(place.menu)}</small>` : ""}
        ${place.phone ? `<br><small>전화: ${escapeHTML(place.phone)}</small>` : ""}
      </div>
    `;

    const marker = L.marker([place.lat, place.lng]).bindPopup(popupHtml);
    marker.addTo(markerLayer);
    markerByIndex[idx] = marker;
    bounds.push([place.lat, place.lng]);
  });

  if (badgeEl) {
    badgeEl.textContent = `표시된 위치 ${bounds.length}곳`;
  }

  if (bounds.length === 1) {
    mapInstance.setView(bounds[0], 16);
    if (markerByIndex[0]) {
      markerByIndex[0].openPopup();
    }
  } else if (bounds.length > 1) {
    mapInstance.fitBounds(bounds, { padding: [32, 32] });
  } else {
    mapInstance.setView(DAEJEON_CENTER, 12);
  }
}

function focusPlaceOnMap(idx) {
  const marker = markerByIndex[idx];
  const mapEl = document.getElementById("map");
  if (!marker || !mapInstance) return;

  if (mapEl) {
    mapEl.scrollIntoView({ behavior: "smooth", block: "center" });
  }
  const latLng = marker.getLatLng();
  mapInstance.setView(latLng, 16);
  marker.openPopup();
}

function renderPlaces(places, statusEl, resultEl) {
  if (!places || places.length === 0) {
    resultEl.innerHTML = "";
    setState(statusEl, "empty", "검색 조건에 맞는 대전 모범음식점이 없습니다.");
    updateMapMarkers([]);
    return;
  }

  setState(statusEl, "done", "");
  resultEl.innerHTML = places.map(function (place, idx) {
    const safeName = escapeHTML(place.name);
    const safeKind = escapeHTML(place.kind);
    const safeAddress = escapeHTML(place.address || "주소 정보 없음");
    const safeMenu = place.menu ? `<p class="place-desc">대표 메뉴: ${escapeHTML(place.menu)}</p>` : "";
    const safePhone = place.phone ? `<p class="place-phone">연락처: ${escapeHTML(place.phone)}</p>` : "";
    const hasCoords = place.lat !== null && place.lng !== null;
    const mapLinkUrl = "https://map.kakao.com/link/search/" + encodeURIComponent(`${place.name} ${place.address}`.trim());

    return `
      <article class="place-card" data-idx="${idx}">
        <div class="place-top">
          <span class="place-tag">${safeKind}</span>
          <h2 class="place-title">${safeName}</h2>
        </div>
        <p class="place-addr">${safeAddress}</p>
        ${safeMenu}
        ${safePhone}
        <div class="place-actions">
          ${hasCoords
            ? `<button type="button" class="btn-map-focus" data-idx="${idx}">지도에서 위치 보기</button>`
            : `<span class="no-coords-note">좌표 확인 중/미제공</span>`}
          <a class="place-ext-link" href="${escapeHTML(mapLinkUrl)}" target="_blank" rel="noopener noreferrer">외부 지도</a>
        </div>
      </article>
    `;
  }).join("");
}

async function applySearchAndMap(keyword, district) {
  const statusEl = document.getElementById("place-status");
  const resultEl = document.getElementById("result");

  const filtered = filterRestaurants(allRestaurants, keyword, district);
  renderPlaces(filtered, statusEl, resultEl);

  if (filtered.length > 0) {
    await ensureCoordinates(filtered);
    renderPlaces(filtered, statusEl, resultEl);
    updateMapMarkers(filtered);
  }
}

async function loadInitialRestaurants() {
  const statusEl = document.getElementById("place-status");
  const resultEl = document.getElementById("result");
  const apiKey = getKey(FOOD_KEY_NAME);

  if (!apiKey || !apiKey.trim()) {
    resultEl.innerHTML = "";
    setState(statusEl, "error", "API 키가 없습니다. pages/juntaebang882/keys.js를 확인해 주세요.");
    return;
  }

  setState(statusEl, "loading", "대전광역시 모범음식점 목록을 불러오는 중입니다.");
  resultEl.innerHTML = "";

  try {
    const url = buildRestrntUrl(apiKey);
    const data = await fetchJSON(url);
    const rawItems = extractRestrntItems(data);
    allRestaurants = rawItems.map(normalizeRestrnt);
    await applySearchAndMap("", "all");
  } catch (err) {
    resultEl.innerHTML = "";
    setState(statusEl, "error", "모범음식점 정보를 불러오지 못했습니다(" + err.message + ")");
  }
}

function initPlusOne() {
  initMap();

  const form = document.getElementById("place-search-form");
  const keywordEl = document.getElementById("place-keyword");
  const districtEl = document.getElementById("place-district");
  const resetBtn = document.getElementById("place-reset-btn");
  const resultEl = document.getElementById("result");

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      applySearchAndMap(keywordEl ? keywordEl.value : "", districtEl ? districtEl.value : "all");
    });
  }

  if (districtEl) {
    districtEl.addEventListener("change", function () {
      applySearchAndMap(keywordEl ? keywordEl.value : "", districtEl.value);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", function () {
      if (keywordEl) keywordEl.value = "";
      if (districtEl) districtEl.value = "all";
      applySearchAndMap("", "all");
    });
  }

  if (resultEl) {
    resultEl.addEventListener("click", function (e) {
      const focusBtn = e.target.closest(".btn-map-focus");
      if (!focusBtn) return;
      const idx = Number(focusBtn.dataset.idx);
      if (Number.isFinite(idx)) {
        focusPlaceOnMap(idx);
      }
    });
  }

  loadInitialRestaurants();
}

initPlusOne();