import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint } from './pushEndpoint.js';

describe('isAllowedPushEndpoint', () => {
    it('aceita os endpoints que os navegadores emitem', () => {
        expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/abc:123')).toBe(true);
        expect(isAllowedPushEndpoint('https://web.push.apple.com/QGx9abc')).toBe(true);
        expect(isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
        expect(isAllowedPushEndpoint('https://wns2-par02p.notify.windows.com/w/?token=abc')).toBe(true);
    });

    it('recusa qualquer outro host, mesmo parecido', () => {
        expect(isAllowedPushEndpoint('https://push.example.com/sub/abc')).toBe(false);
        expect(isAllowedPushEndpoint('https://fcm.googleapis.com.evil.com/x')).toBe(false);
        expect(isAllowedPushEndpoint('https://evilpush.apple.com/x')).toBe(false);
        expect(isAllowedPushEndpoint('https://169.254.169.254/latest/meta-data')).toBe(false);
    });

    it('recusa http, porta explícita, credenciais e lixo', () => {
        expect(isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
        expect(isAllowedPushEndpoint('https://fcm.googleapis.com:8443/fcm/send/abc')).toBe(false);
        expect(isAllowedPushEndpoint('https://user:pw@fcm.googleapis.com/fcm/send/abc')).toBe(false);
        expect(isAllowedPushEndpoint('não é url')).toBe(false);
        expect(isAllowedPushEndpoint(undefined)).toBe(false);
    });
});
