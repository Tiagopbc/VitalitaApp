/**
 * motivationalQuotes.js
 * Falas do "pensamento do dia" (home e card de compartilhar). Uma por dia, pelo
 * dia do ano. Só personagens de ficção, no formato "fala — Personagem, Obra".
 * São falas da obra, em tradução livre quando o original não é em português:
 * não complete com texto próprio e confira a fonte antes de incluir outra.
 */
export const MOTIVATIONAL_QUOTES = [
    "Faça ou não faça. Tentativa não há. — Yoda, Star Wars",
    "Um homem pode ser destruído, mas não derrotado. — Santiago, O Velho e o Mar",
    "Era para ser difícil. Se não fosse, todo mundo faria. É o difícil que torna grandioso. — Jimmy Dugan, Uma Equipe Muito Especial",
    "Trabalhe duro, estude bem, coma e durma bastante. Esse é o jeito Tartaruga de aprender! — Mestre Kame, Dragon Ball",
    "Não importa o quanto você bate, e sim o quanto aguenta apanhar e continuar em frente. — Rocky, Rocky Balboa",
    "A vida é assim: esquenta e esfria, aperta e daí afrouxa, sossega e depois desinquieta. O que ela quer da gente é coragem. — Riobaldo, Grande Sertão: Veredas",
    "Tudo o que temos de decidir é o que fazer com o tempo que nos é dado. — Gandalf, O Senhor dos Anéis",
    "Não lamente. Seja melhor. — Kratos, God of War",
    "Vá de dez em dez segundos. Vai ficar tudo bem. — Kimmy, Unbreakable Kimmy Schmidt",
    "Eu posso fazer isso o dia todo. — Steve Rogers, Capitão América",
    "Você resolve um problema, depois resolve o seguinte, e depois o próximo. — Mark Watney, Perdido em Marte",
    "Primeiro aprenda a ficar de pé, depois aprenda a voar. — Sr. Miyagi, Karatê Kid",
    "Missão dada é missão cumprida. — Capitão Nascimento, Tropa de Elite",
    "O ser humano é forte porque é capaz de mudar a si mesmo. — Saitama, One Punch Man",
    "Por que nós caímos? Para aprendermos a nos levantar. — Alfred, Batman Begins",
    "O extraordinário está no que fazemos, não em quem somos. — Lara Croft, Tomb Raider",
    "Continue a nadar, continue a nadar. — Dory, Procurando Nemo",
    "Existe uma diferença entre conhecer o caminho e percorrer o caminho. — Morpheus, Matrix",
    "Seu foco determina a sua realidade. — Qui-Gon Jinn, Star Wars",
    "A flor que desabrocha na adversidade é a mais rara e a mais bela de todas. — Imperador, Mulan",
    "O que dizemos ao deus da morte? Hoje não. — Syrio Forel, Game of Thrones",
    "Todo esforço é inútil se você não acredita em si mesmo. — Might Guy, Naruto",
    "Eu nunca olho para trás, querido. Me distrai do agora! — Edna Moda, Os Incríveis",
    "Eu não posso carregar isso por você, mas posso carregar você! — Sam, O Senhor dos Anéis",
    "Um passo de cada vez. Um soco de cada vez. Um round de cada vez. — Rocky, Creed",
    "Às vezes acreditei em até seis coisas impossíveis antes do café da manhã. — Rainha Branca, Alice Através do Espelho",
    "Você não tem a menor chance de vencer se não lutar. — Mikasa, Attack on Titan",
    "O que fazemos em vida ecoa na eternidade. — Maximus, Gladiador",
    "Se eu ia a algum lugar, eu ia correndo! — Forrest, Forrest Gump",
    "Não são nossas habilidades que mostram quem realmente somos. São nossas escolhas. — Dumbledore, Harry Potter",
    "Não existe ingrediente secreto. — Sr. Ping, Kung Fu Panda",
    "Você é mais corajoso do que acredita, mais forte do que parece e mais esperto do que pensa. — Christopher Robin, Ursinho Pooh",
    "Na minha experiência, não existe isso de sorte. — Obi-Wan Kenobi, Star Wars",
    "Não importa quantas vezes te acertem: você consegue se levantar? — Gwen, Homem-Aranha no Aranhaverso",
    "Só se vê bem com o coração. O essencial é invisível aos olhos. — Raposa, O Pequeno Príncipe",
    "Isso não é voar. Isso é cair com estilo! — Buzz Lightyear, Toy Story",
    "Não há nada de errado em deixar que quem te ama te ajude. — Tio Iroh, Avatar",
    "A sorte favorece quem se prepara. — Edna Moda, Os Incríveis",
    "O passado pode doer. Mas você pode fugir dele ou aprender com ele. — Rafiki, O Rei Leão",
    "Ocupe-se de viver ou ocupe-se de morrer. — Andy, Um Sonho de Liberdade",
    "Nunca me diga as probabilidades. — Han Solo, Star Wars",
    "Nosso destino vive dentro de nós. Só é preciso ter coragem para enxergá-lo. — Merida, Valente",
    "Eu não quero sobreviver. Eu quero viver! — Capitão, WALL-E",
    "Lembre-se de quem você é. — Mufasa, O Rei Leão",
    "Velocidade. Eu sou a velocidade. — Relâmpago McQueen, Carros",
    "Ontem é história, amanhã é mistério, mas hoje é uma dádiva. É por isso que se chama presente. — Oogway, Kung Fu Panda",
    "Não é quem eu sou por dentro, e sim o que eu faço, que me define. — Batman, Batman Begins",
    "Equilíbrio bom, karatê bom, tudo bom. — Sr. Miyagi, Karatê Kid",
    "Existe algo de bom neste mundo, e vale a pena lutar por isso. — Sam, O Senhor dos Anéis",
    "Siga sempre em frente. — Wilbur, A Família do Futuro"
];

/** Frase do dia: índice pelo dia do ano, dando a volta na lista. */
export function getDailyQuote(today = new Date()) {
    const startOfYear = new Date(today.getFullYear(), 0, 0);
    const diff = today - startOfYear;
    const oneDay = 1000 * 60 * 60 * 24;
    const dayOfYear = Math.floor(diff / oneDay);
    return MOTIVATIONAL_QUOTES[dayOfYear % MOTIVATIONAL_QUOTES.length];
}
