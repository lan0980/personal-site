# 个人作品集网站

纯静态、数据驱动的个人作品集站点——**改一个 `data/profile.json` 即可更新全站内容**，零后端、零构建、零数据库，整个 `public/` 目录丢到任意静态服务器即可上线。

---

## 目录结构

```
个人网站/
├── public/                  # 对外访问的静态文件（整个目录即站点根）
│   ├── index.html           # 唯一页面：导航 + 首屏（左分栏）+ 作品 + 动态 + 长文 + 关于 + 联系 + 页脚 + 长文弹层
│   ├── css/style.css        # 样式系统（CSS 变量配色，响应式断点 960/640px；首屏分栏 + 锚点 scroll-padding）
│   ├── js/app.js            # 数据驱动渲染：fetch profile.json → 渲染各区块；动态卡片；长文弹层；hash 深链路由；scroll spy；技能条动画
│   ├── data/profile.json    # 全部内容数据源（个人信息/项目/动态/长文/技能/页脚）
│   └── assets/
│       ├── images/          # 本地 SVG 占位图（avatar.svg、project-1~3.svg），可替换为真实照片
│       └── icons/           # 预留：本地 SVG 图标目录（当前社交图标以内联 SVG 形式写在 app.js 的 ICONS 表）
├── docs/architecture.md     # 架构文档（数据流 / 模块 / 权限安全 / 部署运维 / 性能兼容）
└── README.md
```

---

## 本地运行

> ⚠️ **不要直接双击 `index.html`**：`file://` 协议下浏览器会拦截 JSON 的 `fetch`，页面会白屏/加载失败。请用任意静态服务器：

```bash
# 方式一：Python（3.7+，无需安装依赖）
python -m http.server 8080 --directory public

# 方式二：Node.js
npx serve public
```

然后浏览器打开 <http://localhost:8080>。

---

## 部署

### 方式一：云服务器 + Nginx（2C2G / 2C4G 均可）

静态站点几乎不吃资源，2C2G 足够；2C4G 更宽裕。站点根指向 `public/`：

```nginx
server {
    listen 80;
    server_name your-domain.com;          # 换成你的域名
    root /var/www/portfolio/public;       # 整个 public/ 目录即站点根
    index index.html;

    # 压缩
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

    # 内容数据源：不缓存，改完即生效
    location = /data/profile.json {
        add_header Cache-Control "no-cache";
    }
}
```

HTTPS：证书用 Let's Encrypt（`certbot --nginx -d your-domain.com`），80 端口重定向到 443。

### 方式一补充：与 API 网关管理网站同机共存（待确认）

> ⚠️ 实际域名、网关端口、证书现状、磁盘余量**待站长确认后执行**；以下命令中 `示例域名.com` 与 `/var/www/personal-site` 均为占位符。

个人站与 API 网关管理网站同机时，用**子域名独立 server block**隔离，只追加配置、不触碰网关现有配置：

