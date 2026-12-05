import { StatusBar } from 'expo-status-bar';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Accelerometer } from 'expo-sensors';
import * as Location from 'expo-location';

import {
  createEmergencyAlert,
  getEmergencyAlerts,
  type EmergencyAlert,
  type TriggerMethod,
} from './src/api';

const CLIENT_FILE_NUMBER = 'SA-DEMO-1042';
const DEMO_PIN = '2580';
const DEMO_LOCATION = 'Soweto, Gauteng (demo fallback)';
const TAP_WINDOW_MS = 1500;
const ALERT_COOLDOWN_MS = 8000;

type Feeling = 'Okay' | 'Unsure' | 'Not okay';

export default function App() {
  const [feeling, setFeeling] = useState<Feeling>('Okay');
  const [pin, setPin] = useState('');
  const [message, setMessage] = useState('');
  const [shakeEnabled, setShakeEnabled] = useState(false);
  const [shakeMessage, setShakeMessage] = useState('Tap to enable motion detection.');
  const [alerts, setAlerts] = useState<EmergencyAlert[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [savedFeeling, setSavedFeeling] = useState(false);
  const sendingRef = useRef(false);
  const lastAlertAtRef = useRef(0);
  const lastShakeAtRef = useRef(0);
  const triggerTapsRef = useRef<number[]>([]);
  const triggerRef = useRef<(method: TriggerMethod) => Promise<void>>(async () => undefined);

  async function refreshAlerts() {
    setLoadingAlerts(true);
    try {
      setAlerts(await getEmergencyAlerts());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not refresh the response status.');
    } finally {
      setLoadingAlerts(false);
    }
  }

  async function getDeviceLocation() {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') return { fallback_location: DEMO_LOCATION };

      const position = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 1000)),
      ]);
      if (!position) return { fallback_location: DEMO_LOCATION };

      return {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        fallback_location: DEMO_LOCATION,
      };
    } catch {
      return { fallback_location: DEMO_LOCATION };
    }
  }

  async function sendAlert(triggerMethod: TriggerMethod) {
    const now = Date.now();
    if (sendingRef.current || now - lastAlertAtRef.current < ALERT_COOLDOWN_MS) return;
    sendingRef.current = true;
    lastAlertAtRef.current = now;
    setMessage('Sending a simulated alert...');

    try {
      const location = await getDeviceLocation();
      await createEmergencyAlert({
        client_file_number: CLIENT_FILE_NUMBER,
        trigger_method: triggerMethod,
        victim_status: 'needs_help',
        triggered_at: new Date().toISOString(),
        ...location,
      });
      setMessage('Alert recorded. All dispatches are simulated.');
      await refreshAlerts();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The service is unavailable. Try again when connected.');
    } finally {
      sendingRef.current = false;
    }
  }

  triggerRef.current = sendAlert;

  useEffect(() => {
    void refreshAlerts();
  }, []);

  useEffect(() => {
    if (!shakeEnabled) return undefined;
    let subscription: { remove: () => void } | undefined;
    let active = true;

    void Accelerometer.isAvailableAsync().then((available) => {
      if (!active) return;
      if (!available) {
        setShakeMessage('Motion detection is unavailable on this device.');
        setShakeEnabled(false);
        return;
      }

      Accelerometer.setUpdateInterval(150);
      subscription = Accelerometer.addListener(({ x, y, z }) => {
        const magnitude = Math.hypot(x, y, z);
        const currentTime = Date.now();
        if (magnitude > 2.4 && currentTime - lastShakeAtRef.current > 1800) {
          lastShakeAtRef.current = currentTime;
          void triggerRef.current('shake');
        }
      });
      setShakeMessage('Motion trigger is enabled on this device.');
    }).catch(() => {
      setShakeMessage('Motion detection is unavailable on this device.');
      setShakeEnabled(false);
    });

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [shakeEnabled]);

  function countTriggerTap() {
    const now = Date.now();
    triggerTapsRef.current = triggerTapsRef.current.filter((time) => now - time <= TAP_WINDOW_MS);
    triggerTapsRef.current.push(now);
    if (triggerTapsRef.current.length >= 3) {
      triggerTapsRef.current = [];
      void sendAlert('triple_press');
    }
  }

  function submitPin() {
    const submittedPin = pin.trim();
    setPin('');
    if (submittedPin === DEMO_PIN) {
      void sendAlert('decoy_pin');
    } else {
      setMessage('Code not recognized.');
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        <View style={styles.topBar}>
          <View style={styles.brandLockup}>
            <View style={styles.brandMark}><Text style={styles.brandLetter}>m</Text></View>
            <Text style={styles.brandName}>moya</Text>
          </View>
          <View style={styles.topActions}>
            <Text style={styles.privateLabel}>Private session</Text>
            <Pressable accessibilityRole="button" onPress={() => router.replace('/weather')} style={styles.leaveButton}>
              <Text style={styles.leaveText}>Leave</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.headingBlock}>
          <Text style={styles.eyebrow}>YOUR SPACE / TODAY</Text>
          <Text style={styles.pageTitle}>A moment for yourself.</Text>
          <Text style={styles.pageSubtitle}>A quiet place to check in and find support when you need it.</Text>
          <View style={styles.fileNumber}><Text style={styles.fileNumberLabel}>DEMO CLIENT FILE</Text><Text style={styles.fileNumberValue}>{CLIENT_FILE_NUMBER}</Text></View>
        </View>

        <View style={styles.checkinPanel}>
          <Text style={styles.panelEyebrow}>PRIVATE CHECK-IN</Text>
          <Text style={styles.panelTitle}>How are things right now?</Text>
          <Text style={styles.panelCopy}>Your answer stays on this device unless you request support.</Text>
          <View style={styles.feelingRow}>
            {(['Okay', 'Unsure', 'Not okay'] as Feeling[]).map((option) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: feeling === option }}
                key={option}
                onPress={() => { setFeeling(option); setSavedFeeling(false); }}
                style={[styles.feelingButton, feeling === option && styles.feelingButtonSelected]}
              >
                <Text style={styles.feelingText}>{option}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => setSavedFeeling(true)} style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>{savedFeeling ? 'Private check-in saved' : 'Save private check-in'}</Text>
            <Text style={styles.buttonArrow}>›</Text>
          </Pressable>
        </View>

        <View style={styles.triggerPanel}>
          <View style={styles.panelHeadingRow}>
            <Text style={styles.panelEyebrow}>PRIVATE SUPPORT</Text>
            <Text style={styles.demoBadge}>DEMO</Text>
          </View>
          <Text style={styles.triggerTitle}>Need help?</Text>
          <Text style={styles.panelCopy}>Prototype alerts are simulated and do not contact emergency services.</Text>

          <Pressable accessibilityRole="button" onPress={countTriggerTap} style={styles.triggerRow}>
            <View style={styles.triggerSymbol}><Text style={styles.triggerSymbolText}>×3</Text></View>
            <View style={styles.triggerCopy}>
              <Text style={styles.triggerLabel}>Power sequence</Text>
              <Text style={styles.triggerHint}>Tap three times quickly to send a test alert.</Text>
            </View>
            <Text style={styles.rowArrow}>›</Text>
          </Pressable>

          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: shakeEnabled }}
            onPress={() => setShakeEnabled((enabled) => !enabled)}
            style={styles.triggerRow}
          >
            <View style={styles.triggerSymbol}><Text style={styles.triggerSymbolText}>~</Text></View>
            <View style={styles.triggerCopy}>
              <Text style={styles.triggerLabel}>{shakeEnabled ? 'Shake trigger enabled' : 'Enable shake trigger'}</Text>
              <Text style={styles.triggerHint}>{shakeMessage}</Text>
            </View>
            <Text style={styles.rowArrow}>{shakeEnabled ? 'ON' : '›'}</Text>
          </Pressable>

          <View style={styles.pinRow}>
            <View style={styles.triggerSymbol}><Text style={styles.triggerSymbolText}>#</Text></View>
            <TextInput
              accessibilityLabel="Private access code"
              autoCapitalize="none"
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={setPin}
              onSubmitEditing={submitPin}
              placeholder="Private access code"
              returnKeyType="go"
              secureTextEntry
              style={styles.pinInput}
              value={pin}
            />
            <Pressable accessibilityLabel="Submit access code" accessibilityRole="button" onPress={submitPin} style={styles.pinButton}>
              <Text style={styles.pinButtonText}>›</Text>
            </Pressable>
          </View>
          {!!message && <Text accessibilityLiveRegion="polite" style={styles.statusMessage}>{message}</Text>}
        </View>

        <View style={styles.statusPanel}>
          <View style={styles.statusHeading}>
            <View>
              <Text style={styles.panelEyebrow}>RESPONSE STATUS</Text>
              <Text style={styles.statusTitle}>Recent alerts</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={() => void refreshAlerts()} style={styles.refreshButton}>
              <Text style={styles.refreshText}>Refresh</Text>
            </Pressable>
          </View>
          {loadingAlerts ? (
            <ActivityIndicator color={COLORS.green} style={styles.loadingIndicator} />
          ) : alerts.length === 0 ? (
            <Text style={styles.emptyStatus}>No alerts recorded in this demo session.</Text>
          ) : (
            alerts.slice(0, 3).map((alert) => <AlertRow alert={alert} key={alert.id} />)
          )}
        </View>

        <View style={styles.privacyNote}>
          <Text style={styles.privacyTitle}>Your privacy matters</Text>
          <Text style={styles.privacyCopy}>Use synthetic details only. Quick exit changes this screen but does not erase server or device history.</Text>
        </View>
        <Text style={styles.footerNote}>DEMO ENVIRONMENT · NO LIVE DISPATCH</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function AlertRow({ alert }: { alert: EmergencyAlert }) {
  const timestamp = new Date(alert.triggered_at).toLocaleString();
  const place = alert.fallback_location || `${alert.latitude}, ${alert.longitude}`;
  return (
    <View style={styles.alertRow}>
      <View style={styles.alertRowTop}>
        <Text style={styles.alertStatus}>{alert.status.replaceAll('_', ' ')}</Text>
        <Text style={styles.alertTime}>{timestamp}</Text>
      </View>
      <Text style={styles.alertLocation}>{place}</Text>
      <Text style={styles.alertNumber}>{alert.client_file_number}</Text>
    </View>
  );
}

