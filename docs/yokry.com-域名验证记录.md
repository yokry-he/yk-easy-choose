# yokry.com 域名验证记录

2026 年 12 月 11 日（北京时间）。目标实例公网 IPv4 为 `111.228.47.41`。根域解析和公网 HTTPS 已通过复核。当前根路径暂时跳到菜谱管理后台，个人主站首页和项目路径方案已交由独立会话讨论。应用运维和正式小程序配置见[京东云 Docker 部署记录](京东云Docker部署记录.md)。

## DNS 解析

新增前，京东云控制台显示该域名的解析列表为空。从目标实例直查 `freens1.jdgslb.com` 和 `freens2.jdgslb.com`，根域的 A、AAAA 和 CAA 查询均返回权威 `NOERROR`，答案数为 0。开发机直接发送的明文 A 查询曾返回 `198.18.0.170`，与目标实例直查权威 DNS 的结果不一致，以下以权威查询和公共 DNS 的 HTTPS 查询复核。[京东云添加解析记录说明](https://docs.jdcloud.com/cn/jd-cloud-dns/domain-record-add)

域名会话在京东云控制台执行了以下操作：

1. 打开「云解析 DNS → 我的域名 → `yokry.com` → 域名解析」，确认解析记录列表为空。
2. 点击「添加解析」，主机记录留空，使用表单注明的默认值 `@`。记录类型选 `A`，使用手动填写记录值的方式，输入 `111.228.47.41`。解析线路为默认，TTL 保留 10 分钟。
3. 保存后检查列表，确认只有下表一条记录，状态为「运行」。此次操作范围为 `yokry.com` 根域 A 记录。
4. 从目标实例再次直查两台权威 DNS，均得到 `yokry.com. 600 IN A 111.228.47.41`。开发机通过阿里公共 DNS 的 HTTPS 接口也得到同一地址。此前缓存的空响应可能在缓存过期前继续出现。

| 主机记录 | 类型 | 解析线路 | 记录值 | TTL |
| --- | --- | --- | --- | --- |
| `@` | `A` | 默认 | `111.228.47.41` | 600 秒 |

## ICP 备案

在「备案服务 → 备案管理 → 备案信息」找到 `yokry.com`。控制台显示服务类型为「网站」、服务名称为「尤可为·行于途」、备案号为 `豫ICP备2026018148号-2`，状态为「正常」。本次核对依据为京东云备案管理。工信部公开查询未取得独立结果。用户随后确认继续以「尤可为·行于途」作为个人主站，将点兵点将作为主站的一个项目，沿用现有备案安排。[京东云备案管理](https://record-console.jdcloud.com/overview) · [工信部 ICP 备案查询](https://beian.miit.gov.cn/)

## HTTPS 接入前检查

| 核对项 | 实测结果 |
| --- | --- |
| TCP 80 | Nginx 在 `0.0.0.0:80` 监听。公网带 `Host: yokry.com` 的请求返回 HTTP `200`，页面标题为「没有找到站点」，实际命中默认站点。 |
| TCP 443 | 主机没有监听进程，公网 TLS 握手未完成。主机 UFW 已允许 80 和 443，当时未核对云侧防火墙规则。 |
| 已有证书 | 已加载的 Nginx 配置中未找到 `yokry.com` 站点或证书指令，在 Let's Encrypt 和宝塔的该域名常用证书目录也未发现证书。 |
| ACME | 云主机访问 Let's Encrypt 测试环境目录返回 HTTP `200`。主机 PATH 中未找到 `certbot`。 |

## 证书签发与 Nginx 接入

1. 主会话为 `yokry.com` 添加宝塔 Nginx 虚拟主机。为 HTTP-01 开放 `/.well-known/acme-challenge/`，Certbot 的 `webroot` 为 `/opt/yk-easy-choose-acme`。Let's Encrypt 通过公网 80 端口读取验证文件，验证域名控制权后签发证书。[Let's Encrypt 验证方式](https://letsencrypt.org/docs/challenge-types/)
2. 域名会话在中间复核时看到 Nginx 已识别 `server_name yokry.com`，HTTP 根路径返回 `404`。此时 Let's Encrypt 证书已在 `/etc/letsencrypt/live/yokry.com/`，配套私钥匹配，Nginx 尚未监听 443。因此公网 HTTPS 在这一阶段仍无法握手。
3. 主会话完成 Nginx 的 `443 ssl` 监听，绑定该证书及配套私钥，设置 HTTP 跳转 HTTPS。域名会话随后复查 `nginx -t` 通过、80 和 443 均在监听，OpenSSL 证书链和域名验证通过。证书仅包含 `yokry.com`，到期时间为 2027 年 3 月 11 日 00:38:07（北京时间）。[京东云 Nginx 证书安装说明](https://docs.jdcloud.com/cn/ssl-certificate/ssl-nginx)
4. 域名会话确认 `certbot.timer` 处于活动状态。主会话已验证模拟续期通过，并配置在成功续期后重载 Nginx。本次文档复核使用只读检查。[部署记录中的证书续期说明](京东云Docker部署记录.md#62-日常运营与更新)

现有证书可以覆盖 `yokry.com` 下的主站、项目页面和 API 路径。若将来采用另一个主机名，证书需要覆盖该主机名。曾讨论的其他来源包括 ZeroSSL 和京东云 SSL 数字证书。[Let's Encrypt 申请说明](https://letsencrypt.org/getting-started/) · [ZeroSSL ACME](https://zerossl.com/features/acme) · [京东云 SSL 数字证书](https://docs.jdcloud.com/cn/ssl-certificate/learning)

## 公网验收结果

以下请求使用 `yokry.com` 的主机名和目标公网 IPv4。HTTPS 请求通过系统证书校验。

| 实测请求 | 结果 |
| --- | --- |
| `http://yokry.com/` | `301`，跳转至 `https://yokry.com/`。 |
| `https://yokry.com/` | `302`，暂时跳转至 `/admin/`。 |
| `https://yokry.com/admin/` | `302`，跳转至后台登录页。 |
| `https://yokry.com/api/v1/catalog/` | `200`，返回 `application/json`。 |

## 个人主站与项目链接表方案

按用户要求创建了「个人网站项目路径与链接管理」独立会话，交接了已有域名、HTTPS、临时路由、主站名称和备案安排。下表是交接时提出的路径方案，实施与迁移待该会话确认。

| 用途 | 建议路径 |
| --- | --- |
| 「尤可为·行于途」主站 | `/` |
| 公开项目列表 | `/projects/` |
| 点饼点酱项目入口 | `/wx-easy-choose/` |
| 点饼点酱公开 API | `/wx-easy-choose/api/` |

每个项目使用一个固定前缀，项目展示名可以独立调整。若目录接口沿用现有 `v1`，迁移后的候选地址为 `/wx-easy-choose/api/v1/catalog/`。迁移计划需要核对现有 `/api/v1/catalog/` 的调用方、小程序 API 基址、静态资源路径和后台访问边界，再确定旧地址的兼容方式。

建议先用一份可版本管理的项目清单，每个项目记录名称、固定前缀、入口、API 入口、状态和是否公开。主站项目页可根据公开字段生成，减少重复维护。是否要加一个登录后可编辑的界面，取决于以后更新频率和希望采用的编辑方式。链接表本身用于登记地址，Nginx 路由由部署配置维护。

## 复核命令

在可直连权威 DNS 的环境执行前两条。在公网执行其余命令。`--resolve` 固定探测目标 IP，同时保留 HTTP Host、TLS SNI 和证书校验，便于把 DNS 查询结果与目标实例的响应分别复核。

```sh
dig @freens1.jdgslb.com yokry.com A +norecurse +noall +answer
dig @freens2.jdgslb.com yokry.com A +norecurse +noall +answer
curl --noproxy '*' -sSI --resolve yokry.com:80:111.228.47.41 http://yokry.com/
curl --noproxy '*' -sSI --resolve yokry.com:443:111.228.47.41 https://yokry.com/
curl --noproxy '*' -fsS -o /dev/null -w '%{http_code} %{content_type}\n' \
  --resolve yokry.com:443:111.228.47.41 https://yokry.com/api/v1/catalog/
```
