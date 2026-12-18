import ipaddress
from pathlib import Path
import secrets
import sys
import qrcode

ip = ipaddress.IPv4Address(sys.argv[1])
runtime = Path('.runtime')
runtime.mkdir(exist_ok=True)
key = runtime / 'phone.key'
if not key.exists():
    key.write_text(secrets.token_hex(18), encoding='ascii')
token = key.read_text(encoding='ascii').strip()
assert len(token) == 36 and all(c in '0123456789abcdef' for c in token)
config = Path('phone/nginx.conf.template').read_text(encoding='utf8')
(runtime / 'phone.conf').write_text(config.replace('TOKEN', token), encoding='utf8')
url = f'http://{ip}:1885/#{token}'
qrcode.make(url, box_size=9).save(runtime / 'phone.png')
(runtime / 'phone-url.txt').write_text(url, encoding='ascii')
