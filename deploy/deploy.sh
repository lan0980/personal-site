#!/usr/bin/env bash
# 个人网站 · 一键部署脚本（本地 Windows 侧执行）
# 前置：服务器已装 nginx；本机有 ssh/scp（Windows 10+ 自带 OpenSSH）
# 用法：改完下面 4 个变量后 bash deploy.sh
set -euo pipefail

SSH_USER="root"                          # ← 占位 1：SSH 用户
SSH_HOST="203.0.113.10"                  # ← 占位 2：服务器 IP
SSH_PORT="22"                            # ← 占位 3：SSH 端口
REMOTE_DIR="/var/www/personal-site"      # 站点目录（public 放它下面）
CONF_FILE="/etc/nginx/conf.d/personal-site.conf"

LOCAL_DIR="$(cd "$(dirname "$0")/.." && pwd)/public"

echo "==> 1/5 上传站点文件到 $SSH_USER@$SSH_HOST:$REMOTE_DIR"
ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "mkdir -p $REMOTE_DIR"
# 备份上一版（存在则留档，回滚用）
ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "if [ -d $REMOTE_DIR/public ]; then mv $REMOTE_DIR/public $REMOTE_DIR/public.bak.\$(date +%F); fi"
scp -P "$SSH_PORT" -r "$LOCAL_DIR" "$SSH_USER@$SSH_HOST:$REMOTE_DIR/public"

echo "==> 2/5 部署 Nginx 配置（仅新增，不动现有配置）"
scp -P "$SSH_PORT" "$(dirname "$0")/nginx-personal-site.conf" "$SSH_USER@$SSH_HOST:$CONF_FILE"

echo "==> 3/5 语法检查并 reload"
ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "nginx -t && systemctl reload nginx"

echo "==> 4/5 申请 HTTPS 证书（首次）"
ssh -p "$SSH_PORT" "$SSH_USER@$SSH_HOST" "certbot --nginx -d home.你的域名.com --redirect --agree-tos -m 你的邮箱@example.com --no-eff-email || true"

echo "==> 5/5 完成"
echo "站点目录: $REMOTE_DIR/public"
echo "回滚命令: ssh ... 'rm -rf $REMOTE_DIR/public && mv $REMOTE_DIR/public.bak.<日期> $REMOTE_DIR/public && nginx -t && systemctl reload nginx'"
echo "验证: curl -I http://home.你的域名.com/ 期望 200"
