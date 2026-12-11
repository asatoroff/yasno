/** A persistent, actionable explanation instead of a silent microphone failure. */
export function microphoneError(error, { mediaAvailable, isAndroidApp }) {
  if (!mediaAvailable) return 'Микрофон недоступен: требуется защищённое соединение и актуальный WebView.';
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return isAndroidApp
        ? 'Нет доступа к микрофону. Разрешите его в настройках Android: Приложения → Ясно → Разрешения.'
        : 'Нет доступа к микрофону. Разрешите его в настройках браузера.';
    case 'NotFoundError': return 'Микрофон не найден. Проверьте подключение устройства.';
    case 'NotReadableError':
    case 'TrackStartError': return 'Не удалось открыть микрофон. Закройте другие приложения, использующие его.';
    case 'AudioContextError': return 'Не удалось запустить обработку звука. Обновите Android System WebView и попробуйте снова.';
    case 'ModelError': return 'Не удалось загрузить модель. Проверьте свободное место и попробуйте снова.';
    default: return 'Не удалось запустить микрофон или распознавание. Проверьте разрешения и модель.';
  }
}
