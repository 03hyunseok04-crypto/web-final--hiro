/* 페이지: 보드(index.html)   만든 사람: 방준태
   맡은 기능: 필수 1 실시간 목록, 2 요청을 바꾸는 검색, 3 정렬 2가지, 5 찜과 찜 모두 지우기
   수업 밖 문법: 없음
   생성형 AI 사용 기록: 있음(README.md 참고) */

// currentMovies : 현재 화면에 표시할 기준 영화 객체 배열(toMovie 변환 결과)
let currentMovies = [];

// liked : common.js의 loadLiked()로 불러온 찜 영화 id 숫자 배열
let liked = loadLiked();

// sortBy : 영화 배열, 정렬 키(문자열), 내림차순 여부(불리언) ⇒ 정렬된 새 배열(원본 불변) (#3 재사용)
function sortBy(list, key, desc) {
  const sign = desc ? -1 : 1;
  return [...list].sort((a, b) => {
    if (typeof a[key] === "string") {
      return a[key].localeCompare(b[key], "ko") * sign;
    }
    return (a[key] - b[key]) * sign;
  });
}

// getView : 없음 ⇒ 현재 목록을 선택된 정렬 기준으로 처리한 새 배열 (#3 재사용)
function getView() {
  const sortKey = document.getElementById("sort").value;
  if (sortKey === "default") {
    return [...currentMovies];
  }
  return sortBy(currentMovies, sortKey, sortKey !== "title");
}

// renderCards : 영화 배열 ⇒ 카드 DOM 생성 및 개수, 찜 수, 빈 결과 상태 갱신 (#3 renderCards 이식)
function renderCards(list) {
  const board = document.getElementById("board");
  const countEl = document.getElementById("count");
  const likeCountEl = document.getElementById("likeCount");

  board.innerHTML = "";

  for (const m of list) {
    const card = document.createElement("article");
    card.className = "card";
    if (m.rating >= 8) {
      card.classList.add("hot");
    }
    card.setAttribute("data-id", m.id);

    const ratingText = m.rating > 0 ? m.rating.toFixed(1) : "평점 없음";
    const hotClass = m.rating >= 8 ? "badge hot" : "badge";
    const badgeHtml = `<span class="${hotClass}">${ratingText}</span>`;

    let posterHtml = "";
    if (!m.poster) {
      card.classList.add("no-poster");
      const firstChar = m.title ? escapeHTML(m.title[0]) : "?";
      posterHtml = `<div class="poster-fallback">${firstChar}</div>`;
    } else {
      posterHtml = `<img class="poster" src="${posterUrl(m.poster, "w342")}" alt="${escapeHTML(m.title)} 포스터">`;
    }

    const isLiked = liked.includes(m.id);
    const likeClass = isLiked ? "like liked" : "like";

    card.innerHTML = `
      ${badgeHtml}
      ${posterHtml}
      <div class="info">
        <h3>${escapeHTML(m.title)}</h3>
        <p class="year">${m.year || "개봉일 미정"}</p>
      </div>
      <button class="${likeClass}" type="button" aria-label="찜하기" aria-pressed="${isLiked}">♥</button>
    `;

    board.appendChild(card);
  }

  countEl.textContent = `${list.length}편`;
  likeCountEl.textContent = liked.length;

  if (list.length === 0) {
    setState(board, "empty", "조건에 맞는 영화가 없습니다.");
  }
}

// refresh : 없음 ⇒ getView() 결과를 renderCards()로 다시 그림 (#3 재사용)
function refresh() {
  const board = document.getElementById("board");
  setState(board, "done", "");
  renderCards(getView());
}

// loadMovies : 요청 주소 ⇒ TMDB 응답을 받아 currentMovies를 갱신하고 화면에 그림
async function loadMovies(url) {
  const board = document.getElementById("board");
  board.innerHTML = "";
  setState(board, "loading", "영화 목록을 불러오는 중입니다.");
  try {
    const data = await fetchJSON(url);
    setState(board, "done", "");
    currentMovies = data.results.map(toMovie);
    renderCards(getView());
  } catch (err) {
    currentMovies = [];
    document.getElementById("count").textContent = "0편";
    setState(board, "error", "목록을 불러오지 못했습니다(" + err.message + ")");
  }
}

// 초기 화면: 상영 중 목록 불러오기
loadMovies(tmdbUrl("movie/now_playing", { region: "KR" }));

// ===== 이벤트 리스너 (렌더 함수 밖 맨 아래에 한 번씩만 등록) =====
document.getElementById("q").addEventListener("keydown", (e) => {
  if (e.key !== "Enter") {
    return;
  }
  const keyword = e.target.value.trim();
  if (keyword === "") {
    loadMovies(tmdbUrl("movie/now_playing", { region: "KR" }));
  } else {
    loadMovies(tmdbUrl("search/movie", { query: keyword }));
  }
});

document.getElementById("sort").addEventListener("change", refresh);

document.getElementById("board").addEventListener("click", (e) => {
  const card = e.target.closest(".card");
  if (!card) {
    return;
  }

  const id = Number(card.getAttribute("data-id"));

  if (e.target.closest(".like")) {
    const idx = liked.indexOf(id);
    if (idx === -1) {
      liked.push(id);
    } else {
      liked.splice(idx, 1);
    }
    saveLiked(liked);
    refresh();
    return;
  }

  location.href = `detail.html?id=${id}`;
});

document.getElementById("clearLiked").addEventListener("click", () => {
  liked = [];
  saveLiked(liked);
  refresh();
});
