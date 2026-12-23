/**
 * motivationalQuotes.js
 * Falas do "pensamento do dia" (home e card de compartilhar). Uma por dia, pelo
 * dia do ano. Só personagens de jogos, animes, desenhos e universo geek, no
 * formato "fala — Personagem, Obra".
 * São falas da obra, em tradução livre quando o original não é em português:
 * não complete com texto próprio e confira a fonte antes de incluir outra.
 */
export const MOTIVATIONAL_QUOTES = [
    "Faça ou não faça. Tentativa não há. — Yoda, Star Wars",
    "Ser ruim em alguma coisa é o primeiro passo para ser mais ou menos bom nela. — Jake, Hora de Aventura",
    "Trabalhe duro, estude bem, coma e durma bastante. Esse é o jeito Tartaruga de aprender! — Mestre Kame, Dragon Ball",
    "O que é melhor: nascer bom ou superar a sua natureza má com grande esforço? — Paarthurnax, Skyrim",
    "Tudo o que temos de decidir é o que fazer com o tempo que nos é dado. — Gandalf, O Senhor dos Anéis",
    "Levante-se e ande. Continue em frente. — Edward Elric, Fullmetal Alchemist",
    "Não lamente. Seja melhor. — Kratos, God of War",
    "Pelos poderes de Grayskull! Eu tenho a força! — He-Man, Mestres do Universo",
    "Eu posso fazer isso o dia todo. — Steve Rogers, Capitão América",
    "Resista e sobreviva. — Ellie, The Last of Us",
    "Você resolve um problema, depois resolve o seguinte, e depois o próximo. — Mark Watney, Perdido em Marte",
    "E isto é para ir ainda mais além! — Goku, Dragon Ball Z",
    "O ser humano é forte porque é capaz de mudar a si mesmo. — Saitama, One Punch Man",
    "Se você só fizer o que já sabe fazer, nunca será mais do que é agora. — Shifu, Kung Fu Panda 3",
    "Por que nós caímos? Para aprendermos a nos levantar. — Alfred, Batman Begins",
    "É perigoso ir sozinho! Leve isto. — Velho, The Legend of Zelda",
    "O extraordinário está no que fazemos, não em quem somos. — Lara Croft, Tomb Raider",
    "Enquanto eu viver, as chances são infinitas! — Luffy, One Piece",
    "Continue a nadar, continue a nadar. — Dory, Procurando Nemo",
    "Estou pronto! Estou pronto! Estou pronto! — Bob Esponja, Bob Esponja Calça Quadrada",
    "Existe uma diferença entre conhecer o caminho e percorrer o caminho. — Morpheus, Matrix",
    "A vida é questão de determinação. O resultado é secundário. — Waka, Okami",
    "Seu foco determina a sua realidade. — Qui-Gon Jinn, Star Wars",
    "Se você sentir que não é bom o bastante, incendeie o seu coração. — Rengoku, Demon Slayer",
    "A flor que desabrocha na adversidade é a mais rara e a mais bela de todas. — Imperador, Mulan",
    "Quando a vida lhe der limões, não faça limonada. — Cave Johnson, Portal 2",
    "O que dizemos ao deus da morte? Hoje não. — Syrio Forel, Game of Thrones",
    "É o que você faz com o dom da vida que determina quem você é. — Mewtwo, Pokémon: O Filme",
    "Todo esforço é inútil se você não acredita em si mesmo. — Might Guy, Naruto",
    "Eu não sei a hora de desistir. — Judy Hopps, Zootopia",
    "Eu nunca olho para trás, querido. Me distrai do agora! — Edna Moda, Os Incríveis",
    "Uma espada não tem força se a mão que a segura não tiver coragem. — Espírito do Herói, Twilight Princess",
    "Eu não posso carregar isso por você, mas posso carregar você! — Sam, O Senhor dos Anéis",
    "Vencendo ou perdendo, olhar para trás e aprender com a experiência faz parte da vida. — All Might, My Hero Academia",
    "Você não tem a menor chance de vencer se não lutar. — Mikasa, Attack on Titan",
    "Você precisa continuar determinado! — Asgore, Undertale",
    "Não são nossas habilidades que mostram quem realmente somos. São nossas escolhas. — Dumbledore, Harry Potter",
    "Procure um novo ângulo. — Tadashi, Operação Big Hero",
    "Não existe ingrediente secreto. — Sr. Ping, Kung Fu Panda",
    "Por mais escura que seja a noite, a manhã sempre chega, e nossa jornada recomeça. — Lulu, Final Fantasy X",
    "Você é mais corajoso do que acredita, mais forte do que parece e mais esperto do que pensa. — Christopher Robin, Ursinho Pooh",
    "Todo mundo pega o caminho errado de vez em quando. — Ash, Pokémon",
    "Na minha experiência, não existe isso de sorte. — Obi-Wan Kenobi, Star Wars",
    "Louvado seja o sol! — Solaire, Dark Souls",
    "Não importa quantas vezes te acertem: você consegue se levantar? — Gwen, Homem-Aranha no Aranhaverso",
    "Mais vale dominar as cartas que você tem do que reclamar das que os oponentes receberam. — Grimsley, Pokémon Black e White",
    "Isso não é voar. Isso é cair com estilo! — Buzz Lightyear, Toy Story",
    "Não há nada de errado em deixar que quem te ama te ajude. — Tio Iroh, Avatar",
    "A sorte favorece quem se prepara. — Edna Moda, Os Incríveis",
    "O passado pode doer. Mas você pode fugir dele ou aprender com ele. — Rafiki, O Rei Leão",
    "Nunca me diga as probabilidades. — Han Solo, Star Wars",
    "Nosso destino vive dentro de nós. Só é preciso ter coragem para enxergá-lo. — Merida, Valente",
    "Eu não quero sobreviver. Eu quero viver! — Capitão, WALL-E",
    "Lembre-se de quem você é. — Mufasa, O Rei Leão",
    "Velocidade. Eu sou a velocidade. — Relâmpago McQueen, Carros",
    "Ontem é história, amanhã é mistério, mas hoje é uma dádiva. É por isso que se chama presente. — Oogway, Kung Fu Panda",
    "Não é quem eu sou por dentro, e sim o que eu faço, que me define. — Batman, Batman Begins",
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
