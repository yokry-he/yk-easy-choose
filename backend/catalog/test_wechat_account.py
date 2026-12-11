import json
from base64 import b64decode
from io import BytesIO
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

from PIL import Image
from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import Client, TestCase, override_settings
from django.utils import timezone


LOGIN_URL = '/api/v1/auth/wechat/'
SESSION_URL = '/api/v1/auth/session/'
LOGOUT_URL = '/api/v1/auth/logout/'
PROFILE_URL = '/api/v1/auth/profile/'


@override_settings(WECHAT_APP_ID='wx-test', WECHAT_APP_SECRET='test-secret')
class WechatAccountTest(TestCase):
    def login(self, upstream, code='valid-code'):
        return self.client.post(LOGIN_URL, {'code': code}, content_type='application/json')

    @patch('config.wechat_account.urlopen')
    def test_login_uses_an_expiring_revocable_session(self, upstream):
        upstream.return_value = BytesIO(json.dumps({
            'openid': 'openid-test', 'session_key': 'upstream-secret', 'unionid': 'unused'
        }).encode())
        self.client = Client(enforce_csrf_checks=True)
        response = self.login(upstream)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(set(response.json()), {'token', 'profile', 'newUser'})
        self.assertTrue(response.json()['newUser'])
        self.assertEqual(response.json()['profile'], {'nickname': '', 'avatar': ''})
        self.assertNotIn('openid-test', response.content.decode())
        self.assertNotIn('upstream-secret', response.content.decode())
        self.assertEqual(response['Cache-Control'], 'no-store')
        self.assertFalse(response.cookies)
        url = urlsplit(upstream.call_args.args[0].full_url)
        self.assertEqual((url.scheme, url.netloc, url.path), ('https', 'api.weixin.qq.com', '/sns/jscode2session'))
        self.assertEqual(parse_qs(url.query), {
            'appid': ['wx-test'], 'secret': ['test-secret'], 'js_code': ['valid-code'],
            'grant_type': ['authorization_code'],
        })

        token = response.json()['token']
        headers = {'authorization': 'Bearer ' + token}
        self.assertEqual(self.client.get(SESSION_URL, headers=headers).json(), {
            'authenticated': True, 'profile': {'nickname': '', 'avatar': ''},
        })
        self.assertEqual(self.client.get(SESSION_URL, cookies={}).status_code, 401)
        self.assertEqual(self.client.post(LOGOUT_URL, headers=headers).status_code, 204)
        self.assertEqual(self.client.post(LOGOUT_URL, headers=headers).status_code, 204)
        self.assertEqual(self.client.get(SESSION_URL, headers=headers).status_code, 401)

    @patch('config.wechat_account.urlopen')
    def test_keeps_admin_sessions_separate_and_rejects_expired_mini_program_sessions(self, upstream):
        admin = get_user_model().objects.create_superuser('administrator', password='only-used-in-tests')
        self.client.force_login(admin)
        admin_token = self.client.session.session_key
        admin_headers = {'authorization': 'Bearer ' + admin_token}
        self.assertEqual(self.client.get(SESSION_URL, headers=admin_headers).status_code, 401)
        self.assertEqual(self.client.post(LOGOUT_URL, headers=admin_headers).status_code, 204)
        self.assertTrue(Session.objects.filter(session_key=admin_token).exists())

        upstream.return_value = BytesIO(b'{"openid":"openid-test"}')
        token = self.login(upstream).json()['token']
        Session.objects.filter(session_key=token).update(expire_date=timezone.now())
        self.assertEqual(self.client.get(SESSION_URL, headers={'authorization': 'Bearer ' + token}).status_code, 401)

    @patch('config.wechat_account.urlopen')
    def test_rejects_bad_code_and_hides_upstream_details(self, upstream):
        self.assertEqual(self.login(upstream, 'bad code').status_code, 400)
        upstream.assert_not_called()
        for payload, expected in [
            (b'{"errcode":40029,"errmsg":"internal detail"}', 401),
            (b'{"errcode":40163}', 401),
            (b'{"errcode":45011}', 429),
            (b'{"errcode":40125,"errmsg":"internal detail"}', 502),
            (b'not json', 502),
        ]:
            with self.subTest(expected=expected):
                upstream.return_value = BytesIO(payload)
                response = self.login(upstream)
                self.assertEqual(response.status_code, expected)
                self.assertEqual(response['Cache-Control'], 'no-store')
                self.assertNotIn(b'internal detail', response.content)
        self.assertEqual(Session.objects.count(), 0)

    @patch('config.wechat_account.urlopen')
    def test_new_user_profile_persists_and_only_its_owner_can_read_it(self, upstream):
        upstream.return_value = BytesIO(b'{"openid":"profile-owner"}')
        first = self.login(upstream).json()
        headers = {'authorization': 'Bearer ' + first['token']}
        photo = BytesIO()
        Image.new('RGBA', (300, 250), '#c9deae').save(photo, format='PNG')
        avatar = SimpleUploadedFile('wx.png', photo.getvalue(), content_type='image/png')
        saved = self.client.post(PROFILE_URL, {'nickname': '  小厨师  ', 'avatar': avatar}, headers=headers)
        self.assertEqual(saved.status_code, 200)
        self.assertEqual(saved.json()['profile']['nickname'], '小厨师')
        prefix, data = saved.json()['profile']['avatar'].split(',', 1)
        self.assertEqual(prefix, 'data:image/jpeg;base64')
        with Image.open(BytesIO(b64decode(data))) as stored:
            self.assertEqual(stored.size, (192, 192))
        self.assertEqual(saved['Cache-Control'], 'no-store')
        self.assertEqual(self.client.post(PROFILE_URL, {'nickname': '没有登录'}).status_code, 401)
        self.assertEqual(self.client.post(
            PROFILE_URL, {'nickname': '篡改', 'openid': 'profile-owner'}, content_type='application/json'
        ).status_code, 401)

        upstream.return_value = BytesIO(b'{"openid":"profile-other"}')
        other = self.login(upstream).json()
        self.assertTrue(other['newUser'])
        self.assertEqual(other['profile'], {'nickname': '', 'avatar': ''})
        forged = self.client.post(PROFILE_URL, {'nickname': '冒用', 'openid': 'profile-owner'},
                                  content_type='application/json', headers={'authorization': 'Bearer ' + other['token']})
        self.assertEqual(forged.status_code, 400)

        self.client.post(LOGOUT_URL, headers=headers)
        upstream.return_value = BytesIO(b'{"openid":"profile-owner"}')
        returning = self.login(upstream).json()
        self.assertFalse(returning['newUser'])
        self.assertEqual(returning['profile'], saved.json()['profile'])
        renamed = self.client.post(PROFILE_URL, {'nickname': '厨师'},
                                   content_type='application/json', headers={'authorization': 'Bearer ' + returning['token']})
        self.assertEqual(renamed.json()['profile'], {'nickname': '厨师', 'avatar': saved.json()['profile']['avatar']})

    @patch('config.wechat_account.urlopen')
    def test_invalid_profile_does_not_change_existing_profile(self, upstream):
        upstream.return_value = BytesIO(b'{"openid":"unchanged-profile"}')
        headers = {'authorization': 'Bearer ' + self.login(upstream).json()['token']}
        self.assertEqual(self.client.post(PROFILE_URL, {'nickname': '原名'}, content_type='application/json',
                                          headers=headers).status_code, 200)
        fake = SimpleUploadedFile('fake.jpg', b'not an image', content_type='image/jpeg')
        attempts = [
            self.client.post(PROFILE_URL, {'nickname': 'x' * 33}, content_type='application/json', headers=headers),
            self.client.post(PROFILE_URL, {'nickname': '  '}, content_type='application/json', headers=headers),
            self.client.post(PROFILE_URL, {'nickname': '新名', 'avatar': fake}, headers=headers),
        ]
        self.assertEqual([response.status_code for response in attempts], [400, 400, 400])
        self.assertEqual(self.client.get(SESSION_URL, headers=headers).json()['profile'], {'nickname': '原名', 'avatar': ''})

    @override_settings(WECHAT_APP_SECRET='')
    @patch('config.wechat_account.urlopen')
    def test_missing_credentials_leave_catalog_available(self, upstream):
        self.assertEqual(self.login(upstream).status_code, 503)
        self.assertEqual(self.client.get('/api/v1/catalog/').status_code, 200)
        upstream.assert_not_called()
