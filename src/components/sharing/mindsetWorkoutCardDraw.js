/**
 * mindsetWorkoutCardDraw.js
 *
 * Desenho do card "pensamento + treino feito" (proposta 6, escolhida pelo
 * Tiago em 07/12/2026): a frase do dia em cima e a prova do treino embaixo.
 * Fica fora do componente para ser testável sem React e para o componente
 * exportar só o componente (regra react-refresh).
 *
 * Tudo é vetor desenhado aqui, sem imagem para carregar: fundo marinho com
 * relevo, o monograma da marca, o cartão da frase, o botão ciano de "feito" e
 * os três números em poços. As medidas são as do mockup (360×640) vezes 3.
 */

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1920;

const COR = {
    fundoTopo: '#0d1d3a',
    fundoMeio: '#081428',
    fundoBase: '#050d1c',
    brilho: 'rgba(26, 52, 102, 1)',
    texto: '#f5f8fd',
    texto2: '#adbad0',
    texto3: '#7383a0',
    ciano: '#22c9e8',
    azul: '#3b6cf6',
    marinho: '#071226',
    halter: '#e6edf7',
    poco: '#08122a',
    tracejado: '#2a3f66',
};

const MARGEM = 72;
const FONTE_TITULO = '"Outfit", "Inter", sans-serif';
const FONTE_TEXTO = '"Inter", sans-serif';

/** Separa "texto — autor" (formato de `motivationalQuotes.js`). */
export function splitQuote(quote) {
    const [texto = '', ...resto] = (quote || '').split(' — ');
    return { text: texto.trim(), author: resto.join(' — ').trim() };
}

/** "850 kg" abaixo de uma tonelada; "12,5 t" acima, para caber no poço. */
export function formatVolume(kg) {
    const valor = Number(kg) || 0;
    if (valor < 1000) return `${Math.round(valor)} kg`;
    const toneladas = valor / 1000;
    const casas = toneladas >= 100 ? 0 : 1;
    return `${toneladas.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })} t`;
}

/** "SEG · 7 DEZ" */
function formatShortDate(data) {
    const dia = data.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '').slice(0, 3);
    const mes = data.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '').slice(0, 3);
    return `${dia} · ${data.getDate()} ${mes}`.toUpperCase();
}

/** Quebra o texto em linhas que caibam em `largura`, com a fonte já definida no ctx. */
function wrapLines(ctx, texto, largura) {
    const palavras = texto.split(/\s+/).filter(Boolean);
    const linhas = [];
    let linha = '';
    palavras.forEach((palavra) => {
        const teste = linha ? `${linha} ${palavra}` : palavra;
        if (linha && ctx.measureText(teste).width > largura) {
            linhas.push(linha);
            linha = palavra;
        } else {
            linha = teste;
        }
    });
    if (linha) linhas.push(linha);
    return linhas;
}

function comEspacamento(ctx, px, desenhar) {
    if (ctx.letterSpacing !== undefined) ctx.letterSpacing = `${px}px`;
    desenhar();
    if (ctx.letterSpacing !== undefined) ctx.letterSpacing = '0px';
}

function semSombra(ctx) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
}

function desenharFundo(ctx) {
    const base = ctx.createLinearGradient(0, 0, 0, CARD_HEIGHT);
    base.addColorStop(0, COR.fundoTopo);
    base.addColorStop(0.45, COR.fundoMeio);
    base.addColorStop(1, COR.fundoBase);
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

    // Luz vinda do canto superior esquerdo, como no cartão principal da Home.
    const luz = ctx.createRadialGradient(108, 0, 0, 108, 0, 1150);
    luz.addColorStop(0, 'rgba(26, 52, 102, 0.95)');
    luz.addColorStop(1, 'rgba(26, 52, 102, 0)');
    ctx.fillStyle = luz;
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
}

