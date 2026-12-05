# 架构文档 · 个人作品集网站

纯静态站点：HTML + CSS + 原生 JavaScript，无构建、无框架、无后端。整个 `public/` 目录即站点根，可整目录托管到任意静态服务器、Nginx 或对象存储。

---

## 1. 架构总览

### 1.1 数据流（文字版数据流图）

```
浏览器
  │  GET http(s)://<host>/  （支持 #article-<id> / #moment-<id> 深链定位）
  ▼
index.html                  页面骨架：导航 + 首屏分栏 + 六个区块容器 + 页脚 + 长文弹层
  │  <script src="js/app.js" defer>   （defer，DOM 解析完再执行）
  ▼
app.js · boot()             启动入口
  │  fetch("data/profile.json", { cache: "no-cache" })
  ▼
data/profile.json           唯一内容数据源（个人信息 / 作品 / 动态 / 长文 / 技能 / 页脚）
  │
  ├─ fillFields(data)        → 填充 index.html 中的 data-field 占位
  │     profile.name / profile.tagline / profile.bio / profile.bioLong
  │     profile.email / footer.copyright
  │
  ├─ renderProjects(data.projects)   → #project-grid 作品卡片（role/outcome/links 新字段）
  ├─ renderMoments(data.moments)     → #moments-list 动态卡片（页内直读，无弹层）
  ├─ renderArticles(data.articles)   → #article-list 长文列表（点击 → 弹层）
  ├─ renderSkills(data.skills)       → #skills-groups 技能条（进入视口才播放动画）
  ├─ renderSocials(data.profile.socials) → #social-links 社交链接
  ├─ initHashRouter()                → #article-<id> 自动弹层 / #moment-<id> 滚动 flash 高亮
  └─ initScrollSpy()                 → 导航当前栏目高亮（scroll spy）
  ▼
DOM 渲染完成 → style.css 呈现（CSS 变量配色 + 960/640px 两档响应式）
```

失败路径：`fetch` 失败（如 `file://` 协议直接双击打开）时，`boot()` 的 `catch` 会在动态/长文列表区显示加载失败提示，并 `console.error` 记录原因。

hash 定位路径：`boot()` 渲染完成后调用 `initHashRouter()`——读取 `location.hash`，`#article-<id>` 命中 `articles[].id` 则自动打开该篇弹层；`#moment-<id>` 命中 `moments[].id` 则 `scrollIntoView` 定位到该卡片并加 flash 高亮；`hashchange` 事件实时响应，浏览器前进/后退、分享链接直达均可用。id 只与内部数据匹配，不匹配则忽略。

### 1.2 设计要点

- **数据驱动**：页面不含任何硬编码个人信息。姓名、定位、简介、邮箱、版权、作品、文章、技能、社交链接全部来自 `profile.json`，改一个 JSON 即可更新全站内容。
- **占位机制**：静态文本位置用 `data-field="profile.name"` 这类占位属性标记，由 JS 按 key 填充；动态列表（作品/文章/技能/社交）由 JS 生成 DOM。
- **单页结构**：导航 + 首屏（编辑型左分栏）+ 作品 + 动态 + 长文 + 关于 + 联系 + 页脚区块 + 一个长文弹层，全部在一个 `index.html` 内，锚点跳转 + scroll spy 高亮；`#article-<id>` / `#moment-<id>` 深链可直达对应内容。

---

## 2. 模块说明

### 2.1 `public/index.html` — 页面骨架

- 唯一页面，`lang="zh-CN"`，引入 `css/style.css`，`<script src="js/app.js" defer>`。
- 结构：`header.nav`（品牌 + 锚点导航：作品 / 动态 / 长文 / 关于 / 联系）→ `main`（`#hero`（hero-media 头像 + hero-copy 文字，底部 hero-hint 引导）/ `#projects` / `#moments` / `#articles`（section-sub 标 LONG-FORM）/ `#about` / `#contact` 六个 `section`）→ `footer.site-footer` → `#article-modal` 弹层（默认 `hidden`）。
- 首屏分栏：桌面端 hero-media（头像方块）居左、hero-copy（文字）居右；≤640px 时单列居中，头像在上文字在下。
- 静态文本位用 `data-field` 占位：`hero-name`、`hero-tagline`、`hero-bio`、`about-text`、`contact-email`、`footer-copyright`。
- 动态渲染容器（JS 填充）：`#project-grid`、`#moments-list`、`#article-list`、`#skills-groups`、`#social-links`。
- 弹层节点：`#article-modal` / `#modal-title` / `#modal-meta` / `#modal-content` / `.modal-close` / `.modal-backdrop`。

### 2.2 `public/css/style.css` — 样式系统

