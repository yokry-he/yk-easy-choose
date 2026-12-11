# 路径带版本，已投放的图片保持字节不变。更新图片时使用新版本路径。
location ^~ /app-media/v1/ {
    alias /opt/yk-easy-choose-app-media/v1/;
    autoindex off;
    add_header Cache-Control "public, max-age=31536000, immutable";
}
