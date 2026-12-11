import { test } from 'node:test';
import assert from 'node:assert/strict';
import { microphoneError } from '../src/microphone.js';

const error = name => ({ name });
test('Android permission denial explains where to grant access', () => {
  assert.match(microphoneError(error('NotAllowedError'), { mediaAvailable: true, isAndroidApp: true }), /Android.*Разрешения/);
});
test('browser permission denial gives browser-specific advice', () => {
  assert.match(microphoneError(error('NotAllowedError'), { mediaAvailable: true, isAndroidApp: false }), /браузера/);
});
test('missing media API is reported distinctly', () => {
  assert.match(microphoneError(null, { mediaAvailable: false, isAndroidApp: true }), /защищённое соединение/);
});
test('busy microphone and model failure have distinct advice', () => {
  assert.match(microphoneError(error('NotReadableError'), { mediaAvailable: true, isAndroidApp: true }), /другие приложения/);
  assert.match(microphoneError(error('ModelError'), { mediaAvailable: true, isAndroidApp: true }), /модель/);
});
