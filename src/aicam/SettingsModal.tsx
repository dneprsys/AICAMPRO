import React, { useState } from 'react';
import { AICamSettings, VideoFormat, VideoQuality } from './types';

function qualityLabel(quality: VideoQuality) {
  switch (quality) {
    case 'low':
      return 'Низкое — 480p, ~1 Мбит/с';
    case 'medium':
      return 'Среднее — 720p, ~2.5 Мбит/с';
    case 'high':
      return 'Высокое — 1080p, ~5 Мбит/с';
    case 'ultra':
      return 'Ультра — 4K, ~15 Мбит/с';
  }
}

function formatLabel(format: VideoFormat) {
  return format === 'mp4'
    ? 'MP4 (H.264) — лучшая совместимость'
    : 'WebM (VP9) — меньший размер файла';
}

export const SettingsModal: React.FC<{
  initialTab?: 'storage' | 'video' | 'notifications' | 'cloud';
  settings: AICamSettings;
  onChange: (next: AICamSettings) => void;
  onCancel: () => void;
  onSave: () => void;
}> = ({ initialTab = 'storage', settings, onChange, onCancel, onSave }) => {
  const [tab, setTab] = useState<'storage' | 'video' | 'notifications' | 'cloud'>(initialTab);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal">
        <div className="modal-head">
          <div className="modal-title">Настройки системы</div>
          <button className="btn btn-ghost" onClick={onCancel} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="tabs">
          <button className={`tab ${tab === 'storage' ? 'tab-active' : ''}`} onClick={() => setTab('storage')}>
            Хранение
          </button>
          <button className={`tab ${tab === 'video' ? 'tab-active' : ''}`} onClick={() => setTab('video')}>
            Видео
          </button>
          <button className={`tab ${tab === 'notifications' ? 'tab-active' : ''}`} onClick={() => setTab('notifications')}>
            Уведомления
          </button>
          <button className={`tab ${tab === 'cloud' ? 'tab-active' : ''}`} onClick={() => setTab('cloud')}>
            Облако
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-hint">Настройте параметры записи, сохранения и уведомлений</div>

          {tab === 'storage' && (
            <div className="form">
              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.storage.saveToComputer}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        storage: { ...settings.storage, saveToComputer: e.target.checked }
                      })
                    }
                  />
                  <span>Сохранять на компьютер</span>
                </label>
                <div className="note">В браузере файлы автоматически сохраняются в папку загрузок</div>
              </div>

              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.storage.saveToGoogleDrive}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        storage: { ...settings.storage, saveToGoogleDrive: e.target.checked }
                      })
                    }
                  />
                  <span>Автосохранение в Google Drive</span>
                </label>
                <button
                  className="btn btn-ghost"
                  onClick={() =>
                    window.alert('Для работы с Google Drive требуется настроить OAuth2. В демо-режиме это симуляция.')
                  }
                >
                  Авторизоваться в Google Drive
                </button>
              </div>

              <div className="row">
                <label className="label">Папка в Google Drive</label>
                <input
                  className="input"
                  placeholder="Папка для сохранения"
                  value={settings.storage.googleDriveFolder}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      storage: { ...settings.storage, googleDriveFolder: e.target.value }
                    })
                  }
                />
                <div className="note">Для выбора папки используйте десктопное приложение.</div>
              </div>
            </div>
          )}

          {tab === 'video' && (
            <div className="form">
              <div className="row">
                <label className="label">Формат видео</label>
                <select
                  className="select"
                  value={settings.video.format}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      video: { ...settings.video, format: e.target.value as VideoFormat }
                    })
                  }
                >
                  <option value="mp4">{formatLabel('mp4')}</option>
                  <option value="webm">{formatLabel('webm')}</option>
                </select>
                <div className="note">MP4 - лучшая совместимость, WebM - меньший размер файла</div>
              </div>

              <div className="row">
                <label className="label">Качество видео</label>
                <select
                  className="select"
                  value={settings.video.quality}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      video: { ...settings.video, quality: e.target.value as VideoQuality }
                    })
                  }
                >
                  <option value="low">{qualityLabel('low')}</option>
                  <option value="medium">{qualityLabel('medium')}</option>
                  <option value="high">{qualityLabel('high')}</option>
                  <option value="ultra">{qualityLabel('ultra')}</option>
                </select>
                <div className="note">
                  💡 Более высокое качество требует больше места на диске и может увеличить нагрузку на процессор
                </div>
              </div>

              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.video.includeAudio}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        video: { ...settings.video, includeAudio: e.target.checked }
                      })
                    }
                  />
                  <span>Включить аудио</span>
                </label>
              </div>

              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.video.autoRecordOnPerson}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        video: { ...settings.video, autoRecordOnPerson: e.target.checked }
                      })
                    }
                  />
                  <span>Автоматическая запись при обнаружении людей</span>
                </label>
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="form">
              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.notifications.sendEmail}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        notifications: { ...settings.notifications, sendEmail: e.target.checked }
                      })
                    }
                  />
                  <span>Email уведомления</span>
                </label>
              </div>

              <div className="row">
                <label className="label">Email адрес</label>
                <input
                  className="input"
                  placeholder="Email адрес"
                  value={settings.notifications.emailAddress}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      notifications: { ...settings.notifications, emailAddress: e.target.value }
                    })
                  }
                />
                <div className="note">Будут отправляться уведомления при обнаружении человека и начале записи</div>
              </div>

              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.notifications.sendTelegram}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        notifications: { ...settings.notifications, sendTelegram: e.target.checked }
                      })
                    }
                  />
                  <span>Telegram уведомления</span>
                </label>
              </div>

              <div className="grid2">
                <div className="row">
                  <label className="label">Bot Token</label>
                  <input
                    className="input"
                    placeholder="Токен"
                    value={settings.notifications.telegramBotToken}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        notifications: { ...settings.notifications, telegramBotToken: e.target.value }
                      })
                    }
                  />
                </div>
                <div className="row">
                  <label className="label">Chat ID</label>
                  <input
                    className="input"
                    placeholder="Chat ID"
                    value={settings.notifications.telegramChatId}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        notifications: { ...settings.notifications, telegramChatId: e.target.value }
                      })
                    }
                  />
                </div>
              </div>

              <div className="note">
                Как получить Bot Token и Chat ID:
                <ol className="ol">
                  <li>Найдите @BotFather в Telegram</li>
                  <li>Создайте бота командой /newbot</li>
                  <li>Получите токен</li>
                  <li>Найдите @userinfobot для получения Chat ID</li>
                </ol>
              </div>
            </div>
          )}

          {tab === 'cloud' && (
            <div className="form">
              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.cloud.enabled}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        cloud: { ...settings.cloud, enabled: e.target.checked }
                      })
                    }
                  />
                  <span>Подключить облачный сервер</span>
                </label>
                <div className="note">Поддерживаются RTSP, HTTP, WebSocket потоки</div>
              </div>

              <div className="row">
                <label className="label">URL сервера</label>
                <input
                  className="input"
                  placeholder="URL сервера"
                  value={settings.cloud.serverUrl}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      cloud: { ...settings.cloud, serverUrl: e.target.value }
                    })
                  }
                />
              </div>

              <div className="grid2">
                <div className="row">
                  <label className="label">Логин</label>
                  <input
                    className="input"
                    placeholder="Логин"
                    value={settings.cloud.login}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        cloud: { ...settings.cloud, login: e.target.value }
                      })
                    }
                  />
                </div>
                <div className="row">
                  <label className="label">Пароль</label>
                  <input
                    className="input"
                    placeholder="Пароль"
                    type="password"
                    value={settings.cloud.password}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        cloud: { ...settings.cloud, password: e.target.value }
                      })
                    }
                  />
                </div>
              </div>

              <div className="row">
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={settings.cloud.autoUpload}
                    onChange={(e) =>
                      onChange({
                        ...settings,
                        cloud: { ...settings.cloud, autoUpload: e.target.checked }
                      })
                    }
                  />
                  <span>Автоматическая загрузка видео на сервер</span>
                </label>
                <div className="note">
                  Возможности:
                  <ul className="ul">
                    <li>Просмотр записей из любой точки мира</li>
                    <li>Распознавание на сервере (снижает нагрузку на локальный ПК)</li>
                    <li>Долговременное хранение в облаке</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="modal-foot">
          <button className="btn btn-ghost" onClick={onCancel}>
            Отмена
          </button>
          <button className="btn btn-primary" onClick={onSave}>
            Сохранить настройки
          </button>
        </div>
      </div>
    </div>
  );
};

