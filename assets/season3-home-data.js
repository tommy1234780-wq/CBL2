(function () {
  "use strict";

  const data = window.CBL_SEASON3;
  if (!data) return;

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);

  function youtubeId(value) {
    if (/^[A-Za-z0-9_-]{11}$/.test(String(value || ""))) return String(value);
    try {
      const url = new window.URL(String(value));
      if (url.hostname.includes("youtu.be")) return url.pathname.split("/").filter(Boolean)[0] || "";
      if (url.hostname.includes("youtube.com")) {
        return url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).pop() || "";
      }
    } catch (_) {}
    return "";
  }

  function activateVideo(button) {
    const id = button.dataset.youtubeId;
    if (!id) return;
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&rel=0`;
    frame.title = button.dataset.videoTitle || "CBL 賽事影片";
    frame.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    frame.allowFullscreen = true;
    button.replaceWith(frame);
  }

  function createVideoCard(video) {
    const id = youtubeId(video.id || video.url);
    const article = document.createElement("article");
    article.className = "video-card";
    article.innerHTML = `
      <div class="video-wrapper">
        <button class="video-poster" type="button" data-youtube-id="${escapeHtml(id)}" data-video-title="${escapeHtml(video.title)} 賽事影片" aria-label="播放 ${escapeHtml(video.title)}">
          ${id ? `<img src="https://i.ytimg.com/vi/${escapeHtml(id)}/hqdefault.jpg" alt="" loading="lazy" decoding="async">` : ""}
          <span class="video-play" aria-hidden="true"></span>
          <small>點擊播放</small>
        </button>
      </div>
      <div class="video-meta">
        ${video.label ? `<span>${escapeHtml(video.label)}</span>` : ""}
        <strong>${escapeHtml(video.title)}</strong>
        ${video.game ? `<small>${escapeHtml(video.game)}</small>` : ""}
      </div>`;
    const button = article.querySelector(".video-poster");
    if (button && id) button.addEventListener("click", () => activateVideo(button), { once: true });
    return article;
  }

  function mountVideos(root, videos) {
    if (!root || !videos.length) return;
    root.replaceChildren(...videos.map(createVideoCard));
  }

  window.CBL_HOME_VIDEO = { createVideoCard, mountVideos };
  mountVideos(document.querySelector("[data-season3-videos]"), data.videos);

  const orbitRoot = document.querySelector("[data-season3-team-orbit]");
  if (orbitRoot) {
    const renderTeams = (hidden) => data.teams.map((team) => `
      <a href="team_introduction.html?division=${escapeHtml(team.division)}#team-${escapeHtml(team.id)}"${hidden ? ' aria-hidden="true" tabindex="-1"' : ""}>
        <img src="${escapeHtml(team.logo)}" alt="${hidden ? "" : escapeHtml(team.displayName + " LOGO")}" loading="lazy" decoding="async">
        <span>${escapeHtml(team.shortName)}</span>
      </a>`).join("");
    orbitRoot.innerHTML = renderTeams(false) + renderTeams(true);
  }

  const weeklyLink = document.querySelector("[data-weekly-report-link]");
  const weeklyAction = document.querySelector("[data-weekly-link-action]");
  const weeklySection = weeklyLink?.closest("[data-weekly-mode]");
  const nextGameDay = document.querySelector("[data-next-game-day]");
  const schedule = window.CBL_SEASON3_SCHEDULE;
  const results = window.CBL_SEASON3_RESULTS;
  const gameStatus = (game) => results?.gameResults?.[game.id]?.status;
  const finalStatuses = new Set(["完賽", "沒收"]);
  if (nextGameDay && Array.isArray(schedule?.games)) {
    const taipei = { timeZone: "Asia/Taipei" };
    const calendar = new Intl.DateTimeFormat("en-CA", { ...taipei, year: "numeric", month: "2-digit", day: "2-digit" });
    const displayDate = new Intl.DateTimeFormat("zh-TW", { ...taipei, month: "numeric", day: "numeric", weekday: "short" });
    function showNextGameDay() {
      const parts = Object.fromEntries(calendar.formatToParts(new Date()).map(({ type, value }) => [type, value]));
      const today = `${parts.year}-${parts.month}-${parts.day}`;
      const next = schedule.games
        .filter((game) => game.date >= today && !finalStatuses.has(gameStatus(game)) && gameStatus(game) !== "延期")
        .map((game) => game.date)
        .sort()[0];
      nextGameDay.hidden = !next;
      if (!next) return;
      const label = next === today ? "今日賽程" : "下一個比賽日";
      nextGameDay.href = `賽程戰績表.html?week=${next}#schedule`;
      nextGameDay.textContent = `${label}：${displayDate.format(new Date(`${next}T12:00:00+08:00`))}`;
    }
    showNextGameDay();
    window.addEventListener("pageshow", showNextGameDay);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) showNextGameDay();
    });
  }
  if (weeklyLink && schedule && results) {
    const latestDate = schedule.games
      .filter((game) => finalStatuses.has(gameStatus(game)))
      .map((game) => game.date)
      .sort()
      .pop();
    if (latestDate && weeklySection) {
      const report = results.weeklyReport?.date === latestDate ? results.weeklyReport : null;
      const reportDate = latestDate.slice(5).replace("-", "/");
      weeklySection.dataset.weeklyMode = "results";
      weeklySection.querySelector("[data-weekly-kicker]").textContent = "WEEKLY REPORT";
      weeklySection.querySelector("#weekly-title").textContent = "每週戰況";
      weeklySection.querySelector("[data-weekly-description]").textContent = `${reportDate} 正式賽果與每週戰報`;
      weeklySection.querySelector("[data-weekly-status-kicker]").textContent = "CBL WEEKLY REPORT";
      weeklySection.querySelector("[data-weekly-empty]").textContent = "本週戰報整理中";
      weeklySection.querySelector("[data-weekly-status-description]").textContent = "正式賽果已公布，可先查看完整比分。";
      const stage = weeklySection.querySelector("#weekly-report");
      const image = stage.querySelector("#weekly-report-image");
      for (const attribute of ["src", "width", "height"]) image.removeAttribute(attribute);
      stage.dataset.state = report?.url ? "loading" : "empty";
      image.alt = report?.alt || "CBL 第三屆每週戰況";
      if (report?.url) {
        image.width = report.width;
        image.height = report.height;
        image.src = report.url;
      }
      weeklyLink.href = "賽程戰績表.html?result=latest#schedule";
      weeklyLink.setAttribute("aria-label", `查看 ${latestDate} 當週完整賽果`);
      if (weeklyAction) weeklyAction.textContent = "查看當週完整賽果";
    }
  }
})();
