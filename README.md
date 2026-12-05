# 个人作品集网站

线上站点：<https://home.lanbim.xyz>

轻量、公开只读、JSON 驱动的「个人主页 + 作品集 + 公开动态」——改一个 `data/profile.json` 即可更新全站内容，零后端、零构建、零数据库。

## 这是什么

一个纯静态个人作品集站点：访客打开首页即可浏览个人简介、作品卡片、短动态、长文随笔、技能与联系方式；管理员通过浏览器后台维护内容，无需碰服务器文件。

核心特点：

- **数据驱动**：全站内容（姓名、简介、作品、动态、文章、技能、社交链接）全部来自 `public/data/profile.json`，页面只是渲染器，改 JSON 即更新全站；
- **零依赖**：无构建工具、无前端框架、无 CDN 外链、无数据库，单 HTML + 单 CSS + 单原生 JS，丢到任意静态服务器即可上线；
- **手机优先**：960px / 640px 两档响应式断点，作品网格、首屏分栏、弹层均适配移动端；
- **安全默认**：所有 JSON 文本渲染前经 `esc()` 转义防 XSS；社交链接统一 `rel="noopener noreferrer"`；hash 深链只与数据内部 id 匹配，不注入 DOM。

## 整体框架

### 数据流

```
浏览器（访客）
  │  GET https://home.lanbim.xyz/
  ▼
Caddy（静态托管 + /admin/* 反代）
  ├─ 前台：public/ 目录即站点根，直接返回静态文件
  │     index.html ── defer 加载 ──▶ js/app.js
  │                                   │  fetch("data/profile.json", {cache:"no-cache"})
  │                                   ▼
  │                            data/profile.json（唯一内容数据源）
  │                                   ├─ fillFields()      填充 data-field 占位（姓名/简介/邮箱…）
  │                                   ├─ renderProjects() 作品卡片
  │                                   ├─ renderMoments()  动态卡片（页内直读）
  │                                   ├─ renderArticles() 长文列表（点击弹层）
  │                                   ├─ renderSkills()   技能条（进入视口才播放动画）
  │                                   ├─ renderSocials()  社交链接
  │                                   ├─ initHashRouter() #article-<id> / #moment-<id> 深链直达
  │                                   └─ initScrollSpy()  导航当前栏目高亮
  │
  └─ 后台：/admin/* ──反代──▶ admin.py（127.0.0.1:8081，systemd 服务 personal-admin）
                                   │  浏览器登录后编辑 profile.json / 站点内容
                                   ▼
                            public/data/profile.json（写入即生效，前台 no-cache 立即可见）
```

### 目录结构

```
personal-site/
├── README.md                  本说明
├── public/                    站点源码（整个目录即站点根）
│   ├── index.html             唯一页面：导航 + 首屏分栏 + 作品 + 动态 + 长文 + 关于 + 联系 + 页脚 + 长文弹层
│   ├── css/style.css          样式系统（CSS 变量配色，960/640px 两档响应式）
│   ├── js/app.js              数据驱动渲染（fetch profile.json → 渲染各区块；hash 路由；scroll spy）
│   ├── data/profile.json      全部内容数据源
│   └── assets/
│       ├── images/            本地 SVG 占位图（可替换为真实照片）
│       └── icons/             预留本地图标目录（当前社交图标内联在 app.js 的 ICONS 表）
├── docs/
│   ├── architecture.md        架构文档（数据流 / 模块 / 安全 / 部署运维 / 性能兼容）
│   ├── product-plan.md        产品方案（定位 / 信息架构 / 内容模型 / 验收标准）
│   ├── site-guide.md          站点使用文档（本地运行 / 部署 / 内容编辑指南 / FAQ）
│   └── optimize-prompt.md     站点优化提示词（设计约束与验收口径）
└── deploy/
    ├── DEPLOY.md              部署说明
    ├── deploy.sh              一键部署脚本
    └── nginx-personal-site.conf  Nginx 参考配置（子域名独立 server block 示例）
```

### 技术选型

| 层 | 选型 | 理由 |
| --- | --- | --- |
| 页面 | 单页 `index.html` + 锚点导航 | 内容量小，单页足够；锚点跳转 + scroll spy 高亮 |
| 渲染 | 原生 JS 数据驱动 | 零框架零构建，改 JSON 即更新；`defer` 不阻塞首屏 |
| 样式 | 原生 CSS + 变量令牌 | 靛蓝主色 `#4653E8` + 珊瑚辅助色 `#FF6B5B`；`prefers-reduced-motion` 全局降级 |
| 内容 | `profile.json` 单一数据源 | 内容层与代码层分离，改坏可单独回滚 |
| 图标 | 内联 SVG（MIT，Tabler 风格） | 无外链请求；图片本地化引用，禁止页面外链远程图 |

## 后台展示框架

线上部署采用「静态前台 + 轻量后台」双链路，同机共存互不干扰：

### 前台（访客侧，公开只读）

- Caddy 托管 `public/` 目录为站点根，HTTPS 终结；
- 无登录、无注册、无写接口，全部内容匿名可访问；
- 静态资源缓存 7 天；`profile.json` 与 HTML 走 `no-cache`，内容更新后刷新即见。

### 后台（管理员侧，浏览器管理）

- 入口：`https://home.lanbim.xyz/admin/`，登录后可编辑站点内容与 `profile.json`；
- 架构：Caddy 在站点块内以 `handle /admin/*` 反代到本机 `admin.py`（纯标准库 HTTP 服务，监听 `127.0.0.1:8081`），systemd 服务 `personal-admin` 常驻；
- 凭据与会话密钥独立存放于服务器 `admin-data/` 目录（密码为 salt:sha256 存储，会话为 HMAC 签名），权限隔离，不与站点文件混放；
- 管理员日常只通过浏览器后台编辑内容，不直接改服务器上的 `profile.json`；
- 前台静态文件与后台管理服务完全隔离：后台进程只监听本机回环地址，不暴露公网端口。

### 部署运维要点

- 更新内容 = 后台保存即生效（前台 no-cache）；结构改动走 git 提交历史；
- 回滚友好：`profile.json` 与页面代码分离，改坏内容只需回滚该文件；
- 服务器资源占用可忽略（纯静态 + 一个轻量 Python 服务），与同机其他站点无冲突。

## 快速开始

```bash
# 本地运行（不要直接双击 index.html，file:// 协议会拦截 fetch）
python -m http.server 8080 --directory public
# 浏览器打开 http://localhost:8080
```

## 内容编辑

所有内容都在 `public/data/profile.json`，字段与页面区块的对应关系、示例与 FAQ 见 [`docs/site-guide.md`](docs/site-guide.md)；整体架构细节见 [`docs/architecture.md`](docs/architecture.md)。

## 素材授权

头像与项目封面为本地生成 SVG；社交图标为 Tabler Icons（MIT）；字体栈 Inter + Noto Sans SC（SIL OFL）；后续替换图片建议下载到本地 `assets/images/` 引用。完整授权表见 [`docs/site-guide.md`](docs/site-guide.md)。