- **设计令牌**：`:root` 中以 CSS 变量定义配色（靛蓝主色 `#4653E8` + 珊瑚辅助色 `#FF6B5B` + 中性灰）、圆角 `--radius`、阴影 `--shadow/--shadow-hover`、字体栈 `--font-sans`（Inter → Noto Sans SC → PingFang SC → Microsoft YaHei → system-ui）。
- **响应式两档断点**：`max-width: 960px`（作品网格 3→2 列、关于双栏→单栏）；`max-width: 640px`（作品单列、动态卡片单列、长文条目纵向排列、页脚纵向、首屏单列居中）。
- **动效边界**：`@media (prefers-reduced-motion: reduce)` 全局关闭过渡/动画并把 `scroll-behavior` 改回 `auto`，尊重系统减弱动效设置。
- 其他：粘性导航 + `backdrop-filter` 毛玻璃；作品卡片 hover 上浮；技能条渐变填充；弹层 `max-height: 80vh` 内滚动；首屏左分栏（hero-media 头像方块左 / hero-copy 文字右，≤640px 单列居中）+ 底部 hero-hint 引导；`html { scroll-padding-top: 72px }` 锚点防遮挡；`a`/`button` `:focus-visible` 焦点环；封面缺失渲染 `.cover-placeholder` 占位块；`#moment-<id>` flash 高亮动画。

### 2.3 `public/js/app.js` — 数据驱动渲染

- **XSS 转义闸**：`esc()` 对 `& < > " '` 全部转义，所有来自 JSON 的文本（标题、摘要、标签、日期、正文）渲染前一律过这道闸；文章正文用 `textContent` 插入弹层，双保险。
- **图标表 `ICONS`**：社交图标以内联 SVG 形式写在 JS 表里（Tabler Icons 风格，MIT 协议），按 `profile.socials[].icon` 的 key 取用，取不到时回退 `pen`。
- **渲染函数**：`fillFields`（data-field 填充）、`renderProjects`（卡片 + `loading="lazy"` 懒加载封面；`role` 渲染「我负责什么」、`outcome` 渲染真实成果（可缺省，缺省不渲染该行）、`links[]` 渲染演示/源码链接入口——空数组或字段缺失时整个链接入口隐藏，不再生成 `#` 占位入口；封面缺失时渲染 `.cover-placeholder` 占位块）、`renderMoments`（动态卡片，页内直读，无弹层）、`renderArticles`（长文列表项带 `role="button"` + 键盘 Enter/Space 支持）、`renderSkills`、`renderSocials`（`target="_blank"` + `rel="noopener noreferrer"`）。
- **长文弹层**：点击/回车打开，标题/日期/标签/正文填充；点遮罩、点关闭按钮、按 `Escape` 均可关闭；打开时锁定页面滚动并聚焦关闭按钮，关闭后焦点返回触发元素（打开时记录 `document.activeElement`）。
- **hash 路由**：`initHashRouter()` 监听 `hashchange` 与初始加载——`#article-<id>` 匹配 `articles[].id` 后自动打开该篇弹层；`#moment-<id>` 匹配 `moments[].id` 后 `scrollIntoView` 定位并加 flash 高亮类；id 只与内部数据匹配，不匹配则忽略（hash 内容不进 DOM，不注入）。
- **scroll spy**：`IntersectionObserver`（`rootMargin: "-40% 0px -55% 0px"`）监听六个 section（含 `#moments`），命中时给对应导航链接加 `active`。
- **技能条动画**：`IntersectionObserver`（`threshold: 0.4`）进入视口才把 `.skill-fill` 宽度展开；老浏览器无 `IntersectionObserver` 时直接展开宽度（降级不阻塞）。
- **启动**：`boot()` 在 `DOMContentLoaded`（或已就绪）后执行；`fetch` 带 `cache: "no-cache"`，内容更新后无需清浏览器缓存即可看到新数据。

### 2.4 `public/data/profile.json` — 内容数据源

| 字段 | 内容 | 渲染到 |
| --- | --- | --- |
| `profile.name` | 姓名 | 首屏大标题 |
| `profile.title` | 职位定位（预留字段，当前版本未渲染） | — |
| `profile.tagline` | 一句话定位 | 首屏定位语 |
| `profile.bio` | 短简介（≤80 字） | 首屏简介 |
| `profile.bioLong` | 长简介（≈200 字，`\n` 分段） | 关于区块 |
| `profile.avatar` | 头像路径 | 首屏头像 |
| `profile.email` | 邮箱 | 联系区块 |
| `profile.socials[]` | `{name, url, icon}` 社交链接 | 联系区块 |
| `projects[]` | `{id, title, category, year, cover, tags[], summary, link, role, outcome, links[]}` | 作品卡片（`role` 我负责什么；`outcome` 真实成果可缺省；`links[]` 演示/源码链接，空数组或缺失则入口隐藏；`link` 为旧字段，向后兼容） |
| `skills.groups[]` | `{name, items[{name, level}]}` | 技能条 |
| `articles[]` | `{id, title, date, tags[], summary, content}` | 长文（#articles，section-sub 标 LONG-FORM）列表 + 弹层 |
| `moments[]` | `{id, date, tags[], content}`（短动态 ≤200 字） | 动态区块卡片（页内直读） |
| `footer.copyright` | 版权行 | 页脚 |

