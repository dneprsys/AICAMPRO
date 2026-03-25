export type ConnectionMode = 'webcam' | 'ip' | 'demo';

export type VideoQuality = 'low' | 'medium' | 'high' | 'ultra';
export type VideoFormat = 'mp4' | 'webm';

export type ToastKind = 'info' | 'success' | 'error';

export type AICamSettings = {
  storage: {
    saveToComputer: boolean;
    saveToGoogleDrive: boolean;
    googleDriveFolder: string;
  };
  video: {
    format: VideoFormat;
    quality: VideoQuality;
    includeAudio: boolean;
    autoRecordOnPerson: boolean;
  };
  notifications: {
    sendEmail: boolean;
    emailAddress: string;
    sendTelegram: boolean;
    telegramBotToken: string;
    telegramChatId: string;
  };
  cloud: {
    enabled: boolean;
    serverUrl: string;
    login: string;
    password: string;
    autoUpload: boolean;
  };
};

export type RecordingItem = {
  id: string;
  createdAtIso: string;
  durationMs: number;
  objectUrl: string;
  mimeType: string;
};

export const SETTINGS_KEY = 'aicam.settings.v1';
export const RECORDINGS_KEY = 'aicam.recordings.v1';

export const DEFAULT_SETTINGS: AICamSettings = {
  storage: {
    saveToComputer: true,
    saveToGoogleDrive: false,
    googleDriveFolder: ''
  },
  video: {
    format: 'webm',
    quality: 'medium',
    includeAudio: false,
    autoRecordOnPerson: true
  },
  notifications: {
    sendEmail: false,
    emailAddress: '',
    sendTelegram: false,
    telegramBotToken: '',
    telegramChatId: ''
  },
  cloud: {
    enabled: false,
    serverUrl: '',
    login: '',
    password: '',
    autoUpload: false
  }
};

