#include <Arduino.h>
#include <WiFiManager.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <esp_camera.h>
#include <Wire.h>
#include "../../station/src/secrets.h"

Preferences prefs;
WiFiClient tcp;
PubSubClient mqtt(tcp);
String server;
unsigned long last,attempt;
bool sent=false;

bool cameraReady=false;
bool startCamera();

uint32_t cameraClock=10000000;
bool probeSensor(uint32_t hz){
  bool identified=false;
  pinMode(32,OUTPUT);
  digitalWrite(32,HIGH);
  delay(40);
  if(!ledcAttach(0,hz,1)){Serial.println("XCLK unavailable");return false;}
  if(!ledcWrite(0,1)){ledcDetach(0);Serial.println("XCLK duty failed");return false;}
  Serial.printf("XCLK configured: %u Hz\n",unsigned(ledcReadFreq(0)));
  digitalWrite(32,LOW);
  delay(100);
  pinMode(26,INPUT_PULLUP);
  pinMode(27,INPUT_PULLUP);
  delay(5);
  Serial.printf("Idle SDA=%d SCL=%d\n",digitalRead(26),digitalRead(27));
  if(Wire.begin(26,27,50000)){
    Wire.setTimeOut(30);
    int found=0;
    for(int addr=8;addr<120;addr++){
      Wire.beginTransmission(addr);
      if(Wire.endTransmission()!=0)continue;
      Serial.printf("SCCB ACK 0x%02X\n",addr);
      found++;
      if(addr!=0x30)continue;
      Wire.beginTransmission(addr);
      Wire.write(0xff);Wire.write(1); // OV2640 sensor register bank
      if(Wire.endTransmission()!=0)continue;
      for(int reg=10;reg<=11;reg++){
        Wire.beginTransmission(addr);Wire.write(reg);
        if(Wire.endTransmission()==0 && Wire.requestFrom((uint8_t)addr,(size_t)1)==1){
          int value=Wire.read();
          Serial.printf("ID reg %02X = %02X\n",reg,value);
          if(reg==10 && value==0x26)identified=true;
        }
        else Serial.println("ID read failed");
      }
    }
    Serial.printf("SCCB responders: %d\n",found);
    Wire.end();
  }else Serial.println("SCCB bus unavailable");
  digitalWrite(32,HIGH);
  ledcDetach(0);
  return identified;
}
void setup(){
  Serial.begin(115200);
  delay(1500);
  Serial.println("PlantCare camera v4");
  for(uint32_t hz : {20000000u,10000000u,8000000u}){
    if(probeSensor(hz)){cameraClock=hz;break;}
  }
  Serial.printf("Driver clock: %u Hz\n",unsigned(cameraClock));
  cameraReady=startCamera();
  prefs.begin("camera",false);
  server=prefs.getString("pc",PLANT_SERVER);
  WiFiManager wm;
  WiFiManagerParameter host("host","MQTT server (PC IPv4)",server.c_str(),63);
  wm.addParameter(&host);
  wm.setConfigPortalTimeout(180);
  wm.setSaveParamsCallback([&](){server=host.getValue();server.trim();prefs.putString("pc",server);});
  // Connect IO13 to GND on power-up only to change networks. Leave microSD empty.
  pinMode(13,INPUT_PULLUP);
  bool ok=!digitalRead(13)?wm.startConfigPortal("PlantCare-Camera",AP_PASS):wm.autoConnect("PlantCare-Camera",AP_PASS);
  if(!ok){ESP.restart();return;}
  mqtt.setServer(server.c_str(),1884);
}
bool startCamera(){
  camera_config_t c={};
  c.ledc_channel=LEDC_CHANNEL_0;c.ledc_timer=LEDC_TIMER_0;
  c.pin_d0=5;c.pin_d1=18;c.pin_d2=19;c.pin_d3=21;
  c.pin_d4=36;c.pin_d5=39;c.pin_d6=34;c.pin_d7=35;
  c.pin_xclk=0;c.pin_pclk=22;c.pin_vsync=25;c.pin_href=23;
  c.pin_sccb_sda=26;c.pin_sccb_scl=27;c.pin_pwdn=32;c.pin_reset=-1;
  c.xclk_freq_hz=cameraClock;c.pixel_format=PIXFORMAT_JPEG;
  c.frame_size=psramFound()?FRAMESIZE_SVGA:FRAMESIZE_QVGA;
  c.fb_location=psramFound()?CAMERA_FB_IN_PSRAM:CAMERA_FB_IN_DRAM;
  c.jpeg_quality=12;c.fb_count=1;
  esp_err_t err=esp_camera_init(&c);
  Serial.printf("Camera init: 0x%x\n",err);
  if(err!=ESP_OK)return false;
  sensor_t *s=esp_camera_sensor_get();
  if(s)Serial.printf("Camera PID: 0x%04X\n",s->id.PID);
  return true;
}
void loop(){
  if(!mqtt.connected() && millis()-attempt>5000){
    attempt=millis();mqtt.connect("plantcare-camera","station",MQ_PASS);
    Serial.printf("MQTT state %d, camera ready %d\n",mqtt.state(),cameraReady);
  }
  mqtt.loop();
  if(cameraReady && mqtt.connected() && (!sent || millis()-last>=60000)){
    last=millis();sent=true;
    camera_fb_t *frame=esp_camera_fb_get();
    if(frame)esp_camera_fb_return(frame);
    frame=esp_camera_fb_get();
    if(!frame)return;
    if(mqtt.beginPublish("plant/camera",frame->len,false)){
      size_t n=mqtt.write(frame->buf,frame->len);
      if(n!=frame->len) tcp.stop();
      else mqtt.endPublish();
    }
    esp_camera_fb_return(frame);
  }
  delay(10);
}
