import Hls from 'hls.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import './AICamApp.css';

import { SettingsModal } from './aicam/SettingsModal';
import {
  AICamSettings,
  ConnectionMode,
  DEFAULT_SETTINGS,
  RECORDINGS_KEY,
  RecordingItem,
  SETTINGS_KEY
} from './aicam/types';
import { ToastStack, useToasts } from './aicam/ToastStack';
import { downloadObjectUrl, formatMs, nowId, preferredMimeType, qualityToConstraints, safeJsonParse } from './aicam/utils';

const HLS_URL_KEY = 'aicam.hlsUrl.v1';

const AICamApp: React.FC = () => {
  const { toasts, push } = useToasts();

  const [mode, setMode] = useState<ConnectionMode>('webcam');
  const [isConnected, setIsConnected] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [personDetected, setPersonDetected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const personDetectedRef = useRef(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settings, setSettings] = useState<AICamSettings>(() => {
    return safeJsonParse<AICamSettings>(localStorage.getItem(SETTINGS_KEY)) ?? DEFAULT_SETTINGS;
  });

  const [recordings, setRecordings] = useState<RecordingItem[]>(() => {
    const stored = safeJsonParse<Array<Omit<RecordingItem, 'objectUrl'> & { objectUrl?: string }>>(
      localStorage.getItem(RECORDINGS_KEY)
    );
    if (!stored) return [];
    return stored.map((r) => ({ ...r, objectUrl: '' }));
  });

  const [cameras, setCameras] = useState<Array<{ deviceId: string; label: string }>>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');

  const [hlsUrl, setHlsUrl] = useState<string>(() => localStorage.getItem(HLS_URL_KEY) ?? '');
  const hlsRef = useRef<Hls | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const demoCanvasRef = useRef<HTMLCanvasElement>(null);

  const webcamStreamRef = useRef<MediaStream | null>(null);
  const demoStreamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordChunksRef = useRef<BlobPart[]>([]);
  const recordStartedAtRef = useRef<number>(0);
  const stopAfterNoPersonTimerRef = useRef<number | null>(null);

  useEffect(() => {
    personDetectedRef.current = personDetected;
  }, [personDetected]);

  const supportedMimeType = useMemo(() => {
    if (typeof MediaRecorder === 'undefined') return null;
    const candidate = preferredMimeType(settings.video.format);
    if (MediaRecorder.isTypeSupported(candidate)) return candidate;
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8,opus')) return 'video/webm;codecs=vp8,opus';
    if (MediaRecorder.isTypeSupported('video/webm')) return 'video/webm';
    return null;
  }, [settings.video.format]);

  function persistRecordingsMetadata(next: RecordingItem[]) {
    const meta = next.map(({ id, createdAtIso, durationMs, mimeType }) => ({ id, createdAtIso, durationMs, mimeType }));
    localStorage.setItem(RECORDINGS_KEY, JSON.stringify(meta));
  }

  function destroyHls() {
    if (!hlsRef.current) return;
    try {
      hlsRef.current.destroy();
    } finally {
      hlsRef.current = null;
    }
  }

  function cleanupStreams() {
    destroyHls();
    if (webcamStreamRef.current) {
      webcamStreamRef.current.getTracks().forEach((t) => t.stop());
      webcamStreamRef.current = null;
    }
    if (demoStreamRef.current) {
      demoStreamRef.current.getTracks().forEach((t) => t.stop());
      demoStreamRef.current = null;
    }
    if (videoRef.current) {
      (videoRef.current as any).srcObject = null;
      videoRef.current.removeAttribute('src');
      videoRef.current.load();
    }
    setIsConnected(false);
  }

  async function refreshCameras() {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      const mapped = videoInputs.map((d, idx) => ({ deviceId: d.deviceId, label: d.label || `Камера ${idx + 1}` }));
      setCameras(mapped);
      if (!selectedCameraId && mapped.length > 0) setSelectedCameraId(mapped[0].deviceId);
    } catch (e: any) {
      setError(`Ошибка получения списка камер: ${e?.message ?? String(e)}`);
    }
  }

  async function connectWebcam(deviceId?: string) {
    setError(null);
    cleanupStreams();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: deviceId ? { exact: deviceId } : undefined, ...qualityToConstraints(settings.video.quality) },
        audio: settings.video.includeAudio
      });
      webcamStreamRef.current = stream;
      if (videoRef.current) {
        (videoRef.current as any).srcObject = stream;
        await videoRef.current.play();
      }
      setIsConnected(true);
      push('success', 'Подключено');
    } catch (e: any) {
      const name = e?.name as string | undefined;
      if (name === 'NotAllowedError') setError('Доступ к камере запрещён. Разрешите доступ и попробуйте снова.');
      else if (name === 'NotFoundError') setError('Камера не найдена. Проверьте подключение устройства.');
      else setError(`Ошибка доступа к камере: ${e?.message ?? String(e)}`);
      push('error', 'Ошибка подключения');
    }
  }

  async function connectIpCameraHls() {
    setError(null);
    cleanupStreams();

    const url = hlsUrl.trim();
    if (!url) {
      setError('HLS URL не указан');
      push('error', 'Ошибка подключения');
      return;
    }
    localStorage.setItem(HLS_URL_KEY, url);

    const video = videoRef.current;
    if (!video) {
      setError('Не удалось инициализировать плеер');
      return;
    }

    try {
      if (Hls.isSupported()) {
        const hls = new Hls();
        hlsRef.current = hls;
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data?.fatal) {
            setError('Ошибка воспроизведения HLS.');
            push('error', 'Ошибка подключения');
          }
        });
        hls.loadSource(url);
        hls.attachMedia(video);
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = url;
      } else {
        setError('HLS не поддерживается в этом браузере');
        push('error', 'Ошибка подключения');
        return;
      }

      await video.play();
      setIsConnected(true);
      push('success', 'Подключено');
    } catch (e: any) {
      setError(`Не удалось подключиться к камере: ${e?.message ?? String(e)}`);
      push('error', 'Ошибка подключения');
    }
  }

  function connectDemo() {
    setError(null);
    cleanupStreams();

    const canvas = demoCanvasRef.current;
    if (!canvas) return setError('Не удалось инициализировать демо-режим');
    const ctx = canvas.getContext('2d');
    if (!ctx) return setError('Не удалось инициализировать демо-режим');

    canvas.width = 1280;
    canvas.height = 720;

    let raf = 0;
    const start = Date.now();
    const draw = () => {
      const t = Date.now() - start;
      ctx.fillStyle = '#0b1020';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#9aa4b2';
      ctx.font =
        '14px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
      ctx.fillText('[СИМУЛЯЦИЯ]', 16, 24);
      ctx.fillText(new Date().toLocaleTimeString('ru-RU'), 16, 48);

      const x = Math.floor(((t / 8) % canvas.width));
      const grad = ctx.createLinearGradient(x - 200, 0, x + 200, 0);
      grad.addColorStop(0, 'rgba(0,255,180,0)');
      grad.addColorStop(0.5, 'rgba(0,255,180,0.35)');
      grad.addColorStop(1, 'rgba(0,255,180,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (personDetectedRef.current) {
        ctx.strokeStyle = 'rgba(0,255,0,0.85)';
        ctx.lineWidth = 3;
        ctx.strokeRect(220, 140, 420, 420);
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(220, 110, 160, 26);
        ctx.fillStyle = '#fff';
        ctx.font = '14px system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif';
        ctx.fillText('Человек', 232, 129);
      }

      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);

    const stream = (canvas as any).captureStream?.(30) as MediaStream | undefined;
    if (stream) {
      demoStreamRef.current = stream;
      if (videoRef.current) {
        (videoRef.current as any).srcObject = stream;
        videoRef.current.play().catch(() => {});
      }
    }

    (connectDemo as any).__stop = () => window.cancelAnimationFrame(raf);
    setIsConnected(true);
    push('success', 'Подключено');
  }

  function disconnect() {
    if (mode === 'demo') {
      const stopDemo = (connectDemo as any).__stop as (() => void) | undefined;
      if (typeof stopDemo === 'function') stopDemo();
    }
    cleanupStreams();
    setPersonDetected(false);
    push('info', 'Остановить');
  }

  function startRecording() {
    if (isRecording) return;
    if (!supportedMimeType) {
      setError('Ошибка запуска записи: MediaRecorder не поддерживается в этом окружении.');
      push('error', 'Ошибка запуска записи');
      return;
    }
    const sourceStream = webcamStreamRef.current ?? demoStreamRef.current;
    if (!sourceStream) {
      setError('Ошибка запуска записи: источник не активен.');
      push('error', 'Ошибка запуска записи');
      return;
    }

    try {
      recordChunksRef.current = [];
      recordStartedAtRef.current = Date.now();

      const recorder = new MediaRecorder(sourceStream, { mimeType: supportedMimeType });
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) recordChunksRef.current.push(evt.data);
      };
      recorder.onstop = () => {
        const durationMs = Date.now() - recordStartedAtRef.current;
        const blob = new Blob(recordChunksRef.current, { type: supportedMimeType });
        const objectUrl = URL.createObjectURL(blob);

        const item: RecordingItem = {
          id: nowId('rec'),
          createdAtIso: new Date().toISOString(),
          durationMs,
          objectUrl,
          mimeType: supportedMimeType
        };

        setRecordings((prev) => {
          const next = [item, ...prev];
          persistRecordingsMetadata(next);
          return next;
        });

        if (settings.storage.saveToComputer) {
          const ext = settings.video.format === 'mp4' ? 'mp4' : 'webm';
          const filename = `aicam-${new Date().toISOString().replace(/[:.]/g, '-')}.${ext}`;
          downloadObjectUrl(objectUrl, filename);
          push('success', 'Файл загружен в папку загрузок');
        } else {
          push('success', 'Запись сохранена');
        }
      };

      recorder.start(1000);
      recorderRef.current = recorder;
      setIsRecording(true);
      push('success', 'Запись начата');
    } catch (e: any) {
      setError(`Ошибка запуска записи: ${e?.message ?? String(e)}`);
      push('error', 'Ошибка запуска записи');
    }
  }

  function stopRecording() {
    if (!isRecording) return;
    try {
      recorderRef.current?.stop();
    } finally {
      recorderRef.current = null;
      setIsRecording(false);
      push('info', 'Запись остановлена');
    }
  }

  useEffect(() => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    refreshCameras();
    const onDeviceChange = () => refreshCameras();
    navigator.mediaDevices.addEventListener?.('devicechange', onDeviceChange as any);
    return () => navigator.mediaDevices.removeEventListener?.('devicechange', onDeviceChange as any);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode !== 'webcam' || !isConnected) return;
    connectWebcam(selectedCameraId).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCameraId, settings.video.quality, settings.video.includeAudio]);

  useEffect(() => {
    setError(null);
    setPersonDetected(false);
    if (stopAfterNoPersonTimerRef.current) {
      window.clearTimeout(stopAfterNoPersonTimerRef.current);
      stopAfterNoPersonTimerRef.current = null;
    }
    stopRecording();
    cleanupStreams();

    const stopDemo = (connectDemo as any).__stop as (() => void) | undefined;
    if (typeof stopDemo === 'function') stopDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  useEffect(() => {
    if (!isConnected) return;
    if (mode === 'ip') {
      setPersonDetected(false);
      return;
    }
    const interval = window.setInterval(() => {
      const detected = Math.random() < 0.18;
      setPersonDetected(detected);
      if (detected) push('info', 'Обнаружен человек в кадре');
    }, 1500);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, mode]);

  useEffect(() => {
    if (!settings.video.autoRecordOnPerson) return;
    if (!isConnected) return;
    if (mode === 'ip') return;

    if (personDetected) {
      if (stopAfterNoPersonTimerRef.current) {
        window.clearTimeout(stopAfterNoPersonTimerRef.current);
        stopAfterNoPersonTimerRef.current = null;
      }
      if (!isRecording) startRecording();
      return;
    }

    if (isRecording && !stopAfterNoPersonTimerRef.current) {
      stopAfterNoPersonTimerRef.current = window.setTimeout(() => {
        stopAfterNoPersonTimerRef.current = null;
        stopRecording();
      }, 5000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [personDetected, isConnected, settings.video.autoRecordOnPerson, mode, isRecording]);

  function saveSettings() {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    push('success', 'Настройки сохранены');
    setSettingsOpen(false);
  }

  const connectionHint = mode === 'webcam' ? 'Веб-камера' : mode === 'ip' ? 'HLS — рекомендуемый метод' : 'Демо режим';
  const statusText = !isConnected ? 'Видеопоток не активен' : 'Подключено';
  const detectionText = personDetected ? 'Человек обнаружен' : 'Человек не обнаружен';
  const recordText = isRecording ? 'Идет запись' : 'Запись остановлена';

  return (
    <div className="aicam">
      <header className="aicam-header">
        <div className="aicam-header-left">
          <div className="aicam-title">AiCam</div>
          <div className="aicam-subtitle">Система распознавания объектов</div>
        </div>
        <div className="aicam-header-right">
          <div className={`pill ${isConnected ? 'pill-ok' : 'pill-muted'}`}>
            <span className="dot" />
            <span>Статус: {isConnected ? 'Подключено' : 'Остановлено'}</span>
          </div>
          <button className="btn" onClick={() => setSettingsOpen(true)}>
            Настройки
          </button>
        </div>
      </header>

      <main className="aicam-main">
        <section className="card video-card">
          <div className="card-head">
            <div className="card-title">Камера</div>
            <div className="card-meta">{connectionHint}</div>
          </div>

          <div className="video-wrap">
            <video ref={videoRef} className="video" controls muted playsInline />
            <canvas ref={demoCanvasRef} className="demo-canvas" />

            {!isConnected && (
              <div className="video-empty">
                <div className="video-empty-title">Видеопоток не активен</div>
                <div className="video-empty-subtitle">Веб-камера, HLS URL (через «IP камера»), или демо-режим</div>
              </div>
            )}

            {isConnected && (
              <div className="video-badges">
                <span className={`badge ${personDetected ? 'badge-ok' : 'badge-muted'}`}>
                  {personDetected ? 'Человек обнаружен' : 'Человек не обнаружен'}
                </span>
                <span className={`badge ${isRecording ? 'badge-rec' : 'badge-muted'}`}>
                  {isRecording ? 'Идет запись' : 'Запись остановлена'}
                </span>
              </div>
            )}
          </div>

          <div className="controls-row">
            <div className="segmented">
              <button className={`seg-btn ${mode === 'webcam' ? 'seg-active' : ''}`} onClick={() => setMode('webcam')}>
                Веб-камера
              </button>
              <button className={`seg-btn ${mode === 'ip' ? 'seg-active' : ''}`} onClick={() => setMode('ip')}>
                IP камера
              </button>
              <button className={`seg-btn ${mode === 'demo' ? 'seg-active' : ''}`} onClick={() => setMode('demo')}>
                ДЕМО
              </button>
            </div>

            {mode === 'webcam' && (
              <div className="inline">
                <label className="label">Выберите камеру</label>
                <select className="select" value={selectedCameraId} onChange={(e) => setSelectedCameraId(e.target.value)}>
                  {cameras.length === 0 && <option value="">Камера не найдена</option>}
                  {cameras.map((c) => (
                    <option key={c.deviceId} value={c.deviceId}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <button className="btn btn-ghost" onClick={refreshCameras}>
                  Обновить
                </button>
              </div>
            )}

            {mode === 'ip' && (
              <div className="inline">
                <label className="label">HLS URL</label>
                <input
                  className="input"
                  value={hlsUrl}
                  onChange={(e) => setHlsUrl(e.target.value)}
                  placeholder="https://.../stream.m3u8"
                />
              </div>
            )}

            <div className="inline">
              {!isConnected ? (
                <>
                  {mode === 'webcam' && (
                    <button className="btn btn-primary" onClick={() => connectWebcam(selectedCameraId)}>
                      Подключить
                    </button>
                  )}
                  {mode === 'ip' && (
                    <button className="btn btn-primary" onClick={connectIpCameraHls}>
                      Подключить
                    </button>
                  )}
                  {mode === 'demo' && (
                    <button className="btn btn-primary" onClick={connectDemo}>
                      Подключить
                    </button>
                  )}
                </>
              ) : (
                <button className="btn btn-danger" onClick={disconnect}>
                  Остановить
                </button>
              )}

              {mode !== 'ip' && (
                <>
                  {!isRecording ? (
                    <button className="btn btn-ghost" onClick={startRecording} disabled={!isConnected}>
                      Запись начата
                    </button>
                  ) : (
                    <button className="btn btn-ghost" onClick={stopRecording}>
                      Запись остановлена
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="help-row">
            <div className="help">
              <div className="help-title">Настройки записи</div>
              <div className="help-text">
                • Запись начинается автоматически при обнаружении человека
                <br />• Запись останавливается через 5 секунд после исчезновения человека из кадра
                <br />• Все записи сохраняются автоматически
              </div>
            </div>
          </div>
        </section>

        <aside className="side">
          <section className="card">
            <div className="card-head">
              <div className="card-title">Статус</div>
            </div>
            <div className="kv">
              <div className="kv-row">
                <span className="kv-k">Источник:</span>
                <span className="kv-v">{connectionHint}</span>
              </div>
              <div className="kv-row">
                <span className="kv-k">Статус:</span>
                <span className="kv-v">{statusText}</span>
              </div>
              <div className="kv-row">
                <span className="kv-k">Объект:</span>
                <span className="kv-v">{detectionText}</span>
              </div>
              <div className="kv-row">
                <span className="kv-k">Запись:</span>
                <span className="kv-v">{recordText}</span>
              </div>
            </div>

            {supportedMimeType === null && <div className="note">MediaRecorder не поддерживается в этом окружении.</div>}
            {mode === 'ip' && <div className="note">Для IP-камеры в этой версии поддержан только HLS URL.</div>}
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title">Записи ({recordings.length})</div>
              <div className="card-meta">Записи будут создаваться автоматически при обнаружении человека</div>
            </div>

            {recordings.length === 0 ? (
              <div className="empty">Записей пока нет</div>
            ) : (
              <div className="list">
                {recordings.map((r) => (
                  <div key={r.id} className="list-item">
                    <div className="list-item-main">
                      <div className="list-item-title">{new Date(r.createdAtIso).toLocaleString('ru-RU')}</div>
                      <div className="list-item-sub">Длительность: {formatMs(r.durationMs)}</div>
                    </div>
                    <div className="list-item-actions">
                      <button
                        className="btn btn-ghost"
                        onClick={() => {
                          if (!r.objectUrl) return push('error', 'Файл недоступен после перезапуска приложения.');
                          const ext = r.mimeType.includes('mp4') ? 'mp4' : 'webm';
                          downloadObjectUrl(r.objectUrl, `aicam-${r.id}.${ext}`);
                        }}
                        disabled={!r.objectUrl}
                      >
                        Скачать
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </main>

      {error && (
        <div className="aicam-error">
          <div className="aicam-error-text">{error}</div>
          <button className="btn btn-ghost" onClick={() => setError(null)}>
            Отменить
          </button>
        </div>
      )}

      <ToastStack toasts={toasts} />

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={setSettings}
          onCancel={() => setSettingsOpen(false)}
          onSave={saveSettings}
        />
      )}

      <footer className="aicam-footer">
        <span>AiCam • демо-реализация UI по макету</span>
      </footer>
    </div>
  );
};

export default AICamApp;
