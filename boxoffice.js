/* 페이지: 박스오피스(boxoffice.html)   만든 사람: 방준태(juntaebang882)
   맡은 기능: 필수 6 KOBIS 박스오피스 + TMDB 영화 포스터 매칭
   수업 밖 문법: 없음
   생성형 AI 사용 기록: 있음(README.md 참고) */

async function loadBoxOffice() {
  const list = document.getElementById("boxoffice");
  setState(list, "loading", "어제 박스오피스를 불러오는 중입니다.");
  try {
    const data = await fetchJSON(kobisUrl("boxoffice/searchDailyBoxOfficeList", { targetDt: yesterday() }));
    setState(list, "done", "");
    renderBoxOffice(data.boxOfficeResult.dailyBoxOfficeList);
  } catch (err) {
    setState(list, "error", "박스오피스를 불러오지 못했습니다(" + err.message + ")");
  }
}
loadBoxOffice();

function renderBoxOffice(movies) {
  const list = document.getElementById("boxoffice");
  let html = "";
  for (const m of movies) {
    html += `
      <li class="bo-item">
        <span class="bo-rank">${escapeHTML(m.rank)}</span>
        <div class="bo-poster"><div class="poster-fallback">${escapeHTML(m.movieNm[0])}</div></div>
        <div class="bo-info">
          <h2>${escapeHTML(m.movieNm)}</h2>
          <p>개봉 ${escapeHTML(m.openDt.trim() || "정보 없음")}</p>
          <p>누적 관객 ${formatNumber(m.audiAcc)}명(어제 ${formatNumber(m.audiCnt)}명)</p>
          <p class="bo-change">순위 변동 ${changeText(m)}</p>
        </div>
      </li>`;
  }
  list.innerHTML = html;
  if (movies.length === 0) {
    setState(list, "empty", "어제 박스오피스 자료가 없습니다.");
    return;
  }
  matchPosters(movies);
}

async function matchPosters(movies) {
  const items = document.querySelectorAll("#boxoffice .bo-item");
  const tmdbKey = getKey("TMDB_KEY");
  if (!tmdbKey) {
    return;
  }

  for (let i = 0; i < movies.length; i++) {
    const m = movies[i];
    const posterBox = items[i]?.querySelector(".bo-poster");
    if (!posterBox) {
      continue;
    }

    try {
      const data = await fetchJSON(tmdbUrl("search/movie", { query: m.movieNm }));
      const results = data && Array.isArray(data.results) ? data.results : [];
      const targetYear = (m.openDt || "").trim().slice(0, 4);

      let chosen = null;
      for (const candidate of results) {
        if (!candidate || !candidate.poster_path) {
          continue;
        }
        const releaseYear = (candidate.release_date || "").slice(0, 4);
        if (!targetYear || !releaseYear || targetYear === releaseYear) {
          chosen = candidate;
          break;
        }
      }
      if (!chosen && results.length > 0 && results[0].poster_path) {
        chosen = results[0];
      }

      if (chosen && chosen.poster_path) {
        posterBox.innerHTML = `<img class="poster" src="${escapeHTML(posterUrl(chosen.poster_path, "w342"))}" alt="${escapeHTML(m.movieNm)} 포스터">`;
      }
    } catch (_) {
      // 오류 시 기존 대체 표지 유지
    }
  }
}

function formatNumber(n) {
  return Number(n).toLocaleString("ko-KR");
}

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