const COLORS = {
  paper: '#F4F4EB',
  panel: '#FFFEFA',
  ink: '#1D2B24',
  muted: '#6B776E',
  line: '#DCE1D8',
  green: '#245C43',
  greenDark: '#183F30',
  mint: '#DCE9D8',
  coral: '#C85C48',
  lime: '#D9E87C',
  clay: '#F0DFC8',
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.paper },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 34 },
  topBar: { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.line },
  brandLockup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { width: 30, height: 30, borderRadius: 15, backgroundColor: COLORS.lime, alignItems: 'center', justifyContent: 'center' },
  brandLetter: { color: COLORS.greenDark, fontFamily: 'serif', fontSize: 24, lineHeight: 28 },
  brandName: { color: COLORS.ink, fontSize: 21, fontWeight: '700' },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  privateLabel: { color: COLORS.muted, fontSize: 10 },
  leaveButton: { minHeight: 34, justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderColor: '#CBD4C8', borderRadius: 3 },
  leaveText: { color: COLORS.ink, fontSize: 11 },
  headingBlock: { paddingTop: 27, paddingBottom: 20 },
  eyebrow: { marginBottom: 8, color: COLORS.green, fontSize: 9, fontWeight: '700' },
  pageTitle: { maxWidth: 330, color: COLORS.ink, fontFamily: 'serif', fontSize: 36, lineHeight: 41 },
  pageSubtitle: { maxWidth: 340, marginTop: 8, color: COLORS.muted, fontSize: 12, lineHeight: 18 },
  fileNumber: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', marginTop: 15, paddingVertical: 6, paddingHorizontal: 9, borderRadius: 3, backgroundColor: '#E8ECE1' },
  fileNumberLabel: { color: COLORS.green, fontSize: 8, fontWeight: '700' },
  fileNumberValue: { color: COLORS.ink, fontSize: 10, fontWeight: '700' },
  checkinPanel: { padding: 17, borderWidth: 1, borderColor: COLORS.line, borderRadius: 4, backgroundColor: COLORS.panel },
  panelEyebrow: { color: COLORS.green, fontSize: 9, fontWeight: '700' },
  panelTitle: { marginTop: 9, color: COLORS.ink, fontFamily: 'serif', fontSize: 23, lineHeight: 28 },
  panelCopy: { marginTop: 5, color: COLORS.muted, fontSize: 11, lineHeight: 16 },
  feelingRow: { flexDirection: 'row', gap: 7, marginTop: 17, marginBottom: 16 },
  feelingButton: { flex: 1, minHeight: 43, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1, borderColor: COLORS.line, borderRadius: 3 },
  feelingButtonSelected: { borderColor: COLORS.green, backgroundColor: '#EFF5ED' },
  feelingText: { color: COLORS.ink, fontSize: 11 },
  primaryButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 3, backgroundColor: COLORS.green },
  primaryButtonText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  buttonArrow: { color: '#FFFFFF', fontSize: 20, lineHeight: 22 },
  triggerPanel: { marginTop: 14, padding: 16, borderWidth: 1, borderColor: COLORS.line, borderRadius: 4, backgroundColor: '#F9F9F1' },
  panelHeadingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  demoBadge: { paddingVertical: 3, paddingHorizontal: 6, borderRadius: 2, backgroundColor: '#F1E8C2', color: '#675A24', fontSize: 8, fontWeight: '700' },
  triggerTitle: { marginTop: 11, color: COLORS.ink, fontFamily: 'serif', fontSize: 22 },
  triggerRow: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: COLORS.line },
  triggerSymbol: { width: 31, height: 31, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#CBD8C9', borderRadius: 16 },
  triggerSymbolText: { color: COLORS.green, fontFamily: 'serif', fontSize: 15 },
  triggerCopy: { flex: 1 },
  triggerLabel: { color: COLORS.ink, fontSize: 11, fontWeight: '700' },
  triggerHint: { marginTop: 3, color: COLORS.muted, fontSize: 9, lineHeight: 13 },
  rowArrow: { minWidth: 22, color: COLORS.green, fontSize: 16, textAlign: 'right' },
  pinRow: { minHeight: 47, flexDirection: 'row', alignItems: 'center', gap: 9, borderTopWidth: 1, borderTopColor: COLORS.line },
  pinInput: { flex: 1, height: 36, paddingHorizontal: 9, borderWidth: 1, borderColor: '#CBD4C8', borderRadius: 3, backgroundColor: '#FFFFFF', color: COLORS.ink, fontSize: 11 },
  pinButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 3, backgroundColor: COLORS.green },
  pinButtonText: { color: '#FFFFFF', fontSize: 20 },
  statusMessage: { marginTop: 8, color: COLORS.greenDark, fontSize: 10, lineHeight: 15 },
  statusPanel: { marginTop: 15, padding: 16, borderWidth: 1, borderColor: COLORS.line, borderRadius: 4, backgroundColor: COLORS.panel },
  statusHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  statusTitle: { marginTop: 5, color: COLORS.ink, fontFamily: 'serif', fontSize: 21 },
  refreshButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderColor: COLORS.line, borderRadius: 3 },
  refreshText: { color: COLORS.green, fontSize: 10, fontWeight: '700' },
  loadingIndicator: { marginVertical: 14 },
  emptyStatus: { paddingVertical: 11, color: COLORS.muted, fontSize: 10 },
  alertRow: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: COLORS.line },
  alertRowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  alertStatus: { color: COLORS.greenDark, fontSize: 10, fontWeight: '700', textTransform: 'capitalize' },
  alertTime: { color: COLORS.muted, fontSize: 9 },
  alertLocation: { marginTop: 4, color: COLORS.ink, fontSize: 10 },
  alertNumber: { marginTop: 3, color: COLORS.muted, fontSize: 9 },
  privacyNote: { marginTop: 13, padding: 13, borderRadius: 4, backgroundColor: COLORS.mint },
  privacyTitle: { color: COLORS.greenDark, fontSize: 10, fontWeight: '700' },
  privacyCopy: { marginTop: 4, color: '#485E4D', fontSize: 9, lineHeight: 14 },
  footerNote: { marginTop: 17, color: COLORS.muted, fontSize: 8, fontWeight: '700', textAlign: 'center' },
  weatherScreen: { flex: 1, paddingHorizontal: 22, backgroundColor: '#EDF2F2' },
  weatherHeader: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 9 },
  weatherIcon: { width: 30, height: 30, paddingTop: 4, borderRadius: 15, backgroundColor: '#E5BA62', color: '#28393A', fontFamily: 'serif', fontSize: 18, textAlign: 'center' },
  weatherHeaderText: { color: '#28393A', fontSize: 13, fontWeight: '700' },
  weatherBody: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 65 },
  weatherEyebrow: { color: '#758B8A', fontSize: 9, fontWeight: '700' },
  weatherTemperature: { marginTop: 8, color: '#28393A', fontFamily: 'serif', fontSize: 90, lineHeight: 100 },
  weatherCondition: { color: '#536B6A', fontSize: 15 },
  weatherRange: { marginTop: 18, color: '#536B6A', fontSize: 11 },
  weatherNote: { maxWidth: 250, marginTop: 33, color: '#657B7A', fontSize: 12, textAlign: 'center' },
  weatherFooter: { paddingBottom: 28, color: '#8B9B9B', fontSize: 9, textAlign: 'center' },
});