/** Monograma (halter + V) do BrandMark, no viewBox 200×200, sem o anel. */
function desenharMonograma(ctx, x, y, tamanho) {
    const e = tamanho / 112; // o monograma ocupa ~112 unidades do viewBox
    ctx.save();
    ctx.translate(x - 44 * e, y - 44 * e);
    ctx.scale(e, e);
    ctx.fillStyle = COR.halter;
    [[48, 58, 104, 6, 3], [50, 48, 9, 26, 3], [141, 48, 9, 26, 3], [61, 52, 6, 18, 2], [133, 52, 6, 18, 2]]
        .forEach(([rx, ry, rw, rh, r]) => {
            ctx.beginPath();
            ctx.roundRect(rx, ry, rw, rh, r);
            ctx.fill();
        });
    ctx.fillStyle = COR.ciano;
    ctx.beginPath();
    ctx.moveTo(66, 78); ctx.lineTo(88, 78); ctx.lineTo(100, 116); ctx.lineTo(112, 78);
    ctx.lineTo(134, 78); ctx.lineTo(110, 146); ctx.lineTo(90, 146);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function desenharCabecalho(ctx, dataTexto) {
    const y = 128;
    desenharMonograma(ctx, MARGEM, y - 39, 78);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e8eef8';
    ctx.font = `700 45px ${FONTE_TITULO}`;
    ctx.fillText('Vitalità', MARGEM + 102, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = COR.texto3;
    ctx.font = `700 32px ${FONTE_TEXTO}`;
    comEspacamento(ctx, 4, () => ctx.fillText(dataTexto, CARD_WIDTH - MARGEM, y));
}

function cartaoEmRelevo(ctx, x, y, w, h, raio) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
    ctx.shadowBlur = 90;
    ctx.shadowOffsetY = 40;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#13264a');
    g.addColorStop(1, '#0f1f3d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, raio);
    ctx.fill();
    semSombra(ctx);
    ctx.strokeStyle = 'rgba(130, 165, 230, 0.14)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // fio de luz na borda de cima
    ctx.beginPath();
    ctx.roundRect(x + 3, y + 3, w - 6, h - 6, raio - 3);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
}

function poco(ctx, x, y, w, h, raio) {
    ctx.save();
    ctx.fillStyle = COR.poco;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, raio);
    ctx.fill();
    // sombra interna: borda escura em cima, fio claro embaixo
    ctx.clip();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.roundRect(x - 3, y + 3, w + 6, h + 6, raio);
    ctx.stroke();
    ctx.restore();
}

function botaoFeito(ctx, cx, cy, r) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 60;
    ctx.shadowOffsetY = 30;
    const g = ctx.createLinearGradient(0, cy - r, 0, cy + r);
    g.addColorStop(0, '#4adaf3');
    g.addColorStop(0.55, '#1fbcd9');
    g.addColorStop(1, '#16a9c6');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    semSombra(ctx);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    const s = r / 12 * 0.47; // ícone de 24 unidades ocupando ~47% do diâmetro
    ctx.strokeStyle = COR.marinho;
    ctx.lineWidth = 3.2 * s;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + (5 - 12) * s, cy + (12.5 - 12) * s);
    ctx.lineTo(cx + (9.5 - 12) * s, cy + (17 - 12) * s);
    ctx.lineTo(cx + (19 - 12) * s, cy + (7.5 - 12) * s);
    ctx.stroke();
    ctx.restore();
}

/**
 * Mede o bloco da frase, reduzindo a fonte até caber em `alturaMax`.
 * Devolve as linhas, o tamanho da fonte e a altura total do cartão.
 */
function layoutQuote(ctx, texto, temAutor, alturaMax) {
    const larguraTexto = CARD_WIDTH - MARGEM * 2 - 120;
    for (let fonte = 66; fonte >= 40; fonte -= 2) {
        ctx.font = `600 ${fonte}px ${FONTE_TITULO}`;
        const linhas = wrapLines(ctx, texto, larguraTexto);
        const entrelinha = Math.round(fonte * 1.25);
        const altura = 72 + linhas.length * entrelinha + (temAutor ? 36 + 40 : 0) + 60;
        if (altura <= alturaMax || fonte === 40) {
            return { linhas, fonte, entrelinha, altura };
        }
    }
    return null; // inalcançável: o laço sempre retorna em fonte === 40
}

/**
 * Desenha o card inteiro.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {{quote: string, session: {templateName?: string, duration?: string, exercisesCount?: number, volumeLoad?: number}, userName: string, date?: Date}} dados
 */
