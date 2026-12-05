/* ============================================================
   个人作品集网站 · app.js
   职责：读取 data/profile.json → 渲染全部内容区（数据驱动，不硬编码）
   依赖契约：与 index.html 的 id/class 严格对应
   ============================================================ */
(function () {
  "use strict";

  /* ---------- 工具 ---------- */

  // HTML 转义：所有来自 JSON 的文本一律过这道闸，防 XSS
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function el(tag, cls, html) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (html != null) node.innerHTML = html;
    return node;
  }

  // 社交图标库：本地内联 SVG（Tabler Icons 风格，MIT），统一 24px 描边
  var ICONS = {
    github:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.84 3.6a5.07 5.07 0 0 0-.47-.99A4.13 4.13 0 0 0 17.6.2A4.9 4.9 0 0 0 16.3 0a4.9 4.9 0 0 0-4.7 3.06A5.07 5.07 0 0 0 7.36.2A4.13 4.13 0 0 0 4.9 1.7 5.07 5.07 0 0 0 4.76 3.6a5.07 5.07 0 0 0 1.88 4.62A3.37 3.37 0 0 0 1 10.13V14m0 6.87a3.37 3.37 0 0 0 .94 2.61c-3.14.35-6.44 1.54-6.44 7A5.44 5.44 0 0 0 7.9 22.9a5.07 5.07 0 0 0 6.08 0A5.07 5.07 0 0 0 16.6 22.9a5.44 5.44 0 0 0 2.44-7.93a5.44 5.44 0 0 0-3.52-3.94c.4-.14.78-.42 1.12-.82"/></svg>',
    pen:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/><circle cx="11" cy="11" r="2"/></svg>',
    play:
      '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.14v14l11-7-11-7z"/></svg>'
  };

  /* ---------- 渲染：data-field 占位 ---------- */

  function fillFields(d) {
    var map = {
      "profile.name": d.profile.name,
      "profile.tagline": d.profile.tagline,
      "profile.bio": d.profile.bio,
      "profile.bioLong": d.profile.bioLong,
      "profile.email": d.profile.email,
      "footer.copyright": d.footer.copyright
    };
    Object.keys(map).forEach(function (key) {
      var node = document.querySelector('[data-field="' + key + '"]');
      if (node) node.textContent = map[key];
    });
  }

  /* ---------- 渲染：作品卡片 ---------- */

  function renderProjects(projects) {
    var grid = document.getElementById("project-grid");
    if (!grid) return;
    projects.forEach(function (p) {
      var card = el("article", "project-card");

      // 封面容错：空 → 占位；有值 → img + onerror 回退
      if (p.cover) {
        var cover = document.createElement("img");
        cover.className = "project-cover";
        cover.src = p.cover;
        cover.alt = p.title + " 封面";
        cover.loading = "lazy";
        cover.setAttribute(
          "onerror",
          "this.outerHTML='<div class=\"cover-placeholder\">封面待补</div>'"
        );
        card.appendChild(cover);
      } else {
        card.appendChild(el("div", "cover-placeholder", "封面待补"));
      }

      var body = el("div", "project-body");
      body.appendChild(
        el(
          "div",
          "project-meta",
          '<span>' + esc(p.category) + '</span><span>' + esc(p.year) + "</span>"
        )
      );
      body.appendChild(
        el("h3", "project-title", '<a href="' + esc(p.link) + '">' + esc(p.title) + "</a>")
      );
      body.appendChild(el("p", "project-summary", esc(p.summary)));

      // role：存在且非空 → 在 summary 之后渲染
      if (p.role) {
        body.appendChild(el("p", "project-role", "我负责：" + esc(p.role)));
      }

      // outcome：存在且非空 → 在 role 之后渲染
      if (p.outcome) {
        body.appendChild(el("p", "project-outcome", "成果：" + esc(p.outcome)));
      }

      body.appendChild(
        el(
          "div",
          "project-tags",
          p.tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("")
        )
      );

      // links：非空数组 → 渲染链接区；空/缺失 → 不渲染
      if (p.links && p.links.length) {
        var linksHtml = p.links
          .map(function (lk) {
            return (
              '<a class="project-link" href="' +
              esc(lk.url) +
              '" target="_blank" rel="noopener noreferrer">' +
              esc(lk.label) +
              " →</a>"
            );
          })
          .join(" ");
        body.appendChild(el("div", "project-links", linksHtml));
      }

      card.appendChild(body);
      grid.appendChild(card);
    });
  }

  /* ---------- 渲染：文章列表 ---------- */

  function renderArticles(articles) {
    var list = document.getElementById("article-list");
    if (!list) return;
    articles.forEach(function (a) {
      var item = el("article", "article-item");
      item.setAttribute("role", "button");
      item.setAttribute("tabindex", "0");
      item.dataset.id = a.id;
      item.innerHTML =
        '<div class="article-date">' + esc(a.date) + "</div>" +
        '<div><h3 class="article-title">' + esc(a.title) + "</h3>" +
        '<p class="article-summary">' + esc(a.summary) + "</p>" +
        '<div class="article-tags">' +
        a.tags.map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") +
        "</div></div>" +
        '<div class="article-arrow">→</div>';
      item.addEventListener("click", function () { openArticle(a); });
      item.addEventListener("keydown", function (e) {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openArticle(a); }
      });
      list.appendChild(item);
    });
  }

  /* ---------- 渲染：动态列表 ---------- */

  function renderMoments(moments) {
    var list = document.getElementById("moment-list");
    if (!list) return;
    moments.forEach(function (m) {
      var card = el("article", "moment-card");
      card.dataset.id = m.id;
      card.setAttribute("tabindex", "0");
      card.innerHTML =
        '<div class="moment-date">' + esc(m.date) + "</div>" +
        '<div class="moment-content">' + esc(m.content) + "</div>" +
        '<div class="moment-tags">' +
        (m.tags || []).map(function (t) { return '<span class="tag">' + esc(t) + "</span>"; }).join("") +
        "</div>";
      // 点击仅用于 hash 定位高亮，不做弹层
      card.addEventListener("click", function () {
        location.hash = "moment-" + m.id;
      });
      list.appendChild(card);
    });
  }

  /* ---------- 渲染：技能分组 ---------- */

  function renderSkills(skills) {
    var wrap = document.getElementById("skills-groups");
    if (!wrap) return;
    (skills.groups || []).forEach(function (g) {
      var group = el("div", "skill-group");
      group.appendChild(el("h3", "skill-group-title", esc(g.name)));
      g.items.forEach(function (s) {
        var item = el("div", "skill-item");
        item.innerHTML =
          '<div class="skill-head"><span>' + esc(s.name) + '</span><span class="skill-level">' +
          esc(s.level) + "%</span></div>" +
          '<div class="skill-bar"><div class="skill-fill" data-level="' +
          Number(s.level) + '"></div></div>';
        group.appendChild(item);
      });
      wrap.appendChild(group);
    });
    // 进入视口才播放进度条动画
    requestAnimationFrame(function () {
      var fills = wrap.querySelectorAll(".skill-fill");
      if (!("IntersectionObserver" in window)) {
        fills.forEach(function (f) { f.style.width = f.dataset.level + "%"; });
        return;
      }
      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) {
              en.target.style.width = en.target.dataset.level + "%";
              io.unobserve(en.target);
            }
          });
        },
        { threshold: 0.4 }
      );
      fills.forEach(function (f) { io.observe(f); });
    });
  }

  /* ---------- 渲染：社交链接 ---------- */

  function renderSocials(socials) {
    var wrap = document.getElementById("social-links");
    if (!wrap) return;
    socials.forEach(function (s) {
      var icon = ICONS[s.icon] || ICONS.pen;
      var a = el(
        "a",
        "social-link",
        icon + "<span>" + esc(s.name) + "</span>"
      );
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      wrap.appendChild(a);
    });
  }

  /* ---------- 文章弹层 ---------- */

  var modal, modalTitle, modalMeta, modalContent;
  var lastFocused = null;
  var articlesData = [];

  function openArticle(a) {
    if (!modal) return;
    lastFocused = document.activeElement;
    modalTitle.textContent = a.title;
    modalMeta.textContent = a.date + " · " + a.tags.join(" / ");
    modalContent.textContent = a.content;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    document.querySelector(".modal-close").focus();
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.body.style.overflow = "";
    if (lastFocused && lastFocused.focus) lastFocused.focus();
    lastFocused = null;
  }

  function initModal() {
    modal = document.getElementById("article-modal");
    if (!modal) return;
    modalTitle = document.getElementById("modal-title");
    modalMeta = document.getElementById("modal-meta");
    modalContent = document.getElementById("modal-content");
    modal.querySelector(".modal-backdrop").addEventListener("click", closeModal);
    modal.querySelector(".modal-close").addEventListener("click", closeModal);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") closeModal();
    });
  }

  /* ---------- hash 定位分享 ---------- */

  function handleHash() {
    var hash = location.hash;
    if (!hash) return;

    if (hash.indexOf("#article-") === 0) {
      var articleId = hash.slice("#article-".length);
      var article = articlesData.filter(function (a) { return a.id === articleId; })[0];
      if (article) openArticle(article);
    } else if (hash.indexOf("#moment-") === 0) {
      var momentId = hash.slice("#moment-".length);
      var card = document.querySelector('.moment-card[data-id="' + momentId + '"]');
      if (card) {
        card.scrollIntoView({ behavior: "smooth", block: "center" });
        card.classList.add("flash");
        setTimeout(function () { card.classList.remove("flash"); }, 2500);
      }
    }
  }

  /* ---------- 导航当前栏目高亮（scroll spy） ---------- */

  function initScrollSpy() {
    var links = Array.prototype.slice.call(document.querySelectorAll(".nav-link"));
    if (!links.length) return;
    var sections = links
      .map(function (l) { return document.querySelector(l.getAttribute("href")); })
      .filter(Boolean);
    if (!sections.length) return;

    // 判定带：视口 40% 高度线——最后一条越过该线的区块即当前栏目；
    // 页面滚到底时强制高亮最后一块（解决「联系」在页尾够不着判定带的问题）
    var BAND = 0.4;

    function setActive(id) {
      links.forEach(function (l) {
        l.classList.toggle("active", l.getAttribute("href") === "#" + id);
      });
    }

    function computeActive() {
      var docEl = document.documentElement;
      var maxScroll = docEl.scrollHeight - window.innerHeight;
      if (window.scrollY >= maxScroll - 4) {
        setActive(sections[sections.length - 1].id);
        return;
      }
      var bandY = window.innerHeight * BAND;
      var current = sections[0].id;
      sections.forEach(function (s) {
        if (s.getBoundingClientRect().top <= bandY) current = s.id;
      });
      setActive(current);
    }

    var ticking = false;
    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        computeActive();
      });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    computeActive();
    // 带 hash 直接打开时，fragment 滚动发生在监听器注册之前——补一次判定
    if (location.hash) {
      setTimeout(computeActive, 200);
    }
  }

  /* ---------- 启动 ---------- */

  function boot() {
    initModal();
    fetch("data/profile.json", { cache: "no-cache" })
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (data) {
        fillFields(data);
        renderProjects(data.projects || []);
        renderArticles(data.articles || []);
        articlesData = data.articles || [];
        renderMoments(data.moments || []);
        renderSkills(data.skills || { groups: [] });
        renderSocials((data.profile && data.profile.socials) || []);
        initScrollSpy();
        // 渲染完成后处理 hash 定位
        handleHash();
        // 监听 hashchange（运行中复制链接生效）
        window.addEventListener("hashchange", handleHash);
      })
      .catch(function (err) {
        console.error("[app] 数据加载失败：", err);
        var list = document.getElementById("article-list");
        if (list) {
          list.innerHTML =
            '<p class="article-summary" style="text-align:center">内容加载失败：' +
            esc(err.message) +
            '。请通过本地静态服务器访问（如 <code>python -m http.server</code>），直接双击打开文件时浏览器会拦截 JSON 请求。</p>';
        }
      });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
