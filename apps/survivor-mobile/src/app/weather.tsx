import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';

export default function WeatherScreen() {
  return (
    <SafeAreaView style={styles.screen}>
      <StatusBar style="dark" />
      <View style={styles.header}>
        <Text style={styles.icon}>S</Text>
        <Text style={styles.headerText}>Local weather</Text>
      </View>
      <View style={styles.body}>
        <Text style={styles.eyebrow}>SOWETO, GAUTENG</Text>
        <Text style={styles.temperature}>22°</Text>
        <Text style={styles.condition}>Partly cloudy</Text>
        <Text style={styles.range}>H 25°     L 14°</Text>
        <Text style={styles.note}>A mild afternoon. Light wind from the south.</Text>
      </View>
      <Text style={styles.footer}>Updated just now</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 22, backgroundColor: '#EDF2F2' },
  header: { minHeight: 55, flexDirection: 'row', alignItems: 'center', gap: 9 },
  icon: { width: 30, height: 30, paddingTop: 4, borderRadius: 15, backgroundColor: '#E5BA62', color: '#28393A', fontFamily: 'serif', fontSize: 18, textAlign: 'center' },
  headerText: { color: '#28393A', fontSize: 13, fontWeight: '700' },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 65 },
  eyebrow: { color: '#758B8A', fontSize: 9, fontWeight: '700' },
  temperature: { marginTop: 8, color: '#28393A', fontFamily: 'serif', fontSize: 90, lineHeight: 100 },
  condition: { color: '#536B6A', fontSize: 15 },
  range: { marginTop: 18, color: '#536B6A', fontSize: 11 },
  note: { maxWidth: 250, marginTop: 33, color: '#657B7A', fontSize: 12, textAlign: 'center' },
  footer: { paddingBottom: 28, color: '#8B9B9B', fontSize: 9, textAlign: 'center' },
});