---

## 3. 权限与安全

### 3.1 访问边界

- **访客侧：公开只读**。无登录、无注册、无写接口，站点全部内容匿名可访问。
- **管理员侧（本期方案）**：静态站无后台，管理员 = 直接编辑 `data/profile.json`（内容资产）与 `index.html`（结构），通过 git 或网盘同步分发。文章正文用 `\n` 分段即可，无需富文本。

### 3.2 安全措施（代码内已实现）

- **XSS 防护**：所有 JSON 文本渲染前经 `esc()` 转义（`& < > " '`）；文章正文以 `textContent` 插入，不走 HTML 解析。即使 JSON 被注入脚本也只会被当纯文本显示。
- **无密钥**：前端不携带任何 API key、密码、token；无后端即无密钥泄露面。
- **外链安全**：社交链接统一 `target="_blank"` + `rel="noopener noreferrer"`，避免 `window.opener` 反向引用与钓鱼跳转。
- **链接入口降级**：作品 `links[]` 为空数组或字段缺失时，整个链接入口隐藏——不再渲染 `#` 占位入口，避免死链与误导点击；`role` / `outcome` 缺省时不渲染对应行，卡片其余部分不受影响。
- **封面占位降级**：`cover` 缺失或加载失败时渲染 `.cover-placeholder` 占位块，卡片布局不塌陷、不裂图。
- **hash 输入安全**：`#article-<id>` / `#moment-<id>` 只与 `profile.json` 内部 id 做字符串匹配，命中才动作；不匹配静默忽略。hash 内容不经 `innerHTML`，不构成注入面。
- **无跟踪**：不引入任何统计/广告脚本（后续如需统计，建议自托管 Umami/Plausible 之类的轻量方案，不放第三方 JS）。

### 3.3 备份建议

- **内容资产单独备份**：`data/profile.json` 与 `assets/`（图片/图标/字体）是"内容层"，与页面代码（`index.html` / `css/` / `js/`）分离，建议单独定期备份（如每周打包 zip + git 双份）。
- **回滚友好**：改坏 JSON 只需回滚该文件；页面结构改动走 git 提交历史。
- 部署侧备份：见第 4 节。

---

## 4. 部署与运维

### 4.1 静态托管（推荐）

`public/` 整个目录即站点根，丢到任意静态服务器即可：

- **Nginx**（云服务器 2C2G/2C4G 均可，静态站几乎不吃资源）：见 README.md 的配置示例（root 指向 `public/`，开启 gzip，静态资源缓存头，`profile.json` 走 `no-cache`）。
- **对象存储 / OSS / COS**：开启静态网站托管，绑定自定义域名。
- **Vercel / GitHub Pages / Netlify**：仓库根指向 `public/`（子目录部署），自动 HTTPS。

### 4.2 备份与更新

- 更新内容 = 改 `profile.json` → 同步到服务器 → 刷新页面（JS 带 `cache: "no-cache"`，无需清缓存）。同机与 API 网关共存时的 rsync 更新与回滚流程见 4.3。
- 服务器侧：nginx 配置 + `public/` 目录整体快照；对象存储侧版本控制/版本 ID。
- 域名与证书：Let's Encrypt 免费证书，90 天自动续期。

### 4.3 与 API 网关管理网站共存的部署

个人站与 API 网关管理网站同机部署时，**用子域名独立 server block 隔离**，不触碰网关现有配置：

```nginx
# /etc/nginx/conf.d/personal-site.conf —— 仅追加本文件，不改网关任何现有配置
server {
    listen 443 ssl;
    server_name home.示例域名.com;          # 个人站子域名（占位，待确认实际域名）
    root /var/www/personal-site;           # 个人站站点根（占位，待确认路径）
    index index.html;

    ssl_certificate     /etc/letsencrypt/live/home.示例域名.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/home.示例域名.com/privkey.pem;

    gzip on;
    gzip_types text/css application/javascript application/json image/svg+xml;
    gzip_min_length 1024;

    location / {
        try_files $uri $uri/ =404;
    }

    # 静态资源缓存 7 天
    location ~* \.(css|js|svg|png|jpg|jpeg|webp|woff2)$ {
        expires 7d;
        add_header Cache-Control "public";
    }

    # HTML 与内容数据源：不缓存，改完即生效
    location ~* \.html$ { add_header Cache-Control "no-cache"; }
    location = /data/profile.json { add_header Cache-Control "no-cache"; }
}
```

