"""从原型的实际数据和页面默认文案导出可重复导入的 MySQL 种子。"""
import base64
import subprocess
import tempfile
from catalog_data import ROOT, dump_catalog, load_catalog


def export_seed(starter_only=False):
    with tempfile.TemporaryDirectory() as compiled:
        subprocess.run([
            'tsc', str(ROOT / 'miniprogram/core/model.ts'), '--module', 'commonjs',
            '--target', 'es2019', '--strict', '--outDir', compiled
        ], check=True)
        return dump_catalog(load_catalog(compiled, starter_only)).encode('utf-8')


def print_mysql_seed(payload):
    encoded = base64.b64encode(payload).decode('ascii')
    # 独立种子表保存一份原型快照，后续后台迁移可以据此导入自己的业务表。
    print('''CREATE TABLE IF NOT EXISTS prototype_seed (
  seed_key VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY COMMENT '种子快照标识',
  payload JSON NOT NULL COMMENT '菜品、菜谱和文案的带版本快照',
  imported_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '最近写入时间'
) ENGINE=InnoDB COMMENT='原型初始化数据';''')
    print(f'''INSERT INTO prototype_seed (seed_key, payload)
VALUES ('prototype-v1', CONVERT(FROM_BASE64('{encoded}') USING utf8mb4)) AS incoming
ON DUPLICATE KEY UPDATE payload = incoming.payload;''')


if __name__ == '__main__':
    import argparse
    import sys

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--json', action='store_true', help='输出后台导入使用的 JSON 快照')
    parser.add_argument('--starter', action='store_true', help='只导出小程序随包目录')
    options = parser.parse_args()
    payload = export_seed(options.starter)
    if options.json:
        sys.stdout.buffer.write(payload)
    else:
        print_mysql_seed(payload)
