export type TriggerMethod = 'triple_press' | 'shake' | 'decoy_pin' | 'manual_demo';

export type EmergencyAlert = {
  id: string;
  client_file_number: string;
  trigger_method: TriggerMethod;
  victim_status: 'needs_help' | 'unsafe' | 'unknown';
  triggered_at: string;
  latitude: number | null;
  longitude: number | null;
  fallback_location: string | null;
  status: string;
  dispatches: {
    destination: string;
    label: string;
    delivery_status: string;
    message: string;
  }[];
};

export type CreateAlertRequest = {
  client_file_number: string;
  trigger_method: TriggerMethod;
  victim_status: 'needs_help' | 'unsafe' | 'unknown';
  triggered_at: string;
  latitude?: number;
  longitude?: number;
  fallback_location: string;
};

const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, init);
  } catch {
    throw new Error(`Cannot reach the Moya API at ${API_BASE_URL}. Check the API URL and network.`);
  }
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof body.detail === 'string' ? body.detail : 'The request could not be completed.';
    throw new Error(detail);
  }
  return body as T;
}

export function createEmergencyAlert(payload: CreateAlertRequest): Promise<EmergencyAlert> {
  return request<EmergencyAlert>('/api/v1/emergency-alerts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
}

export function getEmergencyAlerts(): Promise<EmergencyAlert[]> {
  return request<EmergencyAlert[]>('/api/v1/emergency-alerts');
}