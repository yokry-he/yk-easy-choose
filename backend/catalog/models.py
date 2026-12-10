from django.db import models


class Content(models.Model):
    class Kind(models.TextChoices):
        DISH = 'dish', '菜品菜谱'
        COPY = 'copy', '页面文案'

    key = models.CharField('稳定标识', max_length=100, primary_key=True)
    kind = models.CharField('内容类型', max_length=8, choices=Kind.choices)
    title = models.CharField('名称', max_length=100)
    position = models.PositiveIntegerField('排序', default=1000)
    draft = models.JSONField('草稿')
    published_revision = models.ForeignKey('Revision', on_delete=models.PROTECT, null=True, blank=True,
                                           related_name='+', verbose_name='当前发布版本')
    updated_at = models.DateTimeField('修改时间', auto_now=True)

    class Meta:
        ordering = ['position', 'key']
        verbose_name = '内容'
        verbose_name_plural = '内容'

    def __str__(self):
        return self.title


class Dish(Content):
    class Meta:
        proxy = True
        verbose_name = '菜品菜谱'
        verbose_name_plural = '菜品菜谱'


class SiteCopy(Content):
    class Meta:
        proxy = True
        verbose_name = '页面文案'
        verbose_name_plural = '页面文案'


class Revision(models.Model):
    class Action(models.TextChoices):
        PUBLISH = 'publish', '发布'
        RESTORE = 'restore', '版本回退'
        WITHDRAW = 'withdraw', '下架'

    content = models.ForeignKey(Content, on_delete=models.PROTECT, related_name='revisions', verbose_name='内容')
    payload = models.JSONField('版本快照')
    action = models.CharField('操作', choices=Action.choices, max_length=8)
    actor = models.CharField('操作人', max_length=150)
    created_at = models.DateTimeField('时间', auto_now_add=True)

    class Meta:
        ordering = ['-id']
        verbose_name = '发布记录'
        verbose_name_plural = '发布记录'

    def __str__(self):
        return f'{self.content.title} · {self.get_action_display()} · {self.pk}'