```nginx
# /etc/nginx/conf.d/personal-site.conf（仅新增本文件）
server {
    listen 443 ssl;
    server_name home.示例域名.com;          # 个人站子域名（占位，待确认）
    root /var/www/personal-site;           # 个人站站点根（占位，待确认）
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

- 网关管理网站的 server block、端口、路由一律不动；个人站独立 `server_name` + 独立 `root`，`nginx -t` 通过后 `nginx -s reload` 生效。
- 证书：`certbot --nginx -d home.示例域名.com` 为子域名单独签发，与网关证书互不影响。
- 更新：本地改 `profile.json` / 资源 → `rsync -avz --delete public/ user@host:/var/www/personal-site/` → 刷新页面（HTML/JSON no-cache，改完即见）。
- 回滚：rsync 前把当前目录备份为 `/var/www/personal-site.bak.<日期>`，改坏一条命令即可回滚。

### 方式二：对象存储 / OSS / COS

Bucket 开启静态网站托管，站点根设为 `public/`，上传整个目录，绑定自定义域名 + 证书。更新内容 = 重新上传 `profile.json`（记得在控制台刷新/配置 `no-cache` 缓存规则）。

### 方式三：Vercel / GitHub Pages

仓库根目录设为 `public/`（Vercel 的 Output Directory；GitHub Pages 选 `public/` 为分支根或用 Pages → /docs 式子目录配置）。自动 HTTPS，全球 CDN，改完推送即部署。

---

## 内容编辑指南

所有内容都在 `public/data/profile.json`，**改完保存、刷新页面即生效**（JS 带 `cache: "no-cache"`）。字段与页面区块的对应关系：

| JSON 字段 | 页面位置 | 说明 |
| --- | --- | --- |
| `profile.name` | 首屏大标题 | 姓名 |
| `profile.title` | （预留字段，当前版本未渲染） | 职位定位，可自行接入 `<title>` 或副标题 |
| `profile.tagline` | 首屏定位语 | 一句话定位 |
| `profile.bio` | 首屏简介 | 80 字以内自我介绍 |
| `profile.bioLong` | 关于区块 | 200 字左右详细介绍，`\n` 分段 |
| `profile.avatar` | 首屏头像 | 图片路径，如 `assets/images/avatar.svg` |
| `profile.email` | 联系区块 | 邮箱文本（渲染为 `#contact-email` 锚点文本；目前未拼接 `mailto:`，如需点击发信可自行在 `app.js` 的 `fillFields` 中补 `href`） |
| `profile.socials[]` | 联系区块 | `{name, url, icon}`；`icon` 对应 `app.js` 中 `ICONS` 表的 key（github/pen/play…） |
| `projects[]` | 作品区块 | `{id, title, category, year, cover, tags[], summary, link, role, outcome, links[]}`，数组顺序即展示顺序。`role` = 我负责什么；`outcome` = 真实成果（可缺省，缺省不渲染）；`links[]` = 演示/源码链接，**为空数组或字段缺失时整个链接入口自动隐藏**（不再有 `#` 占位入口）；`link` 为旧字段，向后兼容 |
| `skills.groups[]` | 关于区块技能条 | `{name, items[{name, level}]}`，`level` 为 0–100 整数 |
| `articles[]` | 长文区块（#articles，section-sub 标 LONG-FORM）列表 + 弹层 | `{id, title, date, tags[], summary, content}`；`content` 用 `\n` 分段（`\n\n` 空行分段） |
| `moments[]` | 动态区块（#moments）卡片 | `{id, date, tags[], content}`；短动态 **≤200 字**，页内直读卡片，不走弹层 |
| `footer.copyright` | 页脚 | 版权行文本 |

示例——新增一篇文章：

```json
{
  "id": "a4",
  "title": "我的新文章",
  "date": "2026-12-01",
  "tags": ["随笔", "前端"],
  "summary": "一句话摘要。",
  "content": "正文第一段。\n\n正文第二段。"
}
```

示例——新增一个作品：

```json
{
  "id": "p4",
  "title": "新项目",
  "category": "Web 应用",
  "year": "2026",
  "cover": "assets/images/project-4.svg",
  "tags": ["Vue", "Node.js"],
  "summary": "一句话项目摘要。",
  "role": "前端开发 / 交互设计",
  "outcome": "上线 3 个月沉淀 2k 用户，日活提升 18%",
  "links": [
    { "label": "演示", "url": "https://example.com/demo" },
    { "label": "源码", "url": "https://github.com/you/project-4" }
  ]
}
```

示例——新增一条动态：

```json
{
  "id": "m1",
  "date": "2026-12-03",
  "tags": ["动态", "前端"],
  "content": "短动态正文，200 字以内，页内直读卡片。"
}
```

> **hash 分享定位**：长文分享 `#article-a1`（打开自动弹层该篇）；动态分享 `#moment-m1`（自动滚动定位并 flash 高亮）。支持 `hashchange`，页面内切换锚点同样生效。

> 结构层面改动（加区块、改样式）才需要动 `index.html` / `css/` / `js/`；纯内容更新永远只改 `profile.json`。

---

## 素材来源与授权

