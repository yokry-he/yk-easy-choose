"""将已提交的菜谱内容同步到独立备库，并核对切换前的内容。"""

import json
from dataclasses import dataclass
from pathlib import Path

from django.core.management.color import no_style
from django.db import DatabaseError, connections, transaction
from django.db.migrations.recorder import MigrationRecorder

from .models import Content, Revision


CONTENT_FIELDS = ('key', 'kind', 'title', 'position', 'draft', 'updated_at', 'published_revision_id')
REVISION_FIELDS = ('id', 'content_id', 'payload', 'action', 'actor', 'created_at')


class CatalogMirrorError(Exception):
    """复制或一致性检查失败，原因可作为管理命令的错误消息。"""


@dataclass
class CatalogSnapshot:
    contents: dict
    revisions: dict


@dataclass(frozen=True)
class CatalogMirrorResult:
    contents: int
    revisions: int
    changed_contents: int = 0
    new_revisions: int = 0


def _database_identity(connection):
    config = connection.settings_dict
    name = str(config['NAME'])
    if connection.vendor == 'sqlite' and not (name == ':memory:' or name.startswith('file:')):
        name = str(Path(name).resolve())
    return config['ENGINE'], config['HOST'], str(config['PORT']), name


def _catalog_migrations(connection):
    alias = connection.alias
    try:
        if not connection.get_autocommit():
            raise CatalogMirrorError(f'数据库 {alias} 须完成提交后才能复制或校验。')
        if connection.vendor == 'mysql':
            # MySQL 的事务能力取决于业务表的实际存储引擎。
            with connection.cursor() as cursor:
                cursor.execute(
                    'SELECT ENGINE FROM information_schema.TABLES '
                    'WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (%s, %s)',
                    [Content._meta.db_table, Revision._meta.db_table],
                )
                engines = cursor.fetchall()
            if len(engines) != 2 or any(engine != 'InnoDB' for (engine,) in engines):
                raise CatalogMirrorError(f'数据库 {alias} 的内容表和修订表必须使用 InnoDB。')
        return set(MigrationRecorder(connection).migration_qs.filter(
            app=Content._meta.app_label,
        ).values_list('name', flat=True))
    except DatabaseError as error:
        raise CatalogMirrorError(f'读取数据库 {alias} 的菜谱迁移记录失败。') from error


def _snapshot(alias):
    contents, revisions = {}, {}
    # 一条查询读取内容和对应修订，避免两个 SELECT 之间发生发布而产生混合快照。
    revision_fields = [f'revisions__{field}' for field in REVISION_FIELDS]
    rows = Content.objects.using(alias).order_by().values_list(*CONTENT_FIELDS, *revision_fields)
    field_count = len(CONTENT_FIELDS)
    for row in rows.iterator(chunk_size=200):
        contents[row[0]] = dict(zip(CONTENT_FIELDS, row[:field_count]))
        if row[field_count] is not None:
            revisions[row[field_count]] = dict(zip(REVISION_FIELDS, row[field_count:]))
    return CatalogSnapshot(contents, revisions)


def _same_row(left, right, json_field):
    # Python 将 True 与 1 等同。用规范化后的 JSON 比较草稿和快照，同时忽略对象键顺序。
    return left == right and json.dumps(left[json_field], sort_keys=True) == json.dumps(right[json_field], sort_keys=True)


def _validate_release_pointers(snapshot):
    for key, content in snapshot.contents.items():
        release_id = content['published_revision_id']
        if release_id is None:
            continue
        revision = snapshot.revisions.get(release_id)
        if not revision or revision['content_id'] != key or revision['action'] == Revision.Action.WITHDRAW:
            raise CatalogMirrorError(f'主库内容 {key} 的当前发布版本无效。')


def _verify_snapshot(primary, standby):
    if primary.contents.keys() != standby.contents.keys():
        raise CatalogMirrorError('两库的内容标识集合不一致。')
    if primary.revisions.keys() != standby.revisions.keys():
        raise CatalogMirrorError('两库的修订标识集合不一致。')
    for key, primary_row in primary.contents.items():
        if not _same_row(primary_row, standby.contents[key], 'draft'):
            raise CatalogMirrorError(f'两库内容 {key} 的草稿、发布状态或其他字段不一致。')
    for key, primary_row in primary.revisions.items():
        if not _same_row(primary_row, standby.revisions[key], 'payload'):
            raise CatalogMirrorError(f'两库修订 {key} 的审计记录不一致。')


