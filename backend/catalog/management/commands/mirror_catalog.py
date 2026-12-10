from django.core.management.base import BaseCommand, CommandError

from catalog.replication import CatalogMirrorError, mirror_catalog


class Command(BaseCommand):
    help = '复制菜谱和文案到独立备库，或核对切换前的菜谱内容。'

    def add_arguments(self, parser):
        parser.add_argument('--source', required=True, help='当前业务主库的 Django 数据库别名')
        parser.add_argument('--target', required=True, help='备库的 Django 数据库别名')
        parser.add_argument('--verify-only', action='store_true', help='只核对两库内容，适用于暂停业务写入后的切换检查')

    def handle(self, source, target, verify_only, **options):
        try:
            result = mirror_catalog(source, target, verify_only=verify_only)
        except CatalogMirrorError as error:
            raise CommandError(str(error)) from error
        if verify_only:
            self.stdout.write(f'校验一致。两库均有 {result.contents} 条内容和 {result.revisions} 条修订。')
        else:
            self.stdout.write(f'已复制并校验。写入 {result.changed_contents} 条内容和 {result.new_revisions} 条修订。')
