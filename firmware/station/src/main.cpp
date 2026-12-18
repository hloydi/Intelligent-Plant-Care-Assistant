#include <Arduino.h>
#include <WiFiManager.h>
#include <Preferences.h>
#include <PubSubClient.h>
#include <DHT.h>
#include "secrets.h"

Preferences prefs;
WiFiManager portal;
WiFiManagerParameter host("host","MQTT server (PC IPv4)", "", 63);
WiFiClient tcp;
PubSubClient mqtt(tcp);
DHT dht(4,DHT11);
String server;
unsigned long lastRead, lastTry, pressed;
bool held=false;
void saveHost(){
  server=host.getValue();
  server.trim();
  prefs.putString("pc",server);
  mqtt.disconnect();
  mqtt.setServer(server.c_str(),1884);
}
void configure(){
  portal.startConfigPortal("PlantCare-Setup",AP_PASS);
}
void setup(){
  Serial.begin(115200);
  pinMode(0,INPUT_PULLUP);
  pinMode(2,OUTPUT);
  dht.begin();
  prefs.begin("plant",false);
  server=prefs.getString("pc",PLANT_SERVER);
  host.setValue(server.c_str(),63);
  portal.addParameter(&host);
  portal.setSaveParamsCallback(saveHost);
  portal.setConfigPortalBlocking(false);
  portal.setConfigPortalTimeout(240);
  portal.setConnectTimeout(8);
  portal.setDebugOutput(false);
  WiFi.mode(WIFI_STA);
  WiFi.setAutoReconnect(true);
  if(WiFi.SSID().length()) WiFi.begin();
  else configure();
  tcp.setConnectionTimeout(800);
  mqtt.setSocketTimeout(2);
  mqtt.setServer(server.c_str(),1884);
}
void loop(){
  portal.process();
  unsigned long now=millis();
  if(digitalRead(0)==HIGH){pressed=0; held=false;}
  else if(!pressed)pressed=now;
  else if(!held && now-pressed>2000){
    held=true;
    if(!portal.getConfigPortalActive())configure();
  }
  if(WiFi.status()==WL_CONNECTED && !portal.getConfigPortalActive()){
    if(!mqtt.connected() && now-lastTry>6000){
      lastTry=now;
      mqtt.connect("plantcare-esp32","station",MQ_PASS);
    }
    mqtt.loop();
  }
  if(now-lastRead>=2200){
    lastRead=now;
    float h=dht.readHumidity(),t=dht.readTemperature();
    if(isnan(t)||isnan(h)){Serial.println("DHT11: no data on D4");return;}
    Serial.printf("DHT11: %.1f C, %.1f %% RH\n", t,h);
    char payload[96];
    snprintf(payload,sizeof(payload),"{\"t\":%.1f,\"h\":%.1f,\"source\":\"Wi-Fi\"}",t,h);
    bool ok=mqtt.connected() && mqtt.publish("plant/climate",payload);
    digitalWrite(2,ok);
  }
  delay(3);
}