def _pending_rows(primary, standby):
    extra_contents = standby.contents.keys() - primary.contents.keys()
    extra_revisions = standby.revisions.keys() - primary.revisions.keys()
    if extra_contents or extra_revisions:
        raise CatalogMirrorError(f'备库有 {len(extra_contents)} 条独有内容和 {len(extra_revisions)} 条独有修订，已保留并停止复制。')

    for key, row in standby.revisions.items():
        if not _same_row(primary.revisions[key], row, 'payload'):
            raise CatalogMirrorError(f'备库修订 {key} 与主库的审计记录冲突，已停止复制。')

    changed = []
    for key, row in primary.contents.items():
        previous = standby.contents.get(key)
        if previous is not None and _same_row(row, previous, 'draft'):
            continue
        if previous is not None and (previous['kind'] != row['kind'] or previous['updated_at'] >= row['updated_at']):
            raise CatalogMirrorError(f'备库内容 {key} 的类型或修改时间发生冲突，已停止复制。')
        changed.append(row)
    added = [row for key, row in primary.revisions.items() if key not in standby.revisions]
    return changed, added


def _write_rows(target, existing, changed, added):
    contents = Content.objects.using(target)
    revisions = Revision.objects.using(target)
    # 内容与当前修订相互引用。先落内容身份，再插入修订，最后恢复发布指针和源库时间。
    contents.bulk_create([Content(**{**row, 'published_revision_id': None})
                          for row in changed if row['key'] not in existing])
    entries = [Revision(**row) for row in added]
    revisions.bulk_create(entries)
    for entry, row in zip(entries, added):
        entry.created_at = row['created_at']
    revisions.bulk_update(entries, ['created_at'])
    contents.bulk_update([Content(**row) for row in changed], list(CONTENT_FIELDS[1:]))


def mirror_catalog(source, target, *, verify_only=False):
    """从当前业务主库复制已提交内容。

    定时同步应串行运行。计划切换期间，先暂停业务写入并等待事务结束，
    再同步并执行校验，直到主备角色变更完成后恢复写入。
    """
    if source not in connections or target not in connections:
        raise CatalogMirrorError('请指定两个已配置的数据库别名。')
    primary_db, standby_db = connections[source], connections[target]
    if source == target or _database_identity(primary_db) == _database_identity(standby_db):
        raise CatalogMirrorError('源库和目标库必须是不同的数据库。')
    if primary_db.in_atomic_block or standby_db.in_atomic_block:
        raise CatalogMirrorError('请在业务事务提交后、独立事务中复制或校验。')
    primary_migrations = _catalog_migrations(primary_db)
    if not primary_migrations or primary_migrations != _catalog_migrations(standby_db):
        raise CatalogMirrorError('两库须应用一致的菜谱迁移后再复制或校验。')

    try:
        primary = _snapshot(source)
    except DatabaseError as error:
        raise CatalogMirrorError(f'读取主库 {source} 的菜谱快照失败。') from error
    _validate_release_pointers(primary)
    counts = {'contents': len(primary.contents), 'revisions': len(primary.revisions)}

    try:
        with transaction.atomic(using=target, durable=True):
            if verify_only:
                _verify_snapshot(primary, _snapshot(target))
                return CatalogMirrorResult(**counts)

            # 先锁住目标库现有内容行。并发首次写入同一标识时，由唯一约束拒绝并回滚。
            list(Content.objects.using(target).order_by('pk').select_for_update().values_list('pk', flat=True))
            standby = _snapshot(target)
            changed, added = _pending_rows(primary, standby)
            _write_rows(target, standby.contents, changed, added)
            _verify_snapshot(primary, _snapshot(target))
            if added:
                # PostgreSQL 显式主键不会推进 ID 序列。角色互换前校准到已写入的最大 ID。
                reset_sql = standby_db.ops.sequence_reset_sql(no_style(), [Revision])
                if reset_sql:
                    with standby_db.cursor() as cursor:
                        for sql in reset_sql:
                            cursor.execute(sql)
            return CatalogMirrorResult(**counts, changed_contents=len(changed), new_revisions=len(added))
    except DatabaseError as error:
        message = (f'读取备库 {target} 的菜谱快照失败。' if verify_only
                   else f'备库 {target} 的菜谱复制失败，本次写入已回滚。')
        raise CatalogMirrorError(message) from error
