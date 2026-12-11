# 生产后台独立监听回环端口。删除此片段后，普通环境仍由原来的 location 服务。
location = /prod {
    return 308 /prod/;
}

location = /prod/admin/login/ {
    limit_req zone=yk_catalog_login burst=8 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:18081/admin/login/;
}

location = /prod/api/v1/auth/wechat/ {
    client_max_body_size 1k;
    limit_req zone=yk_wechat_login burst=8 nodelay;
    limit_req_status 429;
    proxy_pass http://127.0.0.1:18081/api/v1/auth/wechat/;
}

location = /prod/api/v1/auth/profile/ {
    client_max_body_size 1152k;
    proxy_pass http://127.0.0.1:18081/api/v1/auth/profile/;
}

location ^~ /prod/ {
    proxy_pass http://127.0.0.1:18081/;
}
