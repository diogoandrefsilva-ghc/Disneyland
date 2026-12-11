/* Disneyland — a descrição de cada atração e espetáculo (para a folha da
   atração e as miniaturas da lista). A api.themeparks.wiki só dá o nome e o
   sítio: o texto é nosso, escrito à maneira da Disney (de memória, por isso
   os pormenores confirmam-se lá). Chave: o id da api.themeparks.wiki.
     t  a terra (TERRAS) · e  o emoji do desenho (quando não há foto)
     g  as etiquetas (GENEROS, separadas por espaço) · m  quanto dura (min, aprox.)
     d  a descrição · b  "bom saber" (o que interessa a quem vai com uma de 3 anos)
     f  as fotos, escolhidas à mão na Wikimedia Commons (vistas uma a uma):
        [caminho em upload.wikimedia.org/wikipedia/commons/, largura, autor,
        licença, onde (só se não é a de Paris)]. Sem `f`, fica o desenho.
   As "Reserved viewing area: …" usam a do espetáculo (infoDe, em app.js). */

// [nome, cor de cima, cor de baixo] — o fundo do desenho quando não há foto.
const TERRAS = {
  main: ['Main Street, U.S.A.', '#a8323f', '#e3a84a'],
  front: ['Frontierland', '#9c4a1f', '#dd9a48'],
  adv: ['Adventureland', '#17573d', '#58a865'],
  fant: ['Fantasyland', '#7a4fc0', '#e88ab8'],
  disc: ['Discoveryland', '#16485e', '#c08a3e'],
  frozen: ['World of Frozen', '#2d6cc4', '#9fd8ff'],
  avengers: ['Avengers Campus', '#7d1a26', '#3f4a63'],
  pixar: ['Worlds of Pixar', '#e0891a', '#3a9ad6'],
  prod: ['Production Courtyard', '#2b2350', '#a77b3a'],
  premiere: ['World Premiere', '#3b2d6e', '#d9b45a'],
  way: ['Adventure Way', '#1f5f6b', '#e0b25a'],
};

const GENEROS = {
  top: '❤️ Imperdível', fam: '👨‍👩‍👧 Aventura em família', peq: '🧸 Para os mais pequenos',
  forte: '⚡ Emoções fortes', classico: '✨ Um clássico', expl: '🧭 Para explorar', musical: '🎵 Musical',
  enc: '🤝 Encontro com personagens', desfile: '🎉 Desfile', noite: '🌙 À noite', natal: '🎄 Natal',
};

const COMBOIO = 'Ouve o apito! Um comboio a vapor, como os do século XIX, dá a volta a todo o parque com paragem em Main Street, '
  + 'Frontierland, Fantasyland e Discoveryland — e passa pelo Grand Canyon pelo caminho. Senta-te e vê o parque passar.';