| 素材 | 当前文件 | 来源 / 站点 | 授权类型 | 署名要求 |
| --- | --- | --- | --- | --- |
| 头像 / 项目封面占位图 | `assets/images/avatar.svg`、`project-1~3.svg` | 本地生成（自创） | 自创，无版权约束 | 无 |
| 社交图标 | `js/app.js` 内联 SVG（`ICONS` 表） | Tabler Icons（tabler.io/icons） | MIT，可商用 | 无需署名（保留 MIT 许可声明即可） |
| 字体 | `css/style.css` 字体栈 Inter + Noto Sans SC | Inter（rsms.me/inter）、Noto Sans SC（Google Fonts） | SIL Open Font License（OFL），可商用可嵌入 | 无需署名（随分发保留许可文本即可） |
| 后续替换图片 | 下载后放入 `assets/images/` | Unsplash（unsplash.com） | 免费商用，一般无需署名 | 一般无需；含人脸照片注意肖像授权 |
| 后续替换图片 | 下载后放入 `assets/images/` | Pexels（pexels.com） | 免费商用（类 CC0 政策） | 一般无需；含人脸照片注意肖像授权 |
| 后续替换图片 | 下载后放入 `assets/images/` | Pixabay（pixabay.com） | 免费商用（类 CC0 政策） | 一般无需；含人脸照片注意肖像授权 |
| 将来批量取图标 | 下载后放入 `assets/icons/` | Tabler / Phosphor / Heroicons / SVG Repo | MIT / CC0 | 无需署名（保留各库许可声明） |

**图片使用规则**：必须下载到 `assets/images/` 本地引用，**禁止页面外链远程图片**（远程图随时可能失效/防盗链裂图）。含人脸的照片注意肖像授权。字体如需在线加载 Google Fonts，注意国内访问可用性问题，建议把字体文件本地化到 `assets/fonts/` 再在 `style.css` 中 `@font-face` 引用。

---

## 常见问题

### 1. 双击 `index.html` 打开是白屏 / 加载失败？

**原因**：`file://` 协议下浏览器安全策略拦截 `fetch("data/profile.json")`，数据加载失败，页面内容渲染不出来。

**解法**：用静态服务器启动（见「本地运行」）：

```bash
python -m http.server 8080 --directory public
# 或
npx serve public
```

然后访问 <http://localhost:8080>。（app.js 失败兜底会在动态/长文区显示同样提示。）

### 2. 图片不显示 / 想换成真实照片？

1. 把新图下载到 `public/assets/images/`（命名随意，如 `avatar-real.jpg`）；
2. 修改 `profile.json`：`profile.avatar` 改为新路径；作品的 `cover` 字段同理；
3. 保存刷新即可。图片建议压缩到 WebP/JPG，长边 ≤1600px，体积 ≤300KB。

### 3. 改完 `profile.json` 页面没变化？

按顺序排查：

1. **浏览器缓存**：强刷一次 `Ctrl + F5`（或 DevTools → Network → Disable cache）。app.js 的 fetch 已带 `cache: "no-cache"`，正常无需此步；
2. **路径**：确认改的是 `public/data/profile.json`（站点根下的 `data/`，不是别的副本）；
3. **JSON 语法**：多了逗号/中文引号会导致 `res.json()` 解析失败，页面会停在加载失败提示——用 JSON 校验器过一遍；
4. **服务端缓存**：Nginx 配置里 `/data/profile.json` 已设为 `no-cache`；若走对象存储/CDN，在控制台刷新该文件的缓存，或确认缓存规则没把它缓存 7 天。

### 4. 想加一个新社交平台，但 `ICONS` 表里没有图标？

从 Tabler Icons（tabler.io/icons，MIT）复制对应 SVG 的 `<path>`，加进 `js/app.js` 的 `ICONS` 表（key 用小写英文），再在 `profile.json` 的 `socials[].icon` 里引用该 key。批量取图标也可直接下载到 `assets/icons/` 本地引用。

### 5. 怎么隐藏某个作品的链接入口？

把该项目的 `links` 设为空数组 `[]`（或删除该字段）——渲染时整个链接入口自动隐藏，不再出现 `#` 占位入口；`role` / `outcome` 缺省同理不渲染。

### 6. 封面图怎么替换？

1. 新图下载到 `public/assets/images/`（如 `project-4-real.jpg`，建议 WebP/JPG，长边 ≤1600px、≤300KB）；
2. 修改 `profile.json` 对应作品的 `cover` 字段指向新路径；
3. 保存刷新。**封面缺失或路径写错时，卡片自动渲染占位块（`.cover-placeholder`），不会裂图或塌陷**——放心先上线、后补图。
