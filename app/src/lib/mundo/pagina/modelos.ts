// Os modelos de documento: cada um é só uma folha e um texto de exemplo, e tudo pode ser mudado depois. TS puro.
import { lerFolha, type Folha, type Papel, type Peca } from './folha';

export interface Modelo {
  id: string;
  nome: string;
  folha: Folha;
  texto: string;
}
type Resto = Partial<Omit<Peca, 'id' | 'x' | 'y' | 'w' | 'src' | 'txt'>>;
const arte = (src: string, x: number, y: number, w: number, mais: Resto = {}) => ({ src: src.includes(':') ? src : `acervo:${src}`, x, y, w, ...mais });
const txt = (t: string, x: number, y: number, w: number, tam: number, mais: Resto = {}) => ({ txt: t, x, y, w, tam, ...mais });
const m = (id: string, nome: string, papel: Partial<Papel>, pecas: object[], texto: string[]): Modelo => ({ id, nome, folha: lerFolha({ papel, pecas: pecas.map((p, i) => ({ ...p, id: `m${i}` })) }), texto: texto.join('\n') });

const SANGUE = '#8e1010';
export const MODELOS: readonly Modelo[] = [
  m('branco', 'Folha em branco', { w: 148, h: 210, margem: 18 }, [], ['']),
  m('carta', 'Carta lacrada', { w: 148, h: 210, tex: 'wm-47641203', cor: '#fff3d6', borda: 'rasgada', margem: 20, f: 'mao', letra: 23, tinta: '#3a2413', semente: 7 },
    [arte('ocal-326895', 74, 181, 27)],
    ['Meu caro amigo,', '', 'Se esta carta chegou até você, é porque o mensageiro foi mais rápido do que eles. Não confie no conselheiro. Vi com meus próprios olhos o selo que ele usa, e não é o do rei.', '', 'Venha antes da lua nova, pela estrada velha, e não conte a ninguém. Deixei a chave onde brincávamos quando crianças.', '', '{:a=d:}Com pressa e afeto,', '{:a=d;t=125:}Aldren']),
  m('procurado', 'Cartaz de procurado', { w: 148, h: 210, tex: 'wm-47641202', cor: '#f6e2b4', borda: 'rasgada', margem: 17, f: 'antiga', letra: 18, tinta: '#2c1a0d', semente: 21 },
    [arte('ocal-337357', 74, 91, 60), txt('O Lobo de Pedra', 74, 129, 116, 33, { f: 'cartaz' }), txt('Por assalto, incêndio e fuga da torre do norte.', 74, 140, 116, 18), txt('RECOMPENSA', 74, 157, 100, 22), txt('5.000 T$', 74, 172, 112, 58, { f: 'cartaz' }), arte('ocal-308072', 74, 189, 58)],
    ['{:a=c;f=cartaz;t=335;n=100:}PROCURADO', '{:a=c;t=130:}VIVO OU MORTO']),
  m('jornal', 'Jornal', { w: 210, h: 297, tex: 'wm-47641204', cor: '#f1e9d2', borda: 'reta', margem: 15, f: 'classica', letra: 20, col: 2, tinta: '#1f1a14' },
    [],
    ['{:a=c;f=gotica;t=270;n=100:}# A Gazeta do Reino', '{:a=c;t=62;n=120:}## Edição da manhã · Dois tibares de cobre · Notícias da corte e das estradas', '{:a=c;f=classica;t=165;n=105:}## Farol acende sozinho depois de trinta anos', '{:a=j;c=4:}Moradores do cais juram ter visto alguém subir a escada de pedra na noite de ontem, embora a porta da torre estivesse trancada. A guarda abriu a fechadura ao amanhecer e encontrou a lâmpada quente, o óleo novo e nenhuma pegada no pó.', '{:a=j:}O velho faroleiro, afastado desde a tempestade que afundou três navios, não foi encontrado em casa. Vizinhos dizem que ele falava em “devolver a luz” havia semanas.', '{:img=acervo%3Aocal-22696;m=meio;l=86:}', '{:a=c;t=85:}*O galeão que deveria ter chegado há três dias.*', '{:a=j:}A Guilda dos Mercadores pede calma e oferece recompensa a quem trouxer notícias da tripulação. Dois barcos de pesca saíram ao encontro da luz e ainda não voltaram.', '### Preço do trigo sobe outra vez', '{:a=j:}Com a estrada do sul fechada, a saca passou de quatro para sete moedas. Padeiros prometem segurar o preço do pão até o fim do mês.', '### Procura-se', '{:a=j:}Aventureiros com experiência em cavernas alagadas. Pagamento adiantado. Tratar na taberna do Javali, com discrição.', '### Avisos', '- Perdeu-se um gato preto que responde em élfico.', '- Vende-se armadura, usada uma única vez.', '- Aulas de esgrima às terças.']),
  m('telegrama', 'Telegrama', { w: 180, h: 112, tex: 'wm-47641204', cor: '#f3e2ae', borda: 'reta', margem: 15, f: 'maquina', letra: 18, tinta: '#221d18' },
    [txt('URGENTE', 142, 88, 58, 30, { f: 'cartaz', cor: '#a5231b', g: -11, ef: 'carimbo' })],
    ['{:a=c;t=170:}**TELEGRAMA**', '{:t=78:}DE: PORTO NORTE     PARA: ESCRITÓRIO CENTRAL     Nº 1127', '', 'CARGA CHEGOU SEM TRIPULAÇÃO PONTO', 'CAIXA NOVE ABERTA POR DENTRO PONTO', 'NÃO MANDEM MAIS NINGUÉM PONTO']),
  m('baralho', 'Carta de baralho', { w: 85, h: 120, cor: '#f5ead0', tex: 'wm-47641204', borda: 'redonda', mold: 'ocal-181598', moldCor: '#7b2d1d', margem: 13, f: 'medieval', letra: 14, tinta: '#2c1a0d' },
    [arte('ocal-291292', 42.5, 54, 43), txt('XIX', 42.5, 17, 40, 21, { f: 'nobre', b: true }), txt('O Sol Negro', 42.5, 91, 60, 23, { f: 'medieval', b: true }), txt('A verdade que cega.', 42.5, 99, 56, 13, { i: true })],
    ['']),
  m('postit', 'Post-it com fita', { w: 90, h: 90, cor: '#fbe36d', borda: 'fita', margem: 10, f: 'mao', letra: 30, tinta: '#2a2a35' }, [],
    ['Falar com a Mirna **antes** do pôr do sol!', '', 'Ela sabe da porta.']),
  m('bloquinho', 'Bloquinho', { w: 100, h: 135, cor: '#fffbe9', borda: 'bloquinho', pauta: 'linhas', margem: 12, f: 'mao', letra: 24, tinta: '#24345c' }, [],
    ['{:t=130:}**Compras**', '', '- corda (50 metros)', '- óleo de lamparina', '- giz e sal grosso', '- pão para 3 dias', '- perguntar do mapa', '- NÃO levar o gato']),
  m('tachinha', 'Bilhete na tachinha', { w: 110, h: 90, tex: 'wm-47641203', cor: '#fff6dc', borda: 'tachinha', margem: 13, f: 'mao', letra: 25, tinta: '#2c1a0d' }, [],
    ['{:a=c;t=130:}**Contrata-se!**', '{:a=c:}Gente corajosa para limpar o porão da estalagem. *Não são ratos.*', '{:a=c:}Falar com o Dono, no balcão.']),
  m('contrato', 'Contrato', { w: 210, h: 297, tex: 'wm-47641201', cor: '#fff5dc', borda: 'reta', mold: 'ocal-222491', moldCor: '#5a3a1c', margem: 47, f: 'classica', letra: 17, tinta: '#2b1d10' },
    [arte('ocal-326893', 105, 241, 22), txt('________________\nContratante', 70, 234, 46, 15), txt('________________\nContratado', 140, 234, 46, 15)],
    ['{:a=c;f=nobre;t=115:}# Contrato de Serviço', '', '{:a=j;c=3:}Pelo presente, o Contratante e os Aventureiros abaixo assinados acertam, de livre vontade e diante de testemunhas, o que segue:', '', '{:a=j:}1. O grupo irá até a mina abandonada e trará de volta o que foi perdido, inteiro e sem abrir.', '{:a=j:}2. O pagamento será de mil moedas, metade agora e metade na entrega.', '{:a=j:}3. Tesouros achados no caminho pertencem a quem os achar, menos os que falarem.', '{:a=j:}4. O Contratante não responde por ossos quebrados, maldições ou perda de alma.', '', '{:a=j;t=72:}5. Em caso de morte do grupo, a dívida passa aos herdeiros até a sétima geração.']),
  m('mapa', 'Mapa do tesouro', { w: 250, h: 176, tex: 'wm-47641202', cor: '#f0d7a0', borda: 'queimada', margem: 18, f: 'pirata', letra: 26, tinta: '#3a2110', semente: 12 },
    [arte('ocal-233062', 208, 43, 38, { atras: true }), arte('ocal-22696', 58, 118, 40, { atras: true }), arte('ocal-168915', 82, 66, 34, { atras: true }), arte('ocal-314846', 196, 122, 40, { atras: true }), arte('ocal-320829', 132, 124, 13, { atras: true }), txt('- - - - - - - - - -', 105, 110, 60, 30, { g: -14, cor: SANGUE, b: true }), txt('- - - - - -', 148, 88, 44, 30, { g: 24, cor: SANGUE, b: true }), txt('X', 167, 98, 22, 82, { f: 'pirata', cor: SANGUE, g: 8 }), txt('Mar dos Afogados', 72, 91, 66, 22, { f: 'pena', g: -5 }), txt('Forte Velho', 196, 144, 50, 21, { f: 'medieval' })],
    ['{:a=c;t=150:}A Ilha do Capitão Sem Nome']),
  m('convite', 'Convite', { w: 178, h: 128, cor: '#fbf4e6', borda: 'reta', mold: 'ocal-181598', moldCor: '#8b6a25', margem: 27, f: 'classica', letra: 18, tinta: '#3c2c14' },
    [],
    ['{:a=c;f=pena;t=235;n=110:}Baile de Inverno', '', '{:a=c:}A Casa Valmere tem a honra de convidar', '{:a=c;f=pena;t=170;n=115:}Vossa Senhoria', '{:a=c:}para a noite mais longa do ano, no salão de cristal.', '{:a=c;t=88:}*Máscaras obrigatórias. Armas ficam na entrada.*']),
  m('receita', 'Receita de poção', { w: 148, h: 210, tex: 'wm-47641202', cor: '#f7e6bf', borda: 'rasgada', margem: 19, f: 'antiga', letra: 17, tinta: '#2e2010', semente: 33 },
    [arte('mancha:umidade:4', 118, 176, 50, { atras: true, o: 80 }), arte('mancha:pingos:2', 34, 186, 26, { atras: true, cor: '#33502a', o: 70 })],
    ['{:a=c;f=medieval;t=125:}# Elixir da Voz Perdida', '{:img=acervo%3Aocal-292205;m=dir;l=36;q=1:}', '### Ingredientes', '- uma raiz de mandrágora, colhida em silêncio', '- três gotas de orvalho', '- pena de corvo', '- um segredo nunca contado', '', '### Preparo', '1. Ferva a água até ela parar de reclamar.', '2. Corte a raiz de olhos fechados e tape os ouvidos.', '3. Mexa sete vezes para a esquerda.', '4. Sussurre o segredo e apague o fogo.', '', '{:t=92:}*Beber só uma colher. Quem bebe duas passa a falar com a voz de outra pessoa.*']),
  m('diario', 'Página de diário', { w: 148, h: 210, tex: 'wm-47641204', cor: '#fbf3dd', borda: 'reta', pauta: 'linhas', margem: 17, f: 'mao', letra: 22, tinta: '#23305a' },
    [arte('mancha:tinta:6', 122, 184, 34, { atras: true }), arte('mancha:cafe:3', 112, 34, 48, { atras: true })],
    ['{:t=120:}**Dia 14**', 'A caverna é maior por dentro. Andamos o dia inteiro e as tochas não gastaram nada.', '', 'Beren diz que ouviu a mãe chamando. A mãe dele morreu no inverno passado.', '', '{:t=120:}**Dia 15**', 'Beren sumiu durante a guarda. As pegadas dele vão até a parede e *continuam*.', '', '{:t=120:}**Dia 14**', 'De novo.']),
  m('prisao', 'Ficha de prisão', { w: 148, h: 210, tex: 'wm-47641204', cor: '#e2d2a6', borda: 'redonda', margem: 15, f: 'maquina', letra: 15, tinta: '#231d16' },
    [arte('mancha:digital:1', 32, 180, 17), arte('mancha:digital:2', 52, 180, 17), arte('mancha:digital:3', 72, 180, 17), txt('PERIGOSO', 112, 180, 62, 26, { f: 'cartaz', cor: '#a5231b', g: -9, ef: 'carimbo' }), arte('ocal-341715', 114, 62, 42), txt('RETRATO', 114, 82, 42, 12, { f: 'maquina' })],
    ['{:a=c;t=145:}**PRISÃO DA TORRE**', '{:a=c;t=85:}REGISTRO Nº 0413', '', '**Nome:** desconhecido', '**Apelido:** O Risonho', '**Altura:** varia', '**Olhos:** sim', '**Cela:** 9, sem janela', '', '**Crimes**', 'Falsificação, contrabando,', 'personificar um bispo.', '', '**Observações**', 'Não aceitar presentes. Não jogar cartas. Contar os guardas ao trocar o turno.', '', '**Digitais**']),
  m('cardapio', 'Cardápio de taverna', { w: 148, h: 210, tex: 'ph-brown-planks-03', cor: '#c89a68', borda: 'reta', mold: 'ocal-222491', moldCor: '#f3e2b8', margem: 25, f: 'medieval', letra: 19, tinta: '#fbeecb' },
    [],
    ['{:a=c;f=pirata;t=165;n=110:}# Javali Dourado', '{:a=c;t=85:}*comida quente, cama quase limpa*', '', '{:a=c:}### Para comer', '{:a=c:}Ensopado do dia (não pergunte) · 2 T$', '{:a=c:}Javali no espeto · 8 T$', '{:a=c:}Queijo, pão e cebola · 1 T$', '', '{:a=c:}### Para beber', '{:a=c:}Cerveja da casa · 1 T$', '{:a=c:}Hidromel dos anões · 4 T$', '{:a=c:}Água · 5 T$', '', '{:a=c;t=85:}*Quem quebrar, paga. Quem brigar, limpa.*']),
  m('decreto', 'Decreto real', { w: 210, h: 297, tex: 'wm-47641201', cor: '#fff3d3', borda: 'reta', mold: 'ocal-354763', moldCor: '#7d5a16', margem: 49, f: 'classica', letra: 18, tinta: '#2b1d10' },
    [arte('ocal-308015', 105, 58, 24, { cor: '#7d5a16' }), arte('ocal-174014', 105, 232, 32)],
    ['', '', '', '{:a=c;f=gotica;t=230;n=105:}# Decreto Real', '', '{:a=j;c=4;cf=gotica;ck=#8e1010:}Por ordem da Coroa, e para a segurança de todos, ficam fechados os portões da capital do pôr ao nascer do sol, até que se descubra quem anda pelas ruas com o rosto dos mortos.', '', '{:a=j:}Todo cidadão que receber à porta um parente já enterrado deve recusar a entrada, não responder ao próprio nome e chamar a guarda.', '', '{:a=c;f=pena;t=170:}Por mim, a Rainha']),
  m('relatorio', 'Relatório de missão', { w: 210, h: 297, tex: 'wm-47641204', cor: '#f4f1e4', borda: 'reta', margem: 24, f: 'maquina', letra: 17, tinta: '#25221d' },
    [txt('CONFIDENCIAL', 146, 42, 92, 34, { f: 'cartaz', cor: '#a5231b', g: -8, ef: 'carimbo' }), arte('mancha:cafe:8', 172, 244, 60, { atras: true })],
    ['**RELATÓRIO DE MISSÃO**', 'Nº 27-B', '', '**Equipe:** quatro agentes', '**Local:** ruínas ao norte do rio', '**Situação:** incompleta', '', '**1. Resumo**', '{:a=j:}A equipe entrou nas ruínas às seis da manhã. O mapa fornecido estava correto até a terceira sala. A quarta sala não consta em nenhum registro.', '', '**2. O que foi encontrado**', '- um altar sem poeira', '- onze pares de botas, em fila', '- um relógio marcando a hora certa', '', '**3. Baixas**', '{:a=j:}Nenhuma. No entanto, voltaram cinco agentes.', '', '**4. Recomendação**', '{:a=j:}Não enviar outra equipe. Se o quinto agente perguntar, dizer que o relatório foi perdido.']),
  m('transmissao', 'Transmissão interceptada', { w: 220, h: 140, cor: '#07141b', borda: 'reta', mold: 'tela', moldCor: '#39d0e0', pauta: 'tela', margem: 18, f: 'maquina', letra: 18, tinta: '#8fe9f2' },
    [txt('SINAL 87%', 188, 124, 40, 14, { f: 'maquina', cor: '#ffb454', ef: 'brilho' })],
    ['{:t=140;k=#39d0e0:}**TRANSMISSÃO INTERCEPTADA**', '{:t=78:}CANAL 7 / ORIGEM DESCONHECIDA / 03:17:42', '', '> aqui é a estação nove, alguém na escuta?', '> perdemos o convés inferior', '> não é uma falha. repito, não é uma falha', '> ele aprendeu a abrir as portas', '', '{:k=#ff6b5e:}[ FIM DO SINAL ]']),
  m('dossie', 'Dossiê', { w: 210, h: 280, tex: 'wm-47641204', cor: '#dcbf85', borda: 'colada', margem: 24, f: 'maquina', letra: 16, tinta: '#241c12' },
    [arte('ocal-217509', 156, 74, 52), txt('Alvo: “O Corvo”', 156, 106, 56, 21, { f: 'mao' }), txt('ARQUIVADO', 148, 246, 78, 34, { f: 'cartaz', cor: '#27407a', g: -10, ef: 'carimbo' }), txt('quem é a segunda pessoa na foto?', 152, 196, 66, 24, { f: 'mao', cor: '#a5231b', g: -4 })],
    ['{:t=190:}**DOSSIÊ 113**', '{:t=88:}Aberto pela Ordem. Não copiar.', '', '**Nome verdadeiro:**', 'sete, até agora', '**Visto pela última vez:**', 'no próprio enterro', '**Hábitos:**', 'paga em prata, senta de', 'costas para a parede,', 'nunca termina o vinho', '', '', '**Contatos conhecidos**', '- a bibliotecária da rua do Sal', '- um capitão sem navio', '- alguém dentro do conselho', '', '**Notas**', 'Três agentes o seguiram. Os três se', 'aposentaram na mesma semana.']),
  m('cartao', 'Cartão de acesso', { w: 130, h: 82, cor: '#101c2b', borda: 'redonda', mold: 'tela', moldCor: '#58c7ff', margem: 12, f: 'simples', letra: 14, tinta: '#dcecf8' },
    [arte('ocal-181927', 104, 32, 26, { cor: '#58c7ff' }), txt('NÍVEL 4', 104, 58, 36, 22, { f: 'simples', b: true, cor: '#ffb454' }), txt('||| || |||| | ||| |', 100, 70, 44, 13, { f: 'maquina', b: true })],
    ['{:t=130;k=#58c7ff:}**CARTÃO DE ACESSO**', '', '{:t=80:}NOME', '**Dra. Ilena Vasco**', '{:t=80:}SETOR', '**Arquivos profundos**', '{:t=80:}VÁLIDO ATÉ', '**nunca expira**']),
];