const DESC = {
  /* ── Disneyland Park: atrações ── */
  'ce87a0fe-c644-475e-abb6-9727e05cebff': { t: 'fant', e: '🌍', g: 'peq classico', m: 10,   // "it's a small world"
    d: 'Sobe para um barquinho e dá a volta ao mundo numa só canção. Centenas de bonecos de todos os países — da Europa à Ásia, de África às Américas — cantam juntos que, afinal, o mundo é pequeno. Um clássico cheio de cor e de alegria.',
    b: 'Calmo, sem sustos e com pouca fila: perfeito para ela.',
    q: ['small world Disneyland Paris'] },
  '63dfcdab-86c2-4185-99b1-5a353d81bb52': { t: 'adv', e: '🏝️', g: 'expl fam',   // Adventure Isle
    d: 'Duas ilhas misteriosas no meio da lagoa dos piratas, à espera de quem as queira explorar: pontes suspensas que abanam, grutas escondidas, a Caveira de pedra e tesouros perdidos. Aqui, o caminho escolhes tu.',
    b: 'Muitas escadas e algumas grutas escuras: bom para esticar as pernas.',
    q: ['Adventure Isle Disneyland Paris', 'Skull Rock Disneyland Paris'] },
  '252b9b03-f770-4979-b3b2-f4ffecc3894d': { t: 'fant', e: '🐇', g: 'expl peq',   // Alice's Curious Labyrinth
    d: 'Segue o Coelho Branco para dentro do labirinto do País das Maravilhas! Entre sebes curiosas, a Lagarta e o sorriso do Gato de Cheshire, chega ao castelo da Rainha de Copas… e vê a Fantasyland lá do alto. Cortem-lhe a cabeça!',
    b: 'Faz-se a pé, ao ritmo dela; há atalhos para os pés cansados.',
    q: ['Alice\'s Curious Labyrinth'] },
  '3a1cd3f7-9c42-4f9b-90fa-dab7ba113862': { t: 'disc', e: '🏎️', g: 'fam', m: 5,   // Autopia
    d: 'Senta-te ao volante de um carro do futuro — tal como o imaginavam nos anos 50 — e acelera pelas estradas às curvas da Discoveryland. O carro segue o seu trilho, mas quem conduz és tu.',
    b: 'Ela pode ir ao volante contigo; sozinho, só a partir de 1,32 m.',
    q: ['Autopia Disneyland Paris'] },
  '852d957c-382e-4afb-bb74-70c9a79055df': { t: 'front', e: '⛰️', g: 'forte top', m: 4,   // Big Thunder Mountain
    d: 'Segura bem o chapéu! O comboio mineiro mais selvagem do Oeste corre desgovernado pela montanha de Big Thunder, numa ilha no meio do rio, entre explosões, rochas vermelhas e um túnel por baixo de água. Uma lenda do Far West.',
    b: 'Para trocarem de vez sem voltar à fila (um fica com ela), peçam o Baby Switch à entrada.',
    q: ['Big Thunder Mountain Disneyland Paris'] },
  '8ed1472a-4d2e-47f1-b848-353de0bc3670': { t: 'fant', e: '🍎', g: 'fam classico', m: 3,   // Blanche-Neige et les Sept Nains
    d: 'Entra num vagão de mina dos Sete Anões e revive a história da Branca de Neve: a casinha na floresta, a canção dos anões a caminho do trabalho… e a Rainha Má, que não desiste de lhe oferecer uma maçã envenenada.',
    b: 'A bruxa aparece várias vezes, às escuras: pode assustar.',
    q: ['Blanche-Neige et les Sept Nains Disneyland Paris', 'Snow White Disneyland Paris'] },
  '03992704-698d-474b-a721-a5ac3498edb9': { t: 'disc', e: '🚀', g: 'fam', m: 5,   // Buzz Lightyear Laser Blast
    d: 'Até ao infinito… e mais além! O Buzz Lightyear precisa de reforços: pega na pistola laser, acerta nos alvos com o Z e ajuda o Comando Estelar a travar o malvado Imperador Zurg. No fim, vê quem fez mais pontos.',
    b: 'Às escuras mas sem sustos; ela pode disparar sozinha.',
    q: ['Buzz Lightyear Laser Blast'] },
  '7ff5d512-aed5-479a-8b3d-9bd1efb4177b': { t: 'fant', e: '🚂', g: 'peq', m: 3,   // Casey Jr.
    d: 'Todos a bordo do comboio do circo do Dumbo! O Casey Jr. sobe e desce colinas e dá a volta às casinhas em miniatura dos contos de fadas, com curvas que chegam para pôr toda a gente a rir. A primeira "montanha-russa" dos mais pequenos.',
    b: 'Tem curvas e pequenas descidas.',
    q: ['Casey Jr Petit Train du Cirque', 'Casey Jr Disneyland Paris'] },
  'a5afa85c-ee58-4f47-8626-fa4057e7d266': { t: 'main', e: '🚂', g: 'fam classico', m: 20, d: COMBOIO,   // Railroad Main Street Station
    b: 'A estação principal, à entrada do parque. A volta inteira demora uns 20 minutos.',
    q: ['Main Street Station Disneyland Paris', 'Disneyland Railroad Paris'] },
  '0d9296c0-a76c-4578-b0f9-2ff4b4e385b5': { t: 'main', e: '🚂', g: 'fam classico', m: 20, d: COMBOIO,   // (a mesma, com outro id)
    b: 'A estação principal, à entrada do parque. A volta inteira demora uns 20 minutos.',
    q: ['Main Street Station Disneyland Paris', 'Disneyland Railroad Paris'] },
  '53895b6d-d25d-4e08-a489-0c3d47dd183f': { t: 'front', e: '🚂', g: 'fam classico', d: COMBOIO,   // Frontierland Depot
    q: ['Frontierland Depot Disneyland Paris', 'Disneyland Railroad Paris'] },
  '0216ad22-bada-4303-9635-d7350a942fbc': { t: 'fant', e: '🚂', g: 'fam classico', d: COMBOIO,   // Fantasyland Station
    q: ['Fantasyland Station Disneyland Paris', 'Disneyland Railroad Paris'] },
  '351af0dc-cd77-45f5-b6c2-a59e871b5a43': { t: 'disc', e: '🚂', g: 'fam classico', d: COMBOIO,   // Discoveryland Station
    q: ['Discoveryland Station Disneyland Paris', 'Disneyland Railroad Paris'] },
  '46406e4a-4a02-4d30-89bc-ef1ed63c1ff9': { t: 'fant', e: '🐘', g: 'peq classico', m: 2,   // Dumbo
    d: 'Voa no elefante de orelhas gigantes! O Dumbo dá voltas por cima da Fantasyland e, com a alavanca, decides se sobes até às nuvens ou se voas rasteiro. Um voo mágico, mesmo à medida dela.',
    q: ['Dumbo the Flying Elephant Disneyland Paris', 'Dumbo Disneyland Paris'] },
  '03871aa6-a0b5-41ee-8fd3-b2f4b8dccc79': { t: 'front', e: '🤠', g: 'peq',   // Frontierland Playground
    d: 'Um recreio do Velho Oeste para correr, trepar e escorregar à vontade. Os mais pequenos gastam energia; os crescidos ganham um minuto para respirar.',
    q: ['Frontierland Playground Disneyland Paris', 'Frontierland Disneyland Paris'] },
  '6bb88973-80d0-45cf-bffe-433f1c551362': { t: 'main', e: '🐴', g: 'peq classico', m: 5,   // Horse-Drawn Streetcars
    d: 'Apanha um elétrico puxado a cavalos e percorre a Main Street, U.S.A. ao passo calmo dos cavalos, como numa pequena cidade americana do início do século XX — de Town Square até ao castelo.',
    q: ['Horse-Drawn Streetcars Disneyland Paris', 'Main Street USA Disneyland Paris'] },
  '5d0ce227-7ad0-4402-a95b-6cf56f25a8ec': { t: 'adv', e: '🗿', g: 'forte', m: 2,   // Indiana Jones
    d: 'Põe o chapéu de explorador: um carrinho de mina lança-se pelas ruínas de um templo perdido no meio da selva, com curvas apertadas, descidas a pique e um looping. Só para os mais aventureiros!',
    q: ['Indiana Jones Temple of Peril', 'Indiana Jones et le Temple du Péril'] },
  '7e426533-7727-47e5-8c8e-0dcd46198e57': { t: 'adv', e: '🌳', g: 'expl',   // La Cabane des Robinson
    d: 'Sobe à árvore gigante onde a família Robinson construiu a sua casa depois do naufrágio, com tudo o que salvou do navio. Quarto a quarto, chega lá ao alto e espreita a Adventureland por entre os ramos.',
    b: 'Só escadas, e muitas: melhor com ela pela mão (ou ao colo).',
    q: ['Cabane des Robinson Disneyland Paris', 'Swiss Family Robinson treehouse Disneyland Paris'] },
  '38bafc85-cb48-488e-aa68-3e2d01ae6a10': { t: 'fant', e: '🏰', g: 'expl peq',   // La Galerie de la Belle au Bois Dormant
    d: 'Sobe ao primeiro andar do castelo e descobre a história da princesa Aurora contada em vitrais coloridos, tapeçarias e livros iluminados. Lá fora, da varanda, vê-se a Fantasyland inteira.',
    b: 'Calmo e sem fila: bom para uma pausa a meio do dia.',
    q: ['Galerie de la Belle au Bois Dormant', 'Château de la Belle au Bois Dormant', 'Sleeping Beauty Castle Disneyland Paris'] },
  '83fa9e7f-4a25-4bee-8e61-4fb8c59cd350': { t: 'fant', e: '🐉', g: 'expl',   // La Tanière du Dragon
    d: 'Desce às grutas por baixo do castelo, se te atreves… Lá em baixo dorme um dragão enorme, acorrentado. De vez em quando abre os olhos, ruge e solta fumo pelas narinas!',
    b: 'Escuro, e o dragão ruge alto: pode assustá-la.',
    q: ['Tanière du Dragon', 'dragon Sleeping Beauty Castle Disneyland Paris'] },
  'ced30c44-9b79-45de-a8c9-6347298756c1': { t: 'fant', e: '🎠', g: 'peq classico', m: 2,   // Le Carrousel de Lancelot
    d: 'Monta um cavalo encantado no carrossel do cavaleiro Lancelot, mesmo atrás do castelo. Música de feira, luzes douradas e voltas e mais voltas — um conto de fadas a girar.',
    q: ['Carrousel de Lancelot'] },
  '07782089-5e83-4bee-8a39-735818551844': { t: 'adv', e: '🪔', g: 'expl peq',   // Le Passage Enchanté d'Aladdin
    d: 'Entra num bazar de Agrabah e percorre, cena a cena, a história do Aladdin: o Abu, o tapete mágico, a lâmpada do Génio, o malvado Jafar e a princesa Jasmine.',
    b: 'Faz-se a pé, num instante, e quase nunca tem fila.',
    q: ['Passage Enchanté d\'Aladdin', 'Adventureland bazaar Disneyland Paris'] },
  '9056906c-0030-4951-be5e-44ac1f273491': { t: 'fant', e: '🛶', g: 'peq classico', m: 10,   // Le Pays des Contes de Fées
    d: 'Navega num barquinho pelos contos de fadas em ponto pequeno: entre jardins de miniatura descobres as casinhas, os castelos e as aldeias das histórias Disney, como se fosses um gigante a espreitar.',
    b: 'Calmo, ao ar livre e sem sustos.',
    q: ['Pays des Contes de Fées Disneyland Paris'] },
  'd8d9f62a-9fa3-4aae-a568-4225afc35924': { t: 'disc', e: '🐙', g: 'expl', m: 10,   // Les Mystères du Nautilus
    d: 'Desce ao submarino do Capitão Nemo, ancorado na lagoa da Discoveryland, e percorre os seus corredores: a casa das máquinas, os aposentos do capitão e o grande salão, onde, pela janela panorâmica, uma lula gigante ataca o Nautilus!',
    b: 'Escuro, e um pouco assustador no fim (a lula).',
    q: ['Mystères du Nautilus', 'Nautilus Discoveryland'] },
  '594dabd8-ddc1-4835-aafa-f654e10ed2db': { t: 'fant', e: '🤥', g: 'fam classico', m: 3,   // Les Voyages de Pinocchio
    d: 'Segue o Pinóquio desde a oficina do Gepeto até ao teatro do Stromboli, à Ilha dos Prazeres e à barriga da baleia Monstro, sempre com o Grilo Falante por perto para lhe lembrar o caminho certo.',
    b: 'Algumas cenas escuras e barulhentas.',
    q: ['Voyages de Pinocchio Disneyland Paris'] },
  'bcc5567f-f00b-4a7d-8ee6-526cc8d3d5de': { t: 'fant', e: '🫖', g: 'peq classico', m: 2,   // Mad Hatter's Tea Cups
    d: 'Senta-te numa chávena do Chapeleiro Louco e gira ao ritmo do chá mais doido do País das Maravilhas. Quanto mais rodares o volante do meio, mais a chávena gira!',
    b: 'Quem enjoa, que não rode o volante.',
    q: ['Mad Hatter\'s Tea Cups Disneyland Paris'] },
  'd6c61231-8f9b-40fa-943a-fe1454e185e7': { t: 'main', e: '🚒', g: 'peq',   // Main Street Vehicles
    d: 'Apanha boleia num veículo de época — o carro dos bombeiros, um autocarro de dois andares ou um automóvel antigo — e percorre a Main Street, U.S.A. como no tempo em que os carros eram novidade.',
    q: ['Main Street Vehicles Disneyland Paris', 'Main Street USA Disneyland Paris'] },
  'a970c245-4924-48bd-bced-efc14850b116': { t: 'disc', e: '🎼', g: 'fam musical', m: 12,   // Mickey's PhilharMagic
    d: 'Põe os óculos 3D: o Donald pega às escondidas na batuta do Mickey e é arrastado pelas canções mais famosas da Disney — d\'A Pequena Sereia, d\'O Rei Leão, do Aladdin, d\'A Bela e o Monstro… Música, magia e surpresas que saltam do ecrã.',
    b: 'Sala às escuras, em 3D, sem sustos. Bom para descansar à sombra.',
    q: ['PhilharMagic Disneyland Paris', 'Mickey\'s PhilharMagic'] },
  'f0525c25-4ea2-49b7-aab5-150b27658fb6': { t: 'disc', e: '🪐', g: 'peq', m: 2,   // Orbitron
    d: 'Pilota a tua nave espacial à volta dos planetas de bronze, tal como os imaginava Júlio Verne. Com a alavanca sobes ou desces — e lá de cima vê-se a Discoveryland inteira.',
    q: ['Orbitron Disneyland Paris'] },
  '7c5b2c2d-1082-4e5c-b155-dc492db16e6e': { t: 'fant', e: '🧚', g: 'top peq classico', m: 3,   // Peter Pan's Flight
    d: 'Pensa num pensamento feliz… e voa! Sobe para um barco pirata encantado e segue o Peter Pan e a Wendy por cima de Londres à noite, até à Terra do Nunca, onde o Capitão Gancho e o crocodilo esperam por ti.',
    b: 'Uma das filas mais longas do parque: melhor logo de manhã ou ao fim do dia.',
    q: ['Peter Pan\'s Flight Disneyland Paris'] },
  '14f756d6-d6fa-4200-8b41-db84ba294fa6': { t: 'front', e: '👻', g: 'classico', m: 7,   // Phantom Manor
    d: 'Lá no alto da colina, uma mansão abandonada guarda uma história triste: uma noiva que ainda espera pelo seu noivo, e um fantasma que não gosta de visitas… Entra no Phantom Manor e descobre os segredos da família Ravenswood, se tiveres coragem.',
    b: 'Escuro e com fantasmas: assustador para os mais pequenos.',
    q: ['Phantom Manor'] },
  '76e9e917-fe07-49d5-b604-f65d831210fa': { t: 'adv', e: '🏴‍☠️', g: 'peq expl',   // Pirate Galleon
    d: 'Sobe a bordo do galeão do Capitão Gancho, ancorado na lagoa de Adventureland, e explora o convés de ponta a ponta. À abordagem, marinheiros!',
    q: ['Pirate Galleon Disneyland Paris', 'Captain Hook ship Disneyland Paris'] },
  '0d822af0-bf02-47a7-bc29-672d2fa4f7ab': { t: 'adv', e: '⚓', g: 'top fam classico', m: 10,   // Pirates of the Caribbean
    d: 'Yo-ho, yo-ho! Embarca rumo às Caraíbas: passa por baías ao luar, fortalezas debaixo de fogo de canhão e cidades saqueadas por piratas — com o Capitão Jack Sparrow sempre a fazer das suas. E cuidado com o que dizem os mortos…',
    b: 'Escuro, com duas pequenas descidas na água. O Captain Jack\'s, onde jantam sexta, fica lá dentro, à beira da baía.',
    q: ['Pirates of the Caribbean Disneyland Paris'] },
  '2aa73e46-8dcf-4201-b334-db31e6e6ca06': { t: 'adv', e: '🏖️', g: 'peq',   // Pirates' Beach
    d: 'Uma praia de piratas feita à medida dos mais pequenos: escorregas, redes para trepar, pontes e torres para conquistar. Cada pirata escolhe o seu tesouro.',
    q: ['Pirates Beach Disneyland Paris', 'Adventureland Disneyland Paris'] },
  'bcbd2214-0f75-4cae-8cff-087adf621330': { t: 'front', e: '🎯', g: 'fam',   // Rustler Roundup Shootin' Gallery
    d: 'Mostra a tua pontaria no Velho Oeste: pega na espingarda e acerta nos alvos da galeria de tiro do xerife. Cada alvo atingido ganha vida!',
    b: 'Normalmente paga-se à parte.',
    q: ['Rustler Roundup Shootin Gallery', 'Frontierland Disneyland Paris'] },
  '5d10b8b2-7d34-4794-8857-76688e5864bc': { t: 'disc', e: '🛸', g: 'fam', m: 7,   // Star Tours
    d: 'Aperta o cinto: o C-3PO está aos comandos (o que pode correr mal?) e leva-te numa viagem atribulada pela galáxia de Star Wars. Os destinos mudam de cada vez — nunca se sabe onde vais parar!',
    b: 'Simulador com muitos solavancos.',
    q: ['Star Tours Disneyland Paris'] },
  'ddca340c-7ba1-4f23-89eb-0d3d52c84bda': { t: 'disc', e: '🌌', g: 'forte', m: 3,   // Star Wars Hyperspace Mountain
    d: 'Junta-te à Aliança Rebelde e salta para o hiperespaço! Lançado a toda a velocidade dentro da montanha, às escuras, enfrentas caças TIE e um Destruidor Estelar, entre loopings e reviravoltas. Que a Força esteja contigo.',
    q: ['Hyperspace Mountain', 'Space Mountain Disneyland Paris'] },
  '323bec06-fef7-4a60-989d-e3fcf9d3db7e': { t: 'front', e: '🚢', g: 'peq classico', m: 15,   // Thunder Mesa Riverboat Landing
    d: 'Sobe a bordo de um barco a vapor com roda de pás e navega pelos Rios do Far West, à volta de Big Thunder Mountain, a ver o Oeste passar devagar.',
    b: 'Sai de tempos a tempos; calmo e ao ar livre (agasalhem-se).',
    q: ['Thunder Mesa Riverboat', 'Mark Twain riverboat Disneyland Paris'] },

  /* ── Disneyland Park: espetáculos, desfiles e encontros ── */
  '000d0808-5322-4e37-81b4-1ede6118007e': { t: 'fant', e: '👑', g: 'natal top',   // Disney Princess Holiday Season Celebration
    d: 'As princesas Disney vestem-se de gala para celebrar a quadra mais mágica do ano, aos pés do castelo da Bela Adormecida. Vestidos que brilham, canções de inverno e muitos acenos reais.',
    q: ['Disney princess Disneyland Paris', 'Sleeping Beauty Castle Disneyland Paris Christmas'] },
  '7d0660a9-cc08-45c0-9ab7-2699f5369771': { e: '🎆', g: 'noite top', m: 20,   // Disney Tales of Magic
    d: 'Quando a noite cai, o castelo ganha vida: projeções, luzes, música e fogo de artifício contam as histórias Disney mais queridas. O final perfeito para um dia mágico.',
    b: 'Muita gente: guardem lugar com tempo em frente ao castelo. O fogo de artifício faz barulho.',
    q: ['Disney Tales of Magic', 'Sleeping Beauty Castle night Disneyland Paris', 'Disney Illuminations'] },
  'affd4ad4-d349-4452-a6bc-8140d2a43337': { e: '🎄', g: 'natal enc',   // Holiday Gathering
    d: 'Os amigos Disney juntam-se, vestidos a rigor para o inverno, para celebrar a quadra com quem passa: abraços, fotografias e muito espírito natalício.',
    q: ['Disneyland Paris Christmas characters', 'Disneyland Paris Christmas'] },
  'b2a96c09-dfd1-4f67-a923-f138535e3687': { t: 'fant', e: '🎁', g: 'natal musical peq',   // Let's Save Christmas with Minnie and Mrs. Claus
    d: 'Na Castle Stage, atrás do castelo, a Minnie e a Mãe Natal têm um problema: o Natal está em perigo! Com canções, dança e a ajuda de todos os que estão a ver, ainda vão a tempo de o salvar.',
    q: ['Minnie Mouse Disneyland Paris Christmas', 'Minnie Mouse Disneyland Paris'] },
  '00e5085b-f054-4d69-ade7-b38aa0fd1baa': { t: 'disc', e: '🎤', g: 'natal musical',   // Let's Sing Christmas!
    d: 'No Videopolis, canta a plenos pulmões os grandes clássicos do Natal com as personagens Disney. Aqui ninguém fica calado — e ninguém precisa de saber a letra toda!',
    q: ['Videopolis Disneyland Paris'] },
  'f536a088-893e-46a4-be13-8a7e80fd4c29': { t: 'main', e: '🎄', g: 'natal top', m: 10,   // Magical Christmas Tree Lighting
    d: 'Ao cair da tarde, em Town Square, o Mickey e os amigos juntam-se à volta da enorme árvore de Natal da Main Street… e, com um pouco de magia, acendem-na. Um momento de arrepiar.',
    b: 'Cheguem uns minutos antes para ficarem perto da árvore.',
    q: ['Christmas tree Main Street Disneyland Paris', 'Disneyland Paris Christmas tree'] },
  '71d8eebe-92db-41af-88c9-287709ebb216': { e: '🐻', g: 'enc',   // Meet Baloo
    d: 'O Baloo, o urso mais bem-disposto d\'O Livro da Selva, está à tua espera para um abraço de urso e uma fotografia.',
    q: ['Baloo Disneyland Paris'] },
  '72b05d4f-bf6e-48dd-a170-750685271b31': { e: '🦆', g: 'enc',   // Meet Donald Duck or his friends
    d: 'O Pato Donald (ou um dos amigos) espera por ti para uma fotografia e um autógrafo — e talvez para uma das suas famosas fúrias de pato!',
    q: ['Donald Duck Disneyland Paris'] },
  'f922f2c3-347d-4cfc-a0af-4478a56404cd': { e: '🐶', g: 'enc',   // Meet Goofy
    d: 'O Pateta anda por aqui, desajeitado e bem-disposto como sempre, pronto para um abraço, uma fotografia e umas boas gargalhadas.',
    q: ['Goofy Disneyland Paris'] },
  '308ac872-98a0-4f4e-b730-1d8377487f9e': { e: '🎃', g: 'enc natal',   // Meet Jack Skellington
    d: 'O Rei das Abóboras de Halloweentown descobriu o Natal… e não quer outra coisa! Vem conhecer o Jack Skellington, d\'O Estranho Mundo de Jack, e tirar uma fotografia com ele.',
    b: 'Pode impressionar os mais pequenos.',
    q: ['Jack Skellington Disneyland Paris'] },
  '44eff9fa-cd05-4a00-89b3-e6cec4682636': { t: 'fant', e: '🐭', g: 'enc top',   // Meet Mickey Mouse
    d: 'Entra nos bastidores do teatro do Mickey e encontra-o no camarim, entre truques de magia e ensaios. Um abraço, uma fotografia e um autógrafo do rato mais famoso do mundo.',
    b: 'Costuma ter fila: vale a pena ir cedo.',
    q: ['Meet Mickey Mouse Disneyland Paris', 'Mickey Mouse Disneyland Paris'] },
  '6ae88707-01d8-4edc-a214-79dd0ddfe04a': { e: '🎅', g: 'enc natal top',   // Meet Santa Claus
    d: 'O Pai Natal tirou uns minutos à preparação dos presentes para vir ao parque. Vai dizer-lhe o que queres no sapatinho — e tirar uma fotografia para mais tarde recordar.',
    q: ['Santa Claus Disneyland Paris', 'Père Noël Disneyland Paris'] },
  'fb4a3ee7-888e-49eb-869f-26ec176edeed': { e: '👽', g: 'enc',   // Meet Stitch
    d: 'A Experiência 626 anda à solta! O Stitch, o extraterrestre mais traquinas da galáxia, quer conhecer-te — prepara-te para abraços e muitas caretas.',
    q: ['Stitch Disneyland Paris'] },
  '822617d1-b63f-4a22-9f20-5cd77002eeb6': { e: '🍯', g: 'enc peq',   // Meet Winnie The Pooh
    d: 'O Winnie the Pooh saiu do Bosque dos Cem Acres (com certeza à procura de mel) para te dar um abraço fofinho e posar para uma fotografia.',
    q: ['Winnie the Pooh Disneyland Paris'] },
  '45a6e9b4-a8de-4a32-9efb-1eb650e232e5': { t: 'adv', e: '🧞', g: 'enc',   // Meet a Character from Aladdin
    d: 'Diretamente de Agrabah: o Aladdin, a princesa Jasmine ou até o Génio podem estar à tua espera para uma fotografia mágica.',
    q: ['Aladdin Jasmine Disneyland Paris', 'Aladdin Disneyland Paris'] },
  '33abfdae-8cbc-4d10-bde7-5a72d3ba3e12': { t: 'main', e: '🎉', g: 'desfile natal top', m: 20,   // Mickey's Dazzling Christmas Parade!
    d: 'O desfile de Natal! Carros alegóricos cobertos de neve, luzes e laços descem a Main Street ao som de música natalícia, com o Mickey, a Minnie, as princesas, o Pai Natal e muitos amigos a acenar a quem passa.',
    b: 'Guardem lugar na Main Street (ou à volta da Central Plaza) uns 30 minutos antes.',
    q: ['Christmas parade Disneyland Paris', 'Disneyland Paris parade'] },
  '91d21453-03cc-4567-ac68-f5ef988d21db': { e: '🔮', g: 'enc',   // Mysterious Meeting
    d: 'Um encontro misterioso… Quem estará à tua espera? Só há uma maneira de descobrir!',
    q: ['Disneyland Paris characters'] },
  'c33ca364-5b9b-45f9-813e-8d0f820fdd18': { t: 'fant', e: '✨', g: 'natal peq',   // Princess Aurora's Magical Wishes
    d: 'No castelo que tem o seu nome, a princesa Aurora partilha um momento mágico e enche o ar de desejos de inverno. Pede o teu com força — pode ser que se realize!',
    q: ['Princess Aurora Disneyland Paris', 'Sleeping Beauty Castle Disneyland Paris'] },
  '14924bd7-ffbf-47ee-a96e-2d5bd3fb5f25': { t: 'fant', e: '👸', g: 'enc top',   // Princess Pavilion: A Royal Invitation
    d: 'Um convite real: entra no Pavilhão das Princesas e conhece uma princesa Disney em pessoa. Uma conversa, uma vénia, uma fotografia… e um sonho tornado realidade.',
    b: 'A fila costuma ser longa: vale a pena ir cedo.',
    q: ['Princess Pavilion Disneyland Paris', 'Disney princess Disneyland Paris'] },
  '78abb817-4564-41e2-b0de-fa0df34664c1': { t: 'front', e: '🦁', g: 'musical top', m: 30,   // The Lion King: Rhythms of the Pride Lands
    d: 'No Frontierland Theater, as Terras do Reino ganham vida: tambores africanos, acrobatas, bailarinos e cantores dão voz às canções inesquecíveis d\'O Rei Leão. De arrepiar!',
    b: 'Cheguem uns 20 minutos antes: a sala enche.',
    q: ['Rhythms of the Pride Lands', 'Frontierland Theater Disneyland Paris', 'Lion King Disneyland Paris'] },
  '777518c2-1c65-48ba-94a1-e19583c44bf5': { e: '🎉', g: 'desfile top', m: 30,   // Disney Stars on Parade
    d: 'O grande desfile das estrelas Disney: carros gigantes, música e dezenas de personagens dos filmes mais queridos, num cortejo cheio de cor e de magia.',
    b: 'Guardem lugar uns 30 minutos antes.',
    q: ['Disney Stars on Parade', 'Disneyland Paris parade'] },
  'c07e4a0d-341c-480f-a4ea-ae7609a5eec7': { t: 'disc', e: '🎺', g: 'musical',   // Disney Performing Arts Programme
    d: 'Jovens músicos, coros e bailarinos de toda a Europa sobem ao palco do Videopolis para mostrar o seu talento. Nunca se sabe o que vem a seguir!',
    q: ['Videopolis Disneyland Paris'] },

  /* ── Disney Adventure World: atrações ── */
  'ff2e7d6f-5aaf-47b8-8695-53a66e9fe073': { t: 'avengers', e: '🦸', g: 'forte', m: 2,   // Avengers Assemble: Flight Force
    d: 'Os Vingadores precisam de ti! Junta-te ao Homem de Ferro e à Capitã Marvel numa missão a toda a velocidade: lançamento a fundo, inversões e um meteorito para desviar antes que chegue à Terra.',
    b: 'Às escuras, muito rápida e com loopings.',
    q: ['Avengers Assemble Flight Force', 'Avengers Campus Paris'] },
  'd944b02c-12ce-4176-ac62-6a936f180b5c': { t: 'pixar', e: '🚗', g: 'peq fam', m: 2,   // Cars Quatre Roues Rallye
    d: 'Bem-vindo a Radiator Springs! Os carros da cidade do Faísca McQueen levam-te numa corrida aos rodopios, cheia de piões e derrapagens.',
    q: ['Cars Quatre Roues Rallye'] },
  '449a20d8-9bfd-4b2b-b437-38a279aa8d88': { t: 'pixar', e: '🚙', g: 'fam', m: 12,   // Cars ROAD TRIP
    d: 'Faz-te à estrada com o Faísca McQueen e o Mate numa viagem pelas paisagens e paragens mais divertidas do mundo dos Carros — até ao Canyon da Catástrofe, onde a natureza mostra a força que tem.',
    b: 'No canyon há fogo e uma cheia (só efeitos): pode assustar um bocadinho.',
    q: ['Cars Road Trip Walt Disney Studios', 'Cars Road Trip Disney'] },
  'f0d4b531-e291-471b-9527-00410c2bbd65': { t: 'pixar', e: '🐢', g: 'forte', m: 3,   // Crush's Coaster
    d: 'Agarra-te à carapaça do Crush e deixa-te levar pela Corrente da Austrália Oriental, às voltas e às escuras, à procura do Nemo. Uma montanha-russa que gira sobre si mesma!',
    b: 'A fila costuma ser das maiores do parque: cedo ou ao fim do dia.',
    q: ['Crush\'s Coaster'] },
  '630e2675-f9fc-4984-ba83-03daf5fc89ed': { t: 'frozen', e: '❄️', g: 'top peq', m: 6,   // Frozen Ever After
    d: 'Entra num barco em Arendelle e navega até ao Palácio de Gelo da Elsa, com a Anna, o Olaf, o Kristoff e o Sven pelo caminho. Neve, magia e as canções do filme — e a Elsa a cantar «Let It Go» («Já Passou»)!',
    b: 'Tem uma pequena descida no fim. A atração dela!',
    q: ['Frozen Ever After Disney Adventure World', 'World of Frozen Disneyland Paris', 'Arendelle Disney Adventure World', 'Frozen Ever After'] },
  '8e229723-51c1-4668-b956-5bc45305acd9': { e: '🧞', g: 'peq fam', m: 2,   // Les Tapis Volants
    d: 'O Génio está a realizar um filme e tu és a estrela! Sobe a um tapete voador e voa sobre Agrabah: sobes, desces e inclinas-te para a frente e para trás à tua vontade.',
    q: ['Tapis Volants Flying Carpets Over Agrabah', 'Flying Carpets Over Agrabah'] },
  '15bad9c3-8378-4ac5-ab90-2f8d0ee09d26': { t: 'pixar', e: '🏁', g: 'forte', m: 1,   // RC Racer
    d: 'Senta-te no carro telecomandado do Andy e sobe e desce uma pista em forma de U gigante — cada vez mais alto, até sentires o estômago às voltas!',
    q: ['RC Racer Walt Disney Studios', 'RC Racer Disney'] },
  '25556e4e-aa6c-41ff-b196-29967362345e': { t: 'way', e: '🏮', g: 'top peq', m: 2,   // Raiponce Tangled Spin
    d: 'No reino de Corona, as lanternas flutuantes enchem o céu: gira numa dança mágica com a Rapunzel e o Flynn, por entre flores e luzes douradas, como na noite mais bonita do filme.',
    q: ['Raiponce Tangled Spin', 'Tangled Spin Disney', 'Disney Adventure World'] },
  '73e1c590-ef8f-496c-bf6c-d7e7fde0c7df': { t: 'pixar', e: '🐀', g: 'top fam', m: 5,   // Ratatouille
    d: 'Encolhe até ao tamanho de um rato e corre com o Remy pelos telhados de Paris e pela cozinha do restaurante Gusteau, de óculos 3D, a fugir do chef Skinner por entre panelas, pratos e vassouras. Paris como nunca a viste!',
    b: 'Escuro mas divertido. O Bistrot Chez Rémy, onde almoçam sábado, é mesmo ao lado.',
    q: ['Ratatouille Aventure Totalement Toquée de Rémy', 'Ratatouille Walt Disney Studios'] },
  '337bce77-57bd-49c7-83d7-662f16c162ea': { t: 'pixar', e: '🐕', g: 'peq', m: 2,   // Slinky Dog Zigzag Spin
    d: 'No quintal do Andy, os brinquedos são gigantes e tu és pequenino! Dá voltas e mais voltas às costas do Slinky, o cão-mola do Toy Story, que sobe e desce como uma onda.',
    q: ['Slinky Dog Zigzag Spin'] },
  'f710814b-232d-4469-aad7-d98b328a15b7': { t: 'avengers', e: '🕷️', g: 'fam', m: 5,   // Spider-Man W.E.B. Adventure
    d: 'Os Spider-bots fugiram ao controlo! Põe os óculos 3D e lança teias com as tuas próprias mãos para ajudar o Homem-Aranha a apanhá-los todos. Quem apanha mais?',
    q: ['Spider-Man WEB Adventure', 'Avengers Campus Paris'] },
  'd2ec9363-a215-4904-b297-b66734ea9a00': { t: 'prod', e: '🏨', g: 'forte', m: 4,   // The Twilight Zone Tower of Terror
    d: 'Numa noite de tempestade de 1939, um raio atingiu o Hollywood Tower Hotel e cinco hóspedes desapareceram do elevador… Entra, sobe no elevador de serviço e prepara-te para cair na Quinta Dimensão.',
    q: ['Twilight Zone Tower of Terror Walt Disney Studios', 'Tower of Terror Paris'] },
  'a10b25e2-3176-449a-a8a5-4119902887bb': { t: 'pixar', e: '🪂', g: 'peq fam', m: 2,   // Toy Soldiers Parachute Drop
    d: 'Os soldadinhos verdes do Toy Story estão em treino de paraquedismo — e tu és o novo recruta! Sobe bem alto e desce de paraquedas, com o estômago aos saltos.',
    q: ['Toy Soldiers Parachute Drop'] },

  /* ── Disney Adventure World: espetáculos e encontros ── */
  '3bdddd5f-6ec1-4143-a915-2e95b2fa275f': { e: '✏️', g: 'fam', m: 20,   // Animation Academy
    d: 'Pega num lápis e senta-te: um animador da Disney ensina-te, passo a passo, a desenhar uma personagem famosa. No fim, o desenho é teu!',
    q: ['Art of Disney Animation Walt Disney Studios', 'Animation Academy Disney'] },
  '2c51b641-2398-4833-8e1a-346fd7fe09db': { e: '🌈', g: 'noite top',   // Disney Cascade of Lights
    d: 'Ao cair da noite, o lago do Disney Adventure World transforma-se: fontes, luzes, música e projeções sobre a água contam histórias Disney numa cascata de magia.',
    b: 'Cheguem cedo à beira do lago para verem bem.',
    q: ['Disney Adventure World lake', 'Disney Adventure World'] },
  '943860c5-c931-4212-a387-9e5cd139179d': { e: '👑', g: 'desfile peq',   // Disney Princess Cavalcade
    d: 'As princesas Disney desfilam pelo parque a acenar a quem passa. Escolhe o teu lugar, prepara a melhor vénia e acena de volta!',
    q: ['Disney princess Disneyland Paris'] },
  '27cafc7d-b0dc-4531-98e0-9fe2ab675ef5': { t: 'avengers', e: '🌀', g: 'fam',   // Doctor Strange: Mystery of the Mystics!
    d: 'No Avengers Campus, o Doutor Estranho abre portais entre dimensões e revela os segredos das artes místicas. Um espetáculo cheio de magia, luz e encantamentos.',
    q: ['Doctor Strange Avengers Campus', 'Avengers Campus Paris'] },
  'f636057b-8a08-4a39-a49b-c52c91c9d87b': { e: '🎺', g: 'musical peq',   // Goofy's Imaginary Orchestra
    d: 'O Pateta pega na batuta e dirige uma orquestra muito especial… e muito imaginária! Música, trapalhadas e gargalhadas garantidas.',
    q: ['Goofy Disneyland Paris'] },
  '968f5038-37d2-4fa4-9f34-9364c137bd2b': { t: 'avengers', e: '🦸', g: 'enc',   // MARVEL Super Hero Heroic Encounter
    d: 'No Avengers Campus, um super-herói da Marvel aparece em pessoa para conhecer os novos recrutas. Quem será hoje?',
    q: ['Avengers Campus Paris'] },
  '08e247d6-21c9-4682-91f5-6e0fa6f93ed4': { t: 'avengers', e: '🛡️', g: 'enc',   // Heroic Welcome
    d: 'Os heróis do Avengers Campus dão as boas-vindas aos novos recrutas. Prepara-te: nunca se sabe que Vingador vai aparecer!',
    q: ['Avengers Campus Paris'] },
  'dc501e15-a5ef-4659-adad-c31cc6b14f6a': { t: 'avengers', e: '🤪', g: 'natal',   // Deadpool's Festive Moment
    d: 'O Deadpool decidiu celebrar o Natal… à maneira dele. Imprevisível, trapalhão e muito pouco tradicional: um momento festivo como nenhum outro.',
    b: 'Humor mais para os crescidos.',
    q: ['Deadpool Disneyland Paris', 'Avengers Campus Paris'] },
  'fd060f6e-9f6c-4d8b-9730-245dbd6a097a': { t: 'pixar', e: '🤠', g: 'enc peq',   // Meet Jessie
    d: 'Yee-haw! A Jessie, a vaqueira mais enérgica do Toy Story, está à tua espera para uma fotografia — e talvez para uma dança.',
    q: ['Jessie Toy Story Disneyland Paris', 'Toy Story Playland Paris'] },
  '6d70e95a-12a4-4eae-ba41-82669245a536': { e: '🐭', g: 'enc',   // Meet Mickey
    d: 'O Mickey em pessoa, pronto para um abraço, uma fotografia e um autógrafo. Há encontros que nunca se esquecem!',
    q: ['Mickey Mouse Disneyland Paris'] },
  '812b20df-4a8e-4e98-a6ba-5e27e33ea156': { e: '🐯', g: 'enc peq',   // Meet Tigger
    d: 'Boing, boing, boing! O Tigre, o amigo mais saltitão do Winnie the Pooh, vem aos saltos até ti para uma fotografia cheia de energia.',
    q: ['Tigger Disneyland Paris'] },
  '527ffe57-4dfe-4e04-86ea-cbce360d5b21': { e: '🐰', g: 'enc',   // Meet a Character from Zootropolis
    d: 'Diretamente de Zootrópolis, a cidade onde qualquer um pode ser o que quiser: a agente Judy Hopps ou o matreiro Nick Wilde vêm conhecer-te.',
    q: ['Zootopia Disneyland Paris', 'Judy Hopps Disney'] },
  '7e06d0ca-d0b2-46ab-a2c0-081ba2e4f6d5': { t: 'pixar', e: '🧸', g: 'enc peq',   // Meet a Toy Story Character
    d: 'Os brinquedos do Andy ganharam vida! O Woody, a Jessie ou o Buzz Lightyear podem estar à tua espera para uma fotografia de amigos.',
    q: ['Woody Toy Story Disneyland Paris', 'Toy Story Playland Paris'] },
  '0f5cce1d-69ed-4fad-9505-a1914dd150cb': { e: '🎩', g: 'top musical', m: 30,   // Mickey and the Magician
    d: 'O Mickey é aprendiz de mágico e, quando o mestre sai, um feitiço dá para o torto… O Lumière, a Fada Madrinha, o Génio, o Rafiki e a Elsa juntam-se num grande musical de magia, ilusões e canções Disney.',
    b: 'A Elsa aparece e canta «Let It Go»! Cheguem uns 20 minutos antes.',
    q: ['Mickey and the Magician', 'Animagique Theater'] },
  'cd486865-9d66-4860-8111-303b3f56c71f': { t: 'premiere', e: '🎀', g: 'top musical peq', m: 25,   // Minnie's Dream Factory
    d: 'Na fábrica de sonhos da Minnie, as engrenagens rodam ao som da música e as ideias mais loucas ganham vida. Um espetáculo cheio de cor, dança e surpresas, com a Minnie e os amigos, onde ninguém sonha sozinho.',
    b: 'No World Premiere Plaza, logo à entrada do parque.',
    q: ['Minnie Mouse Disneyland Paris'] },
  '9d20895f-b80c-48c1-8e74-0e153b762b37': { t: 'frozen', e: '👑', g: 'enc top',   // Rencontre Royale
    d: 'No castelo de Arendelle, a rainha Elsa e a princesa Anna recebem-te em audiência real. Uma vénia, um abraço e uma fotografia com as irmãs mais queridas do reino — o momento dela!',
    q: ['Elsa Anna Disneyland Paris', 'Arendelle Disney Adventure World', 'World of Frozen Disneyland Paris'] },
  'fd48752c-80dc-4993-aff2-3d6ea33593e4': { t: 'frozen', e: '❄️', g: 'natal top musical',   // Ring in the Season with Elsa and Anna
    d: 'Na baía de Arendelle, a Elsa e a Anna dão as boas-vindas ao inverno com todo o reino: sinos, canções e a magia do gelo a encher o céu de flocos de neve.',
    q: ['World of Frozen Disneyland Paris', 'Arendelle Disney Adventure World'] },
  'c122d2e4-7fb7-4360-bb73-f0dc37a38179': { t: 'frozen', e: '❄️', g: 'top musical',   // A Celebration in Arendelle
    d: 'Os portões de Arendelle estão abertos e há festa no reino! Na baía, a Elsa, a Anna e os amigos celebram com música, dança e a magia do gelo — e as canções do filme que ela sabe de cor.',
    q: ['World of Frozen Disneyland Paris', 'Arendelle Disney Adventure World'] },
  'a3bb8c37-68ef-401f-b43c-5838bb79ca9d': { t: 'avengers', e: '🕷️', g: 'enc',   // Spider-Man Heroic Encounter
    d: 'O amigo da vizinhança anda pelo Avengers Campus — às vezes lá no alto, nos telhados! O Homem-Aranha vem dizer olá e posar para uma fotografia.',
    q: ['Spider-Man Avengers Campus', 'Avengers Campus Paris'] },
  'f2a48cc2-4dc3-47fd-9992-0c30eeba24f0': { t: 'prod', e: '👽', g: 'peq fam', m: 20,   // Stitch Live!
    d: 'O Stitch fala contigo em direto da sua nave espacial! Responde às perguntas, ri-se, faz caretas e mete-se com o público. Um espetáculo interativo que os mais pequenos adoram.',
    b: 'Há sessões em várias línguas: vejam qual à porta.',
    q: ['Stitch Live', 'Stitch Disneyland Paris'] },
  '72d20d9c-1f46-4866-b9b9-b428d0aaf6e8': { t: 'prod', e: '🎶', g: 'musical top', m: 25,   // TOGETHER: a Pixar Musical Adventure
    d: 'Uma aventura musical pelos mundos da Pixar — do Coco ao Toy Story, d\'Os Incríveis ao Divertida-Mente — onde se descobre que a música é sempre melhor quando se faz em conjunto. Um grande musical para toda a família.',
    q: ['Together Pixar Musical Adventure', 'Studio Theater Walt Disney Studios'] },
  'fac316ef-3349-452c-b69e-775d8cb90d42': { t: 'frozen', e: '🎶', g: 'natal musical',   // The Arendelle Carollers
    d: 'Pelas ruas de Arendelle, um grupo de cantores de Natal espalha melodias de inverno à moda nórdica. Para, ouve e entra no espírito da quadra.',
    q: ['Arendelle Disney Adventure World', 'World of Frozen Disneyland Paris'] },
  'ef579f04-406a-475d-87aa-2461f57c4d48': { e: '👑', g: 'musical top',   // Disney Princess Musical Memories
    d: 'As princesas Disney revivem as canções dos seus filmes mais queridos num momento musical cheio de encanto. Uma memória para guardar para sempre.',
    q: ['Disney princess Disneyland Paris'] },
};
