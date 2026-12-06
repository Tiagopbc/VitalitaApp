import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCanvasShare } from './useCanvasShare';

const opts = { fileName: 'treino.jpg', title: 'Título', text: 'Texto', downloadPrefix: 'treino' };

function setup() {
    const onError = vi.fn();
    const hook = renderHook(() => useCanvasShare({ onError }));
    hook.result.current.canvasRef.current = {
        toBlob: (cb) => cb(new Blob(['x'], { type: 'image/jpeg' }))
    };
    return { hook, onError };
}

describe('useCanvasShare', () => {
    beforeEach(() => {
        vi.stubGlobal('isSecureContext', true);
        vi.stubGlobal('requestAnimationFrame', (cb) => cb());
        URL.createObjectURL = vi.fn(() => 'blob:x');
        URL.revokeObjectURL = vi.fn();
    });
    afterEach(() => {
        vi.unstubAllGlobals();
        delete navigator.canShare;
        delete navigator.share;
    });

    it('usa a Web Share API com o arquivo quando ela aceita', async () => {
        navigator.canShare = vi.fn(() => true);
        navigator.share = vi.fn(() => Promise.resolve());
        const { hook, onError } = setup();

        await act(() => hook.result.current.share(opts));

        expect(navigator.share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Título', text: 'Texto' }));
        expect(navigator.share.mock.calls[0][0].files[0].name).toBe('treino.jpg');
        expect(URL.createObjectURL).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it('cancelar a folha de compartilhamento não baixa nem dá erro', async () => {
        navigator.canShare = vi.fn(() => true);
        navigator.share = vi.fn(() => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })));
        const { hook, onError } = setup();

        await act(() => hook.result.current.share(opts));

        expect(URL.createObjectURL).not.toHaveBeenCalled();
        expect(onError).not.toHaveBeenCalled();
    });

    it('baixa a imagem quando não há Web Share', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
        const { hook } = setup();

        await act(() => hook.result.current.share(opts));

        expect(click).toHaveBeenCalled();
        expect(URL.createObjectURL).toHaveBeenCalled();
        click.mockRestore();
    });

    it('avisa e não compartilha fora de contexto seguro', async () => {
        vi.stubGlobal('isSecureContext', false);
        const { hook, onError } = setup();

        await act(() => hook.result.current.share(opts));

        expect(onError).toHaveBeenCalledWith('O compartilhamento requer conexão segura. Use HTTPS ou localhost.');
        expect(hook.result.current.sharing).toBe(false);
    });
});