export function drawMindsetWorkoutCard(ctx, { quote, session, userName, date = new Date() }) {
    ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    desenharFundo(ctx);
    desenharCabecalho(ctx, formatShortDate(date));

    const { text, author } = splitQuote(quote);
    const minutos = String(session.duration || '0').replace(/\D+/g, '') || '0';
    const titulo = (session.templateName || 'Treino Personalizado').toString().replace(/\s[-–—]\s/, ' · ');

    // Alturas fixas da metade de baixo: conector, botão, título, subtítulo, números.
    const ALTURA_ROTULO = 126; // "O PENSAMENTO DE HOJE" + respiro até o cartão
    const ALTURA_BAIXO = 138 + 192 + 48 + 70 + 56 + 72 + 216;
    const TOPO = 250;
    const BASE = CARD_HEIGHT - 170;
    const disponivel = BASE - TOPO - ALTURA_ROTULO - ALTURA_BAIXO;

    const bloco = layoutQuote(ctx, `“${text}”`, Boolean(author), disponivel);
    const alturaTotal = ALTURA_ROTULO + bloco.altura + ALTURA_BAIXO;
    let y = TOPO + Math.max(0, (BASE - TOPO - alturaTotal) / 2);

    // Rótulo
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COR.texto3;
    ctx.font = `700 32px ${FONTE_TEXTO}`;
    comEspacamento(ctx, 4.5, () => ctx.fillText('O PENSAMENTO DE HOJE', MARGEM, y + 16));
    y += ALTURA_ROTULO;

    // Cartão da frase
    const larguraCartao = CARD_WIDTH - MARGEM * 2;
    cartaoEmRelevo(ctx, MARGEM, y, larguraCartao, bloco.altura, 54);

    // Selo de aspas no azul da marca, montado na borda do cartão
    const seloX = MARGEM + 54 + 51;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = COR.azul;
    ctx.beginPath();
    ctx.arc(seloX, y, 51, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = `700 78px ${FONTE_TITULO}`;
    ctx.fillText('“', seloX, y + 22);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COR.texto;
    ctx.font = `600 ${bloco.fonte}px ${FONTE_TITULO}`;
    let linhaY = y + 72 + bloco.fonte;
    bloco.linhas.forEach((linha) => {
        ctx.fillText(linha, MARGEM + 60, linhaY);
        linhaY += bloco.entrelinha;
    });
    if (author) {
        ctx.fillStyle = COR.texto2;
        ctx.font = `500 38px ${FONTE_TEXTO}`;
        const ultimaBase = linhaY - bloco.entrelinha;
        ctx.fillText(`— ${author}`, MARGEM + 60, ultimaBase + bloco.entrelinha - bloco.fonte + 66);
    }
    y += bloco.altura;

    // Conector tracejado
    ctx.strokeStyle = COR.tracejado;
    ctx.lineWidth = 6;
    ctx.setLineDash([12, 15]);
    ctx.beginPath();
    ctx.moveTo(CARD_WIDTH / 2, y + 6);
    ctx.lineTo(CARD_WIDTH / 2, y + 132);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 138;

    // Botão de feito
    botaoFeito(ctx, CARD_WIDTH / 2, y + 96, 96);
    y += 192 + 48;

    // Título e treino
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COR.texto;
    ctx.font = `700 69px ${FONTE_TITULO}`;
    ctx.fillText('E eu fiz a minha parte', CARD_WIDTH / 2, y + 35);
    y += 70;
    ctx.fillStyle = COR.texto2;
    ctx.font = `500 39px ${FONTE_TEXTO}`;
    ctx.fillText(titulo, CARD_WIDTH / 2, y + 28);
    y += 56 + 72;

    // Números em poços
    const numeros = [
        [minutos, 'minutos'],
        [formatVolume(session.volumeLoad), 'volume'],
        [String(session.exercisesCount ?? 0), 'exercícios'],
    ];
    const vao = 24;
    const larguraPoco = (larguraCartao - vao * 2) / 3;
    numeros.forEach(([valor, rotulo], i) => {
        const x = MARGEM + i * (larguraPoco + vao);
        poco(ctx, x, y, larguraPoco, 216, 42);
        ctx.fillStyle = COR.texto;
        ctx.font = `700 60px ${FONTE_TITULO}`;
        ctx.fillText(valor, x + larguraPoco / 2, y + 88);
        ctx.fillStyle = COR.texto3;
        ctx.font = `500 32px ${FONTE_TEXTO}`;
        ctx.fillText(rotulo, x + larguraPoco / 2, y + 150);
    });

    // Rodapé
    ctx.textBaseline = 'middle';
    ctx.font = `500 36px ${FONTE_TEXTO}`;
    ctx.fillStyle = COR.texto3;
    ctx.textAlign = 'left';
    ctx.fillText(userName, MARGEM, CARD_HEIGHT - 96);
    ctx.textAlign = 'right';
    ctx.fillText('Feito com Vitalità', CARD_WIDTH - MARGEM, CARD_HEIGHT - 96);
}
