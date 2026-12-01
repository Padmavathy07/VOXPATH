export type LanguageCode = 'en' | 'ta' | 'tanglish';
export type TextSize = 'normal' | 'large' | 'xlarge';
export type AlertIntensity = 'low' | 'medium' | 'high';

export interface UserPreferences {
  visual_assist: boolean;
  hearing_assist: boolean;
  language: LanguageCode;
  haptic_enabled: boolean;
  voice_alerts_enabled: boolean;
  visual_alerts_enabled: boolean;
  speech_rate: number;
  preferred_voice: string | null;
  text_size: TextSize;
  high_contrast: boolean;
  alert_intensity: AlertIntensity;
  notification_categories: string[];
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: 'user' | 'admin';
  is_active: boolean;
  created_at: string;
  preferences?: UserPreferences | null;
}

export interface SavedLocation {
  id: string;
  label: string;
  address: string | null;
  latitude: number;
  longitude: number;
  created_at: string;
}

export interface EvidenceItem {
  id: string;
  file_path: string;
  mime_type: string;
  file_size_bytes: number;
  user_consented: boolean;
  created_at: string;
}

export interface VerificationItem {
  id: string;
  action: string;
  previous_status: string | null;
  new_status: string;
  notes: string | null;
  verifier_id: string | null;
  created_at: string;
}

export interface AccessibilityReport {
  id: string;
  category: string;
  title: string;
  description: string;
  severity: 'low' | 'medium' | 'high';
  latitude: number;
  longitude: number;
  address_hint: string | null;
  status: string;
  source: string;
  is_sample: boolean;
  reporter_id: string | null;
  ai_confidence: number | null;
  flag_count: number;
  duplicate_of_id: string | null;
  created_at: string;
  updated_at: string;
  distance_m?: number | null;
  evidence_items: EvidenceItem[];
  verifications: VerificationItem[];
}

export interface ChatResponse {
  conversation_id: string;
  spoken_text: string;
  display_text: string;
  detected_language: LanguageCode;
  intent: string;
  suggested_next_action: string | null;
  follow_up_question: string | null;
  structured_data: Record<string, any>;
  service_status: 'ok' | 'unconfigured' | 'unavailable';
  model_used: string | null;
  error_detail: string | null;
}

export interface DetectionItem {
  detection_id: string | null;
  class_name: string;
  obstacle_category: string;
  confidence: number;
  bbox_xyxy: [number, number, number, number];
  bbox_normalized: [number, number, number, number];
  severity: 'low' | 'medium' | 'high';
  warning_title: string;
  warning_message: string;
  status: string;
  timestamp: string;
}

export interface VisionDetectResponse {
  available: boolean;
  model_name: string | null;
  image_width: number | null;
  image_height: number | null;
  detections: DetectionItem[];
  primary_alert: DetectionItem | null;
  message: string;
  safety_notice: string;
}

export interface VisionStatusResponse {
  available: boolean;
  backend: string;
  model_path: string;
  confidence_threshold: number;
  iou_threshold: number;
  supported_classes: string[];
  message: string;
}

export interface RouteStep {
  instruction: string;
  maneuver_type?: string;
  modifier?: string | null;
  name: string;
  distance_m: number;
  duration_s: number;
  location?: [number, number] | null; // [lng, lat]
}

export interface RouteOption {
  route_index: number;
  summary: string;
  distance_m: number;
  duration_s: number;
  geometry_geojson: {
    type: string;
    coordinates: [number, number][];
  };
  nearby_obstacles_count: number;
  live_obstacles_count: number;
  sample_obstacles_count: number;
  verified_obstacles_count: number;
  barriers: Array<{
    id: string;
    title: string;
    category: string;
    severity: string;
    status: string;
    source?: string;
    is_sample: boolean;
    distance_to_route_m: number;
    latitude: number;
    longitude: number;
    created_at?: string;
    matches_avoid_preference: boolean;
  }>;
  steps: RouteStep[];
  data_freshness: string;
  safety_disclaimer: string;
}

export interface RouteCompareResponse {
  routing_available: boolean;
  provider: string;
  message: string;
  routes: RouteOption[];
  area_reports: Array<{
    id: string;
    title: string;
    category: string;
    severity: string;
    status: string;
    source?: string;
    is_sample: boolean;
    latitude: number;
    longitude: number;
    created_at?: string;
    distance_from_midpoint_m: number;
  }>;
  safety_disclaimer: string;
}

export interface HealthStatus {
  status: 'ok' | 'degraded';
  app: string;
  version: string;
  uptime_seconds?: number;
  timestamp?: string;
  database: {
    connected: boolean;
    dialect: string;
    postgis_available: boolean;
    live_reports_count?: number;
    sample_reports_count?: number;
  };
  ai: {
    groq_configured: boolean;
    model: string;
  };
  vision: {
    available: boolean;
    backend: string;
    supported_class_count?: number;
    message: string;
  };
  routing: {
    provider: string;
    api_url: string;
    reachable?: boolean;
  };
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  spoken_message: string | null;
  severity: string;
  category: string;
  is_read: boolean;
  report_id: string | null;
  created_at: string;
}
