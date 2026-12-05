# Moya Mobile Client

Native survivor-facing client built with Expo, React Native, and TypeScript. It uses the existing FastAPI `/api/v1` SOS endpoints; dispatch and support matching remain server responsibilities.

## Run

Start the backend from the repository root in one terminal:

```sh
python3 -m uvicorn services.api.safehub.main:app --reload --host 0.0.0.0 --port 8000
```

In another terminal:

```sh
cd apps/survivor-mobile
cp .env.example .env
npm install
npx expo install expo-location expo-sensors
npm start
```

Scan the Expo Go QR code with an Android or iOS device on the same network. On Linux, press `a` only if an Android emulator and SDK are installed; iOS simulator builds require macOS. The sample API URL targets the Android emulator. For an iOS simulator, use `http://127.0.0.1:8000`; for a physical phone, use the computer's LAN IP and ensure the backend binds to `0.0.0.0` and the firewall permits port 8000. Expo Router uses file-based routes under `src/app`; quick exit replaces the current route with `/weather`.

## Prototype Controls

- Tap the power-sequence row three times within 1.5 seconds to simulate the unsupported physical power-button concept.
- Enable the shake trigger to listen to the accelerometer while the app is open.
- Submit demo PIN `2580` to activate the decoy PIN trigger.
- Allow location to attach coordinates; denied or slow location uses the Soweto demo fallback.
- Select **Leave** for the native neutral weather screen. Navigation uses Expo Router `replace`, so the back button does not reopen the survivor screen.

All data and dispatches are synthetic. Quick exit replaces the visible screen but cannot erase backend or device history. Do not use this prototype for real emergencies.