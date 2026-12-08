/* 페이지: 상세(detail.html)   만든 사람: 방준태(juntaebang882)
   맡은 기능: 필수 4 상세(두 번째 호출, 목록에 없던 정보 2개)
   수업 밖 문법: 없음
   생성형 AI 사용 기록: 있음(README.md 참고) */

async function loadDetail() {
  const detail = document.getElementById("detail");
  const id = getParam("id");
  if (!id) {
    setState(detail, "error", "영화 번호가 없습니다(보드에서 카드를 눌러 들어오세요)");
    return;
  }
  setState(detail, "loading", "영화 정보를 불러오는 중입니다.");
  try {
    const data = await fetchJSON(tmdbUrl("movie/" + id));
    setState(detail, "done", "");
    const movie = toMovie(data);
    document.title = movie.title;

    let poster = `<div class="poster-fallback">${escapeHTML(movie.title[0])}</div>`;
    if (movie.poster !== null) {
      poster = `<img class="poster" src="${posterUrl(movie.poster, "w342")}" alt="${escapeHTML(movie.title)} 포스터">`;
    }

    const genresText = Array.isArray(data.genres) && data.genres.length > 0
      ? data.genres.map((g) => escapeHTML(g.name)).join(", ")
      : "장르 정보 없음";
    const runtimeText = typeof data.runtime === "number" && data.runtime > 0
      ? `${data.runtime}분`
      : "상영시간 정보 없음";

    detail.innerHTML = `
      ${poster}
      <div class="info">
        <h1>${escapeHTML(movie.title)}</h1>
        <p class="detail-meta">장르: ${genresText}</p>
        <p class="detail-meta">상영시간: ${runtimeText}</p>
        <p class="detail-meta">평점: ${movie.rating > 0 ? movie.rating.toFixed(1) : "평점 없음"} · 개봉일: ${escapeHTML(movie.date || "미정")}</p>
        <p class="detail-overview">${escapeHTML(movie.overview)}</p>
      </div>`;
  } catch (err) {
    setState(detail, "error", "영화 정보를 불러오지 못했습니다(" + err.message + ")");
  }
}
loadDetail();