- **隔离原则**：网关管理网站（API 网关 + 管理后台）的 server block、端口、路由一律不动；个人站只新增一个独立 server block（独立 `server_name` + 独立 `root`），`nginx -t` 通过后 `nginx -s reload` 即可生效。
- **证书**：`certbot --nginx -d home.示例域名.com` 为子域名单独签发 Let's Encrypt 证书，与网关证书互不影响。
- **更新流程**：本地改 `profile.json` / 资源 → `rsync -avz --delete public/ user@host:/var/www/personal-site/` 覆盖 → 刷新页面（HTML/JSON no-cache，改完即见）。
- **回滚**：rsync 前把当前目录整体备份为 `/var/www/personal-site.bak.<日期>`（或软链切换到上一版本目录），改坏一条命令即可回滚。
- **待确认项（执行前需站长确认）**：实际域名（示例域名.com 为占位）、网关当前监听端口与是否占用 80/443、证书现状（是否已有 certbot/acme 环境）、服务器磁盘余量（rsync 备份目录需要空间）。

### 4.4 升级路径（何时考虑 Halo / WordPress）

当出现以下需求时，再考虑升级到带后台的 CMS：

- 需要富文本编辑器、多作者协作、文章草稿/定时发布；
- 需要评论、订阅、SEO 插件生态；
- 需要分类/标签体系超过 JSON 手维的舒适区。

可选方案：

| 方案 | 组成 | 说明 |
| --- | --- | --- |
| Halo | Docker + 数据库（MySQL/H2） | 国产轻量博客，静态风格主题与本设计接近 |
| WordPress | PHP + MySQL | 生态最大，主题/插件丰富 |

**升级前提**：2C4G 服务器需重新评估资源占用（数据库 + PHP/Java 运行时 + 反代），本方案零后端零数据库，2C2G 即可跑；CMS 方案建议至少 2C4G 且做好备份。迁移时 `profile.json` 的字段可直接映射成 CMS 的作者/文章数据。

---

## 5. 性能与兼容

### 5.1 零依赖

- 无构建工具、无框架、无包管理器、无 CDN 外链。全部资源本地化（字体走系统字体栈，图标内联 SVG，图片本地引用），加载链路短、无第三方阻塞。
- 页面为单 HTML + 单 CSS + 单 JS，首屏即可渲染（`defer` 脚本不阻塞解析）。

### 5.2 响应式

- 两档断点：`960px`（平板：作品 3→2 列、关于双栏→单栏）、`640px`（手机：作品单列、动态卡片单列、长文条目纵向、页脚纵向、导航紧凑、首屏单列居中）。
- 容器最大宽度 1080px，移动端 padding 自适应。

### 5.3 动效与可访问性

- `prefers-reduced-motion: reduce`：全局关闭过渡/动画、`scroll-behavior` 回退为 `auto`。
- 锚点防遮挡：`html { scroll-padding-top: 72px }`（固定导航高度 + 余量），锚点跳转与 `#moment-<id>` 定位均留出顶部空间。
- 焦点环：`a` / `button` 统一 `:focus-visible` 焦点环（键盘可见、鼠标不显示）；弹层打开期间焦点圈定在弹层内，关闭后焦点返回触发元素。
- 长文列表项 `role="button"` + `tabindex="0"`，支持 Enter/Space 键打开弹层；弹层可 Esc 关闭并管理焦点。
- 图片 `loading="lazy"` 懒加载；`alt` 文本由数据生成；封面缺失时 `.cover-placeholder` 占位块同样带可读文本。

### 5.4 兼容性

- 现代 evergreen 浏览器（Chrome/Edge/Firefox/Safari 近年版本）直接可用。
- 降级路径：无 `IntersectionObserver` 的老浏览器，技能条直接展开（不做进入视口动画）、scroll spy 跳过，其余功能不受影响。
- `fetch` + `defer` 为 ES5 语法兼容写法，无语法级新特性依赖。

### 5.5 无构建意味着什么

- 改完保存即生效，无编译/打包/哈希文件名环节；调试可直接在浏览器看源文件。
- 代价：无自动压缩/Tree-shaking——但站点体量小（单页 + 少量 SVG），手写 CSS/JS 已足够精简，无需引入构建链。
