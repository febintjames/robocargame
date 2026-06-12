// =========================================================================
// ⚽ ESP32 Robot client for World Cup Robocar Hub
// Required Libraries: 
// 1. "WebSockets" by Markus Sattler (v2.4.x+)
// 2. "ArduinoJson" by Benoit Blanchon (v6.x+)
// =========================================================================
#include <WiFi.h>
#include <WebSocketsClient.h>
#include <ArduinoJson.h>

// -------------------------------------------------------------------------
// 1. Wi-Fi Settings
// -------------------------------------------------------------------------
const char* ssid     = "YOUR_WIFI_SSID";     // Change to your Wi-Fi name
const char* password = "YOUR_WIFI_PASSWORD"; // Change to your Wi-Fi password

// -------------------------------------------------------------------------
// 2. WebSocket Server Connection Details
// -------------------------------------------------------------------------
// Enter the IP address of the Laptop running the dashboard (displayed on screen)
const char* ws_host  = "192.168.1.100";      
const int ws_port    = 5000;

// -------------------------------------------------------------------------
// 3. Robot Identity
// -------------------------------------------------------------------------
// IMPORTANT: Modify this per car! 
// Team A cars: "A1", "A2"
// Team B cars: "B1", "B2"
const String ROBOT_ID = "A1"; 

// -------------------------------------------------------------------------
// 4. H-Bridge Motor Driver GPIO Pinout (L298N or L9110S)
// -------------------------------------------------------------------------
// Adjust these pin numbers according to your physical wiring to the ESP32.
// Default configurations assume direct GPIO connections to motor driver pins.
const int MOTOR_LEFT_F  = 18; // Left Motor Forward Pin (PWM capable)
const int MOTOR_LEFT_B  = 19; // Left Motor Backward Pin (PWM capable)
const int MOTOR_RIGHT_F = 22; // Right Motor Forward Pin (PWM capable)
const int MOTOR_RIGHT_B = 23; // Right Motor Backward Pin (PWM capable)

WebSocketsClient webSocket;

// Drives the H-Bridge motor inputs using PWM
void driveMotors(int leftSpeed, int rightSpeed) {
  // --- Left Motor Control ---
  if (leftSpeed > 0) {
    analogWrite(MOTOR_LEFT_F, leftSpeed);
    analogWrite(MOTOR_LEFT_B, 0);
  } else if (leftSpeed < 0) {
    analogWrite(MOTOR_LEFT_F, 0);
    analogWrite(MOTOR_LEFT_B, abs(leftSpeed));
  } else {
    analogWrite(MOTOR_LEFT_F, 0);
    analogWrite(MOTOR_LEFT_B, 0);
  }

  // --- Right Motor Control ---
  if (rightSpeed > 0) {
    analogWrite(MOTOR_RIGHT_F, rightSpeed);
    analogWrite(MOTOR_RIGHT_B, 0);
  } else if (rightSpeed < 0) {
    analogWrite(MOTOR_RIGHT_F, 0);
    analogWrite(MOTOR_RIGHT_B, abs(rightSpeed));
  } else {
    analogWrite(MOTOR_RIGHT_F, 0);
    analogWrite(MOTOR_RIGHT_B, 0);
  }
}

// WebSocket client event callback
void webSocketEvent(WStype_t type, uint8_t * payload, size_t length) {
  switch(type) {
    case WStype_DISCONNECTED:
      Serial.printf("[WS] Connection lost! Stopping motors...\n");
      driveMotors(0, 0); // Failsafe: stop immediately
      break;

    case WStype_CONNECTED: {
      Serial.printf("[WS] Connected to hub server at ws://%s:%d\n", ws_host, ws_port);
      
      // Register this robot's identity on the server hub
      DynamicJsonDocument doc(128);
      doc["type"] = "register_robot";
      doc["id"] = ROBOT_ID;
      
      String regMsg;
      serializeJson(doc, regMsg);
      webSocket.sendTXT(regMsg);
      Serial.printf("[WS] Registered as robot: %s\n", ROBOT_ID.c_str());
      break;
    }

    case WStype_TEXT: {
      // Parse incoming drive packets
      DynamicJsonDocument doc(256);
      DeserializationError error = deserializeJson(doc, payload);
      
      if (error) {
        Serial.print(L"[WS] JSON Deserialization failed: ");
        Serial.println(error.c_str());
        return;
      }

      const char* msgType = doc["type"];
      if (msgType && strcmp(msgType, "drive") == 0) {
        int leftVal = doc["left"];   // Range: -255 to 255
        int rightVal = doc["right"]; // Range: -255 to 255
        
        Serial.printf("[Drive] L: %d, R: %d\n", leftVal, rightVal);
        driveMotors(leftVal, rightVal);
      }
      break;
    }
    
    default:
      break;
  }
}

void setup() {
  Serial.begin(115200);

  // Set up Motor Driver Pins
  pinMode(MOTOR_LEFT_F, OUTPUT);
  pinMode(MOTOR_LEFT_B, OUTPUT);
  pinMode(MOTOR_RIGHT_F, OUTPUT);
  pinMode(MOTOR_RIGHT_B, OUTPUT);
  
  // Ensure we start with motors stopped
  driveMotors(0, 0);

  // Connect to Local Wi-Fi
  Serial.printf("\nConnecting to Wi-Fi: %s ", ssid);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }
  Serial.println("\nWiFi Connected!");
  Serial.print("Local IP Address: ");
  Serial.println(WiFi.localIP());

  // Initialize WebSockets Client
  // Server is hosted on laptop port 5000
  webSocket.begin(ws_host, ws_port, "/");
  webSocket.onEvent(webSocketEvent);
  
  // Try reconnecting every 2 seconds if connection is lost
  webSocket.setReconnectInterval(2000);
}

void loop() {
  webSocket.loop();
}
