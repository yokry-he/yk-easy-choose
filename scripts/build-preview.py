"""使用原生模板、样式与 TypeScript 模型生成可独立打开的本地 HTML。"""
from pathlib import Path
from xml.etree import ElementTree as ET
import base64, hashlib, html, json, re, subprocess, tempfile
from catalog_data import APP_MEDIA_DIR, ASSET_DIRS, CATALOG_ASSETS, dump_catalog, load_catalog

ROOT = Path(__file__).resolve().parents[1]
MP = ROOT / 'miniprogram'
PAGE = MP / 'pages/main'
AVATAR_PAGE = MP / 'subpackages/avatars'
TAGS = {'view':'div','block':'','text':'span','image':'img','input':'input','button':'button','scroll-view':'div',
        'select':'select','option':'option','form':'form','label':'label'}


def literal(value):
    return json.dumps(value, ensure_ascii=False)


def expression(value):
    pieces = []
    for token in re.split(r'(\{\{.*?\}\})', value, flags=re.S):
        if token:
            pieces.append('esc('+token[2:-2]+')' if token.startswith('{{') else literal(html.escape(token,quote=True)))
    return '+'.join(pieces) or '""'


def node(element):
    if element.tag == 'include':
        return node(read_template(MP / element.attrib['src'].lstrip('/')))
    if element.tag == 'picker':
        return node(preview_picker(element))
    tag = TAGS[element.tag]
    attributes = element.attrib
    content = [expression(element.text or '')]
    for child in element:
        content.extend([node(child), expression(child.tail or '')])
    parts = []
    if tag:
        parts.append(literal('<'+tag))
        for key, value in attributes.items():
            if key.startswith(('wx-','bind','catch')) or key in ('mode','scroll-y','scroll-into-view'):
                continue
            if tag == 'img' and key == 'lazy-load':
                if value == 'true':
                    parts.append(literal(' loading="lazy"'))
            elif key in ('disabled', 'selected', 'hidden'):
                parts.append('('+value[2:-2]+' ? '+literal(' '+key)+' : "")')
            elif key == 'src':
                parts.append('('+literal(' src="')+'+asset('+expression(value)+')+'+literal('"')+')')
            else:
                parts += [literal(' '+key+'="'), expression(value), literal('"')]
        parts.append(literal('>'))
    parts.extend(content)
    if tag and tag not in ('img','input'):
        parts.append(literal('</'+tag+'>'))
    result = '('+'+'.join(parts)+')'
    if 'wx-if' in attributes:
        result = '(('+attributes['wx-if'][2:-2]+') ? '+result+' : "")'
    if 'wx-for' in attributes:
        item = attributes.get('wx-for-item', 'item')
        index = attributes.get('wx-for-index', 'index')
        result = '('+attributes['wx-for'][2:-2]+'.map(('+item+','+index+')=>'+result+').join(""))'
    return result


def preview_picker(element):
    # 保留 WXML 的选择器外观，由浏览器原生 select 负责选择和键盘操作。
    attributes = element.attrib
    if attributes.get('mode') != 'selector':
        raise ValueError('浏览器预览仅支持单列 picker')
    wrapper = ET.Element('view', {key: value for key, value in attributes.items() if key.startswith('wx-')})
    wrapper.set('class', attributes.get('class', '') + ' preview-picker-wrap')
    label = ET.SubElement(wrapper, 'view', {'aria-hidden': 'true'})
    label.text = element.text
    label.extend(element)
    selector = ET.SubElement(wrapper, 'select', {'class': 'preview-picker', 'aria-label': attributes['aria-label'],
                                                  'data-value': attributes.get('data-value', '')})
    option = ET.SubElement(selector, 'option', {'wx-for': attributes['range'], 'wx-for-item': 'choice',
                                                'wx-for-index': 'choiceIndex', 'value': '{{choiceIndex}}',
                                                'selected': '{{choiceIndex === ' + attributes['value'][2:-2] + '}}'})
    option.text = '{{choice[' + literal(attributes['range-key']) + ']}}'
    return wrapper


