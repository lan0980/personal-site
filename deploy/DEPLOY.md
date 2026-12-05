# 部署手册 · 个人网站与 API 网关共存（2C4G 服务器）

## 隔离原则（务必遵守）

服务器上已运行 API 网关管理网站。本部署**只追加**，不动任何现有配置：

- 只新增 `/etc/nginx/conf.d/personal-site.conf`（独立 server block）；
- 不修改、不删除网关的 server 配置、端口、证书；
- 站点内容与网关**完全隔离**：独立目录、独立 server_name、独立缓存策略；
- 凭据零共享：个人站不接触网关的任何密钥/接口。

## 上传前需要确认的信息（4 项）

| # | 待确认 | 填入位置 |
|---|---|---|
| 1 | 子域名（如 home.你的域名.com，需 DNS A 记录指向服务器） | nginx 配置 server_name / deploy.sh |
| 2 | 服务器 SSH（用户/地址/端口） | deploy.sh 顶部 |
| 3 | 证书现状（certbot 已装？现有证书流程？） | 步骤 4 |
| 4 | 磁盘余量（`df -h`，50GB 里网关占多少） | 无需填，先查 |

## 部署步骤（任选其一）

### 方式 A：跑脚本（推荐）

1. 服务器预检（只读，不改任何东西）：
   ```bash
   ssh root@服务器 'df -h; nginx -v; which certbot; ls /etc/nginx/conf.d/'
   ```
2. 填好 `deploy.sh` 顶部 4 个变量与 nginx 配置里的 `server_name`；
3. 本地执行 `bash deploy/deploy.sh`（Windows 用 Git Bash / WSL）。

### 方式 B：手动逐步

1. 上传：`scp -r public/* root@服务器:/var/www/personal-site/public/`（先 mkdir）；
2. 放配置：把 `nginx-personal-site.conf` 内容写入 `/etc/nginx/conf.d/personal-site.conf`，改 server_name；
3. `nginx -t && systemctl reload nginx`（-t 失败则 reload 不执行，现有服务不受影响）；
4. DNS：把子域名 A 记录指向服务器 IP；
5. 证书：`certbot --nginx -d 子域名 --redirect`（走现有 certbot 流程，不碰网关证书）；
6. 验证：`curl -I http://子域名/` → 200；手机打开看移动端；`#moment-m1` 深链可用。

## 更新内容（日常）

改 `public/data/profile.json` 或素材后：

```bash
scp public/data/profile.json root@服务器:/var/www/personal-site/public/data/
# 或整目录覆盖（脚本自动留 .bak.<日期> 上一版）
```

JSON/HTML 带 no-cache，刷新即生效；静态资源 1 天缓存，强刷 Ctrl+F5。

## 回滚

```bash
ssh root@服务器 'mv /var/www/personal-site/public /var/www/personal-site/public.bad && mv /var/www/personal-site/public.bak.<日期> /var/www/personal-site/public && nginx -t && systemctl reload nginx'
```

## 验收清单

- [ ] `curl -I` 返回 200，页面正常渲染
- [ ] 手机 390px 单列无横向溢出
- [ ] `#moment-m1` / `#article-a2` 深链直达
- [ ] API 网关管理网站访问不受影响（对照原有域名/端口）
- [ ] 证书有效（https 访问无警告）
- [ ] 磁盘余量充足
