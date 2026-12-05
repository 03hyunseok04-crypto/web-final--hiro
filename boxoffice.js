/* 페이지: 박스오피스(boxoffice.html)   만든 사람: 방준태
   맡은 기능: 필수 6 KOBIS 박스오피스 + TMDB 영화 포스터 매칭
   수업 밖 문법: 없음
   생성형 AI 사용 기록: 있음(README.md 참고) */

// boxoffice.js : KOBIS 어제 박스오피스 불러오기(board.js의 기본형과 같은 짜임)
async function loadBoxOffice() {
  const list = document.getElementById("boxoffice");
  setState(list, "loading", "어제 박스오피스를 불러오는 중입니다.");
  try {
    const data = await fetchJSON(kobisUrl("boxoffice/searchDailyBoxOfficeList", { targetDt: yesterday() }));
    setState(list, "done", "");
    const dailyList = (data && data.boxOfficeResult && data.boxOfficeResult.dailyBoxOfficeList) || [];
    renderBoxOffice(dailyList);
    await matchBoxOfficePosters(dailyList);
  } catch (err) {
    setState(list, "error", "박스오피스를 불러오지 못했습니다(" + err.message + ")");
  }
}
loadBoxOffice();

// renderBoxOffice : KOBIS 박스오피스 배열 ⇒ 순위 목록을 그림(반환값 없음)
function renderBoxOffice(moviesList) {
  const list = document.getElementById("boxoffice");
  let html = "";
  for (let i = 0; i < moviesList.length; i++) {
    const m = moviesList[i];
    html += `
      <li class="bo-item" data-index="${i}">
        <span class="bo-rank">${escapeHTML(m.rank)}</span>
        <div class="bo-poster"><div class="poster-fallback">${escapeHTML(m.movieNm ? m.movieNm[0] : "?")}</div></div>
        <div class="bo-info">
          <h2>${escapeHTML(m.movieNm)}</h2>
          <p>개봉 ${escapeHTML((m.openDt || "").trim() || "정보 없음")}</p>
          <p>누적 관객 ${formatNumber(m.audiAcc)}명(어제 ${formatNumber(m.audiCnt)}명)</p>
          <p class="bo-change">순위 변동 ${changeText(m)}</p>
        </div>
      </li>`;
  }
  list.innerHTML = html;
  if (moviesList.length === 0) {
    setState(list, "empty", "어제 박스오피스 자료가 없습니다.");
  }
}

// matchBoxOfficePosters : KOBIS 목록마다 TMDB 검색 후 개봉 연도가 같은 영화의 포스터를 넣음
async function matchBoxOfficePosters(moviesList) {
  const list = document.getElementById("boxoffice");
  if (!list) {
    return;
  }

  for (let i = 0; i < moviesList.length; i++) {
    const m = moviesList[i];
    const targetYear = (m.openDt || "").trim().slice(0, 4);
    try {
      const searchData = await fetchJSON(tmdbUrl("search/movie", { query: m.movieNm }));
      const candidates = Array.isArray(searchData.results) ? searchData.results : [];
      if (candidates.length === 0) {
        continue;
      }

      let chosen = null;
      for (const item of candidates) {
        const tmdbYear = (item.release_date || "").slice(0, 4);
        if (!targetYear || tmdbYear === targetYear) {
          chosen = item;
          break;
        }
      }

      if (chosen && chosen.poster_path) {
        const posterSrc = chosen.poster_path.startsWith("http")
          ? chosen.poster_path
          : posterUrl(chosen.poster_path, "w342");
        const itemEl = list.querySelector(`.bo-item[data-index="${i}"] .bo-poster`);
        if (itemEl) {
          itemEl.innerHTML = `<img class="poster" src="${escapeHTML(posterSrc)}" alt="${escapeHTML(m.movieNm)} 포스터">`;
        }
      }
    } catch (err) {
      // 개별 포스터 매칭 실패 시 대체 표지를 그대로 둠
    }
  }
}

// formatNumber : 숫자(글자도 됨) ⇒ 천 단위 쉼표 글자(#2, #3과 같음)
function formatNumber(n) {
  return Number(n).toLocaleString("ko-KR");
}

// changeText : 박스오피스 영화 한 편 ⇒ 순위 변동 글자(새로 들어옴 NEW, 올라감 ▲, 내려감 ▼, 그대로 -)
function changeText(m) {
  if (m.rankOldAndNew === "NEW") {
    return "NEW";
  }
  const n = Number(m.rankInten);
  if (n > 0) {
    return "▲ " + n;
  }
  if (n < 0) {
    return "▼ " + (-n);
  }
  return "-";
}
