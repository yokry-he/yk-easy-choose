from copy import deepcopy
from datetime import timedelta
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db import connections, transaction
from django.test import TransactionTestCase
from django.utils import timezone

from .models import Content, Revision
from .publishing import publish, withdraw
from .tests import dish_content


class CatalogReplicationTest(TransactionTestCase):
    standby = 'catalog_test_standby'

    @classmethod
    def setUpClass(cls):
        # 测试发现结束后才注册备库，避免日常运行依赖第二份数据库配置。
        directory = cls.enterClassContext(TemporaryDirectory())
        config = deepcopy(connections['default'].settings_dict)
        config.update(ENGINE='django.db.backends.sqlite3', NAME=Path(directory) / 'standby.sqlite3',
                      USER='', PASSWORD='', HOST='', PORT='', OPTIONS={})
        connections.databases[cls.standby] = config
        cls.addClassCleanup(cls.remove_standby)
        cls.databases = {'default', cls.standby}
        super().setUpClass()
        call_command('migrate', database=cls.standby, verbosity=0, interactive=False)

    @classmethod
    def remove_standby(cls):
        connections[cls.standby].close()
        del connections[cls.standby]
        connections.databases.pop(cls.standby)
        cls.databases = {'default'}

    def create_content(self, key='青菜饭', database='default'):
        draft = dish_content(key)
        draft['food']['id'] = key
        return Content.objects.using(database).create(key=key, kind=Content.Kind.DISH, title=key, draft=draft)

    def mirror(self, source='default', target=None, **options):
        from .replication import mirror_catalog

        return mirror_catalog(source, target or self.standby, **options)

    def test_copies_stable_ids_drafts_release_pointers_and_history_without_accounts(self):
        dish = self.create_content()
        released = publish(dish.pk, '编辑员')
        dish.draft = dish_content('青菜盖饭')
        dish.save(update_fields=['draft', 'updated_at'])
        withdrawn = self.create_content('下架菜')
        publish(withdrawn.pk, '编辑员')
        withdraw(withdrawn.pk, '编辑员')
        self.create_content('仅草稿')
        get_user_model().objects.create_user(username='primary_editor')

        initial = self.mirror()
        repeated = self.mirror()
        self.mirror(verify_only=True)

        self.assertEqual((initial.changed_contents, initial.new_revisions), (3, 3))
        self.assertEqual((repeated.changed_contents, repeated.new_revisions), (0, 0))
        standby_dish = Content.objects.using(self.standby).get(pk=dish.pk)
        self.assertEqual(standby_dish.draft, dish.draft)
        self.assertEqual(standby_dish.published_revision_id, released.pk)
        self.assertEqual(standby_dish.updated_at, dish.updated_at)
        self.assertEqual(standby_dish.published_revision.created_at, released.created_at)
        self.assertEqual(standby_dish.published_revision.actor, '编辑员')
        self.assertIsNone(Content.objects.using(self.standby).get(pk=withdrawn.pk).published_revision_id)
        self.assertEqual(Revision.objects.using(self.standby).count(), 3)
        self.assertEqual(Revision.objects.using(self.standby).get(content=withdrawn, action='withdraw').action, 'withdraw')
        self.assertFalse(get_user_model().objects.using(self.standby).exists())

    def test_preserves_new_release_ids_across_role_reversal(self):
        dish = self.create_content()
        released = publish(dish.pk, '编辑员')
        self.mirror()
        revision = Revision.objects.using(self.standby).create(
            content_id=dish.pk, payload=dish_content('换库后的菜谱'), action='publish', actor='接任编辑',
        )
        self.assertGreater(revision.pk, released.pk)
        Content.objects.using(self.standby).filter(pk=dish.pk).update(
            published_revision_id=revision.pk, draft=revision.payload, updated_at=timezone.now(),
        )

        self.mirror(source=self.standby, target='default')
        self.mirror(source=self.standby, target='default', verify_only=True)

        dish.refresh_from_db()
        self.assertEqual(dish.published_revision_id, revision.pk)
        self.assertEqual(dish.draft, revision.payload)

    def test_verification_detects_a_divergent_draft_without_writing(self):
        self.create_content()
        self.mirror()
        Content.objects.using(self.standby).update(draft=dish_content('备库草稿'))

        with self.assertRaisesMessage(CommandError, '草稿'):
            call_command('mirror_catalog', source='default', target=self.standby, verify_only=True)
        self.assertEqual(Content.objects.using(self.standby).get().draft, dish_content('备库草稿'))

    def test_refuses_unknown_content_and_conflicting_revisions(self):
        from .replication import CatalogMirrorError

        dish = self.create_content()
        released = publish(dish.pk, '编辑员')
        self.mirror()
        extra = self.create_content('备库独有', database=self.standby)

        with self.assertRaisesMessage(CatalogMirrorError, '独有'):
            self.mirror()
        self.assertTrue(Content.objects.using(self.standby).filter(pk=extra.pk).exists())

        Content.objects.using(self.standby).filter(pk=extra.pk).delete()
        Revision.objects.using(self.standby).filter(pk=released.pk).update(actor='不同编辑员')
        with self.assertRaisesMessage(CatalogMirrorError, '修订'):
            self.mirror()
        self.assertEqual(Revision.objects.using(self.standby).get(pk=released.pk).actor, '不同编辑员')

    def test_refuses_to_overwrite_a_newer_standby_draft(self):
        from .replication import CatalogMirrorError

        original = self.create_content()
        self.mirror()
        changed = dish_content('备库较新草稿')
        Content.objects.using(self.standby).filter(pk=original.pk).update(
            draft=changed, updated_at=original.updated_at + timedelta(seconds=1),
        )

        with self.assertRaisesMessage(CatalogMirrorError, '修改时间'):
            self.mirror()
        self.assertEqual(Content.objects.using(self.standby).get(pk=original.pk).draft, changed)

    def test_rolls_back_partial_copy_when_target_rejects_release_pointer(self):
        from .replication import CatalogMirrorError

        dish = self.create_content()
        publish(dish.pk, '编辑员')
        with connections[self.standby].cursor() as cursor:
            cursor.execute('''
                CREATE TRIGGER reject_release BEFORE UPDATE ON catalog_content
                WHEN NEW.published_revision_id IS NOT NULL
                BEGIN SELECT RAISE(ABORT, 'test rollback'); END
            ''')
        try:
            with self.assertRaisesMessage(CatalogMirrorError, '备库'):
                self.mirror()
        finally:
            with connections[self.standby].cursor() as cursor:
                cursor.execute('DROP TRIGGER reject_release')

        self.assertFalse(Content.objects.using(self.standby).exists())
        self.assertFalse(Revision.objects.using(self.standby).exists())
        self.assertEqual(Revision.objects.count(), 1)
        self.mirror()

    def test_refuses_alias_reuse_or_uncommitted_source_transactions(self):
        from .replication import CatalogMirrorError

        with self.assertRaisesMessage(CatalogMirrorError, '不同'):
            self.mirror(target='default')
        with transaction.atomic():
            with self.assertRaisesMessage(CatalogMirrorError, '提交'):
                self.mirror()

    def test_command_reports_applied_and_verified_counts(self):
        self.create_content()
        output = StringIO()
        call_command('mirror_catalog', source='default', target=self.standby, stdout=output)
        call_command('mirror_catalog', source='default', target=self.standby, verify_only=True, stdout=output)
        self.assertIn('已复制', output.getvalue())
        self.assertIn('校验一致', output.getvalue())
