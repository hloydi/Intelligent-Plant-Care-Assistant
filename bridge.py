import re, json, time, sys, threading, hashlib
import serial
from serial.tools import list_ports
from pathlib import Path
import paho.mqtt.client as mqtt

port = sys.argv[1] if len(sys.argv)>1 else 'auto'
usb_only = '--usb-only' in sys.argv[2:]

def station_port():
    if port != 'auto':
        return port
    devices = [p.device for p in list_ports.comports()
               if (p.vid, p.pid) == (0x1A86, 0x7523)]
    return devices[0] if len(devices) == 1 else None
client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, 'plantcare-usb' if usb_only else 'plantcare-windows')
def connect(c, userdata, flags, code, properties):
    c.subscribe('plant/photo')
def process_photo(c, data):
    try:
        from vision import analyze
        result = analyze(data)
    except TimeoutError:
        result = {'error':'ИИ не успел завершить анализ за пять минут. Отправь снимок повторно.'}
    except Exception as exc:
        print('Photo:', exc, flush=True)
        result = {'error':'Не удалось разобрать фото. Проверь формат снимка и запуск Ollama на ПК.'}
    result['time'] = int(time.time()*1000)
    result['digest'] = hashlib.sha256(data).hexdigest()
    c.publish('plant/result', json.dumps(result))
def photo(c, userdata, msg):
    threading.Thread(target=process_photo,args=(c,msg.payload),daemon=True).start()
if not usb_only:
    client.on_connect = connect
    client.on_message = photo
client.connect_async('127.0.0.1', 1883)
client.loop_start()
if port == 'wifi':
    threading.Event().wait()
while True:
    if Path('.runtime/pause').exists():
        time.sleep(1)
        continue
    try:
        device = station_port()
        if not device:
            time.sleep(3)
            continue
        with serial.Serial(device,115200,timeout=4) as uart:
            while not Path('.runtime/pause').exists():
                match = re.search(rb'DHT11: ([-.0-9]+) C, ([.0-9]+) % RH', uart.readline())
                if match and client.is_connected():
                    t,h = map(float,match.groups())
                    client.publish('plant/climate',json.dumps(dict(t=t,h=h,source='USB')))
    except (OSError,ValueError) as exc:
        print(exc,flush=True)
        time.sleep(4)
