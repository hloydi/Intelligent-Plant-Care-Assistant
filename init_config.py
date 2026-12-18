"""Generate local credentials for a new PlantCare installation."""
import argparse
import ipaddress
import json
import re
import secrets
import subprocess
from pathlib import Path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('address', type=ipaddress.IPv4Address)
    parser.add_argument('--email', help='Google account for optional ngrok access')
    args = parser.parse_args()
    if args.email and not re.fullmatch(r'[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}', args.email):
        parser.error('Invalid email address')
    runtime = Path('.runtime')
    runtime.mkdir(exist_ok=True)
    header = Path('firmware/station/src/secrets.h')
    passwd = runtime / 'passwd'
    policy = runtime / 'ngrok-policy.json'
    if header.exists() != passwd.exists():
        parser.error('Incomplete setup. Restore the matching secrets.h and passwd files.')
    if not header.exists():
        ap, mqtt = secrets.token_hex(8), secrets.token_hex(20)
        hashed = subprocess.run(
            ['docker', 'run', '--rm', '-i', '--entrypoint', 'sh', 'eclipse-mosquitto:2',
             '-c', 'umask 077 && cat >/tmp/passwd && mosquitto_passwd -U /tmp/passwd && cat /tmp/passwd'],
            input=f'station:{mqtt}\n'.encode(), stdout=subprocess.PIPE, check=True).stdout
        if not hashed.startswith(b'station:$') or mqtt.encode() in hashed:
            raise RuntimeError('Could not generate the MQTT password file')
        passwd.write_bytes(hashed)
        header.write_text(f'#define AP_PASS "{ap}"\n#define MQ_PASS "{mqtt}"\n'
                          f'#define PLANT_SERVER "{args.address}"\n', encoding='ascii')
        print('Created local credentials. The setup network password is AP_PASS in secrets.h.')
    if args.email and not policy.exists():
        rules = [
            {'actions': [{'type': 'oauth', 'config': {'provider': 'google'}}]},
            {'expressions': [f"!(actions.ngrok.oauth.identity.email in ['{args.email}'])"],
             'actions': [{'type': 'deny', 'config': {'status_code': 403}}]}
        ]
        policy.write_text(json.dumps({'on_http_request': rules}), encoding='ascii')
        print('Created Google access policy.')


if __name__ == '__main__':
    main()
