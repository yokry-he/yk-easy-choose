from copy import deepcopy

from django.core.exceptions import ValidationError
from django.db import transaction

from .models import Content, Revision
from .validation import validate_content


def _save_revision(content, payload, actor, action):
    revision = Revision.objects.create(content=content, payload=payload, actor=actor, action=action)
    content.published_revision = None if action == Revision.Action.WITHDRAW else revision
    content.save(update_fields=['published_revision', 'updated_at'])
    return revision


@transaction.atomic
def publish(key, actor):
    content = Content.objects.select_for_update().get(pk=key)
    payload = deepcopy(content.draft)
    validate_content(content.kind, key, payload)
    if content.kind == Content.Kind.DISH:
        # 排序和菜谱正文同批发布，编辑草稿时公共目录顺序保持稳定。
        payload['position'] = content.position
    return _save_revision(content, payload, actor, Revision.Action.PUBLISH)


@transaction.atomic
def restore(key, revision_id, actor):
    content = Content.objects.select_for_update().get(pk=key)
    revision = content.revisions.filter(pk=revision_id).exclude(action=Revision.Action.WITHDRAW).first()
    if revision is None:
        raise ValidationError('找不到可恢复的已发布版本。')
    validate_content(content.kind, key, revision.payload)
    return _save_revision(content, revision.payload, actor, Revision.Action.RESTORE)


@transaction.atomic
def withdraw(key, actor):
    content = Content.objects.select_for_update().get(pk=key)
    if content.published_revision_id is None:
        return None
    return _save_revision(content, content.published_revision.payload, actor, Revision.Action.WITHDRAW)