def read_template(path):
    return ET.fromstring(path.read_text().replace('wx:', 'wx-'))


def read_stylesheet(path):
    # 将微信的本地 WXSS 引用展开到离线 HTML，两端读取同一份响应式变量。
    def inline(match):
        name = match[1]
        imported = MP / name.lstrip('/') if name.startswith('/') else path.parent / name
        return read_stylesheet(imported)

    return re.sub(r'''^[ \t]*@import\s+["']([^"']+\.wxss)["']\s*;[ \t]*$''', inline, path.read_text(), flags=re.M)


def build():
    with tempfile.TemporaryDirectory() as dest:
        subprocess.run(['tsc',str(MP/'core/model.ts'),'--module','commonjs','--target','es2019','--strict','--outDir',dest],check=True)
        catalog = load_catalog(dest)
        catalog['version'] = 'offline-' + hashlib.sha256(dump_catalog(catalog).encode('utf-8')).hexdigest()
        # 菜谱正文可能含 HTML 形式的符号，内联到 script 时保留数据而避免提前结束脚本。
        embedded = dump_catalog(catalog).replace('<', r'\u003c').replace('\u2028', r'\u2028').replace('\u2029', r'\u2029')
        modules = []
        for name in ('collections','recipe-additions','recipe-rice-noodles','recipe-soups-stirfries','recipe-pots-snacks',
                     'recipes','catalog','ingredient-counts','restrictions','preparation','ui-copy','themes','model','online-catalog'):
            js = (Path(dest)/(name+'.js')).read_text()
            modules.append('modules['+literal('./'+name)+']={};((exports,require)=>{'+js+'})(modules['+literal('./'+name)+'],n=>modules[n]);')
    template = read_template(PAGE/'index.wxml')
    avatar_groups = json.loads(subprocess.check_output([
        'node', '-e', 'process.stdout.write(JSON.stringify(require(process.argv[1]).avatarGroups))',
        str(AVATAR_PAGE/'catalog.js')
    ]))
    images = {}
    cover_names = {Path(food['image']).name for food in catalog['foods']}
    for directory in ASSET_DIRS:
        for file in sorted(directory.glob('*')):
            if file.suffix not in ('.png','.jpg') or (directory == CATALOG_ASSETS and file.name not in cover_names):
                continue
            mime = 'jpeg' if file.suffix == '.jpg' else 'png'
            key = '/assets/' + file.name
            if key in images:
                raise ValueError(f'配图文件名重复：{file.name}')
            images[key]='data:image/'+mime+';base64,'+base64.b64encode(file.read_bytes()).decode()
    for group in avatar_groups:
        for avatar in group['items']:
            key = avatar['image']
            file = APP_MEDIA_DIR / 'avatars' / Path(key).name
            images[key] = 'data:image/jpeg;base64,' + base64.b64encode(file.read_bytes()).decode()
    production_build = json.loads(subprocess.check_output([
        'node', '-p', 'JSON.stringify(require(process.argv[1]).productionBuild)', str(MP/'runtime-config.js')
    ]))
    output = (ROOT/'scripts/preview-shell.html').read_text()
    output = output.replace('/*PRODUCTION_BUILD*/false', literal(production_build))
    output = output.replace('/*CATALOG*/null', embedded)
    output = output.replace('/*AVATAR_GROUPS*/[]', literal(avatar_groups))
    for key,value in {'CSS':read_stylesheet(PAGE/'index.wxss'),'MODULES':'\n'.join(modules),
                      'ASSETS':json.dumps(images),'TEMPLATE':node(template)}.items():
        output = output.replace('/*'+key+'*/',value)
    target=ROOT/'preview/index.html'
    target.parent.mkdir(exist_ok=True)
    target.write_text(output)
    print('已生成',target)


if __name__ == '__main__':
    build()
