// As inspirações das línguas: só sons e jeito de montar sílabas, nunca palavras de línguas reais.
// Listas no formato "som:peso" (sem peso = 1). `_` é "sem consoante" no começo da sílaba.

export type Ordem = 'SVO' | 'SOV' | 'VSO' | 'VOS' | 'OVS' | 'OSV';

export interface Inspiracao {
  id: string;
  nome: string;
  /** como soa, em uma frase simples */
  jeito: string;
  /** como ler as letras menos óbvias */
  ler?: string;
  ordem: Ordem;
  comecos: string;
  vogais: string;
  /** consoantes que fecham sílaba */
  fins: string;
  /** chance de uma sílaba fechar */
  fecha: number;
  /** peso de 1, 2, 3 e 4 sílabas */
  tamanhos: [number, number, number, number];
  /** terminações de palavra e a chance de usar uma; `a|b` = versão para cada harmonia */
  finais: string;
  chanceFinal: number;
  /** terminações de nome de gente e de lugar */
  nomes: string;
  lugares: string;
  /** vogais que não se misturam na mesma palavra (grupo A, grupo B); o resto é neutro */
  harmonia?: [string[], string[]];
  /** consoantes que podem dobrar no meio da palavra */
  dobra?: string[];
  /** quanto pode aparecer uma sílaba sem consoante no meio (vogal junto de vogal) */
  hiato?: boolean;
  /** ajustes de escrita depois de montar */
  troca?: [RegExp, string][];
}

export const INSPIRACOES: readonly Inspiracao[] = [
  {
    id: 'nordica', nome: 'Nórdica', jeito: 'Dura e seca, com hr, sk e fj. Lembra fiordes e sagas.', ler: 'ø como "eu" francês; å como "ó"; j como "i".', ordem: 'SVO',
    comecos: 'k:7 t:5 h:6 v:6 r:5 s:5 n:4 m:4 g:4 d:3 b:3 f:5 l:3 th:3 sk:5 st:4 hr:4 br:3 kr:3 gr:3 fj:4 tr:2 sv:3 _:4',
    vogais: 'a:10 o:6 i:6 e:5 u:4 ø:3 å:2 y:2 ei:2 au:1 ja:2 jo:2',
    fins: 'r:9 n:6 l:5 k:4 s:3 g:3 d:2 t:2 rn:4 ld:3 nd:3 rk:3 ng:2 lf:2 th:2 rd:3',
    fecha: 0.55, tamanhos: [28, 55, 15, 2],
    finais: 'r:3 ir:2 ar:3 un:1 a:2 i:1 rd:1', chanceFinal: 0.3,
    nomes: 'ar:3 ir:3 und:2 olf:3 ald:2 a:2 ild:2 rik:2 orn:1', lugares: 'vik:3 gard:2 fell:3 holm:2 dal:2 ness:2 heim:1',
  },
  {
    id: 'galesa', nome: 'Galesa', jeito: 'Cantada e úmida, com ll, dd e o y e o w como vogais.', ler: 'll é um "l" soprado; dd como o "th" de "this"; w como "u"; y como "i".', ordem: 'VSO',
    comecos: 'c:5 ll:8 g:5 gw:6 d:4 m:4 n:3 r:3 rh:5 h:3 ff:3 t:3 p:2 b:3 br:2 cr:2 gl:2 cl:2 _:4',
    vogais: 'a:6 e:6 i:3 o:4 u:2 w:6 y:8 ae:2 wy:3 ei:1 aw:2',
    fins: 'n:8 r:6 l:2 ll:4 dd:6 th:3 ch:3 nt:2 rn:2 s:1 g:2',
    fecha: 0.5, tamanhos: [18, 56, 23, 3],
    finais: 'yn:4 wyn:3 edd:3 och:2 ion:2 aeth:2 an:2', chanceFinal: 0.45,
    troca: [[/gw(w|y)/g, 'gwa'], [/ww/g, 'w'], [/yy/g, 'y']],
    nomes: 'wyn:3 yn:3 ydd:2 ion:2 ys:1 wen:2 ag:1', lugares: 'fryn:2 nant:2 wern:2 gwm:1 aber:1 ddol:2 lyn:3',
  },
  {
    id: 'arabe', nome: 'Árabe', jeito: 'Gutural e rica, com kh, gh, q e vogais longas.', ler: 'kh como "rr" raspado; gh como "r" de Paris; q como "k" fundo; â, î, û são longas.', ordem: 'VSO',
    comecos: 'b:5 t:4 j:4 h:4 kh:5 d:4 r:5 z:3 s:5 sh:4 q:5 k:3 l:5 m:6 n:5 f:4 gh:3 w:2 y:2 _:5',
    vogais: 'a:14 i:7 u:6 â:5 î:4 û:2 ai:2 au:1',
    fins: 'r:6 m:6 n:5 l:5 d:3 s:3 h:3 b:2 q:2 sh:2 f:2',
    fecha: 0.55, tamanhos: [18, 55, 25, 2],
    finais: 'ah:4 îm:2 ân:2 iya:2 ûn:1 îr:2', chanceFinal: 0.28,
    nomes: 'îm:3 îr:2 an:2 a:3 ah:2 id:2 if:2 ya:1', lugares: 'abad:3 iya:3 an:2 ûn:1 ar:2',
    troca: [[/([aâ])\1+/g, 'â']],
  },
  {
    id: 'latina', nome: 'Latina', jeito: 'Clara e redonda, com terminações em -us, -a, -um e -or.', ler: 'c sempre como "k"; v como "u" antigo, se quiser.', ordem: 'SOV',
    comecos: 'c:7 p:5 t:5 m:5 n:4 s:5 l:4 r:3 v:5 f:3 g:2 d:3 qu:3 pr:2 tr:2 cr:2 fl:2 cl:2 _:4',
    vogais: 'a:10 e:7 i:8 o:5 u:5 ae:1',
    fins: 'r:6 n:4 s:4 l:3 m:1',
    fecha: 0.24, tamanhos: [6, 42, 42, 10],
    finais: 'us:5 a:5 um:3 is:3 or:2 ex:1 ium:2 ara:1 ellus:1 ens:1', chanceFinal: 0.75,
    nomes: 'us:4 a:4 ius:3 ia:3 or:1 ix:1 ellus:1', lugares: 'um:3 ia:4 ona:1 entia:1 polis:1 ana:2',
  },
  {
    id: 'tupi', nome: 'Tupi', jeito: 'Leve e anasalada, com y, ã, mb, nd e paradinhas.', ler: "y é um \"i\" com a língua para trás; o apóstrofo é uma paradinha.", ordem: 'SOV',
    comecos: 'p:5 t:6 k:5 m:5 n:4 r:5 s:2 mb:4 nd:3 ng:2 j:3 w:3 x:3 _:7',
    vogais: "a:11 e:5 i:5 o:3 u:5 y:6 ã:3 õ:1 ĩ:0.4 ũ:0.4",
    fins: "':5 m:1 ng:1 r:2",
    fecha: 0.1, tamanhos: [8, 40, 40, 12],
    finais: 'ta:2 ra:3 ty:2 ba:2 ã:2 é:3 õ:1 ê:1', chanceFinal: 0.35,
    nomes: 'a:2 é:3 y:2 ã:3 ra:2 ti:1 ema:1', lugares: 'tyba:3 ndaba:2 pora:2 ty:3 guá:2 quara:1',
    troca: [[/''+/g, "'"]],
  },
  {
    id: 'japonesa', nome: 'Japonesa', jeito: 'Sílabas abertas e ritmadas, com sh, ts, ky e o n no fim.', ler: 'h sempre soprado; r fraco, como em "caro".', ordem: 'SOV',
    comecos: 'k:10 s:6 t:6 n:5 h:4 m:4 y:3 r:4 w:2 g:3 z:2 d:2 b:2 p:1 sh:5 ch:3 ts:3 ky:2 ry:2 _:6',
    vogais: 'a:10 i:7 u:6 e:4 o:8 ou:2 uu:1',
    fins: 'n:1', fecha: 0.18, tamanhos: [6, 40, 42, 12],
    finais: 'ko:2 ro:2 ki:2 mi:1 shi:2 to:1', chanceFinal: 0.2,
    nomes: 'ko:3 ro:3 ki:2 mi:3 ta:2 shi:2 to:1 na:2', lugares: 'yama:3 kawa:2 mura:2 saki:2 hara:2 do:1',
    dobra: ['k', 't', 's'],
    troca: [[/ts[aieo]/g, 'tsu'], [/si/g, 'shi'], [/ti/g, 'chi'], [/tu/g, 'tsu'], [/(^|[^csk])hu/g, '$1fu'], [/zi|di/g, 'ji'], [/du/g, 'zu'], [/w[iueo]/g, 'wa'], [/y[ie]/g, 'yu'], [/(ky|ry)[ie]/g, '$1o']],
  },
  {
    id: 'egipcia', nome: 'Egípcia', jeito: 'Antiga e solene, com kh, mn, nf e terminações em -et e -en.', ler: 'kh como "rr" raspado; h sempre soprado.', ordem: 'VSO',
    comecos: "m:8 n:7 r:5 h:5 kh:6 s:4 sh:3 t:5 p:3 b:2 d:2 f:4 w:4 k:2 dj:2 nf:2 mn:2 _:7",
    vogais: 'a:10 e:10 u:4 i:3',
    fins: 'm:5 n:6 t:5 f:3 r:4 s:3 kh:3 b:1 p:1',
    fecha: 0.55, tamanhos: [16, 52, 27, 5],
    finais: 'et:5 en:3 ef:2 kha:2 ut:2 is:1 ep:1', chanceFinal: 0.4,
    nomes: 'et:3 en:2 ef:2 khet:2 nakht:1 mesu:2 ti:2', lugares: 'ipet:2 waset:1 unu:2 het:2 nefu:1 abu:2',
  },
  {
    id: 'finlandesa', nome: 'Finlandesa', jeito: 'Vogais dobradas, kk e tt, e vogais que combinam entre si.', ler: 'ä como "é" aberto; ö como "eu" francês; vogais dobradas são longas.', ordem: 'SVO',
    comecos: 'k:9 t:6 p:5 s:6 n:4 m:5 l:5 r:3 v:4 h:4 j:3 _:6',
    vogais: 'a:8 o:5 u:4 e:6 i:8 aa:3 oo:1 uu:2 ä:4 ö:2 y:3 ää:2 ei:2 ie:2 uo:2 yö:2 ai:2',
    fins: 'n:8 s:4 l:3 r:2 t:1', fecha: 0.22, tamanhos: [8, 42, 40, 10],
    finais: 'nen:5 la|lä:3 ka|kä:3 ri:1 in:2 sto|stö:1', chanceFinal: 0.45,
    nomes: 'o|ö:3 a|ä:3 nen:2 kki:2 ri:2 ja|jä:1', lugares: 'la|lä:4 järvi:2 niemi:2 koski:1 saari:1 ranta:1',
    harmonia: [['a', 'o', 'u', 'aa', 'oo', 'uu', 'uo', 'ai'], ['ä', 'ö', 'y', 'ää', 'yö']],
    dobra: ['k', 't', 'p', 'l', 'n', 's'],
  },
  {
    id: 'eslava', nome: 'Eslava', jeito: 'Cheia de chiados: zh, ch, sh, vl, e nomes em -ov, -ka e -slav.', ler: 'zh como "j" de "já"; ch como "tch"; y como um "i" fundo.', ordem: 'SVO',
    comecos: 'b:4 v:5 g:3 d:4 zh:5 z:3 k:4 l:3 m:4 n:4 p:4 r:3 s:4 t:3 ch:5 sh:4 shch:2 vl:4 vr:2 br:3 dr:3 sv:3 st:3 sl:3 zv:2 pr:3 kr:3 gn:2 _:2',
    vogais: 'a:8 o:9 e:6 i:6 u:4 y:4 ia:2 iu:1',
    fins: 'v:5 r:4 n:4 l:3 k:4 t:2 sh:2 ch:3 s:2 zh:1 st:2',
    fecha: 0.45, tamanhos: [14, 50, 31, 5],
    finais: 'ov:4 ka:4 ich:2 ina:2 ko:2 ek:2 sk:2 ny:1', chanceFinal: 0.4,
    nomes: 'slav:3 mir:3 ko:2 a:3 ka:3 ich:2 an:2', lugares: 'ov:4 grad:3 sk:4 ice:2 ovo:2 ets:1',
  },
  {
    id: 'quechua', nome: 'Quíchua', jeito: "Só a, i e u, com q, ll, ñ e estalos como k' e ch'.", ler: "q como um \"k\" fundo; ll como \"lh\"; o apóstrofo é um estalo.", ordem: 'SOV',
    comecos: "p:5 t:4 k:5 q:7 ch:6 ll:5 ñ:4 r:3 s:4 m:4 n:3 w:5 y:3 h:3 k':3 ch':3 p':2 t':2 qh:2 _:3",
    vogais: 'a:13 i:7 u:6', fins: 'n:6 y:5 q:4 s:3 r:3 k:2 ch:2 m:1',
    fecha: 0.32, tamanhos: [6, 50, 36, 8],
    finais: 'qa:3 chi:2 pa:3 sqa:2 ni:2 wa:3 ay:2', chanceFinal: 0.4,
    nomes: 'a:2 i:2 ay:3 qa:2 ni:1 wa:2 u:1', lugares: 'pampa:2 marka:3 qucha:2 pata:3 urqu:1',
  },
  {
    id: 'ioruba', nome: 'Iorubá', jeito: 'Tons e sílabas abertas: gb, ṣ, ọ e ẹ, com acentos que cantam.', ler: 'ṣ como "ch"; ọ e ẹ abertos (ó, é); o acento marca o tom; gb se diz junto.', ordem: 'SVO',
    comecos: 'b:5 d:4 f:4 g:3 gb:6 h:1 j:4 k:5 l:5 m:4 n:2 kp:2 r:4 s:3 ṣ:6 t:4 w:3 y:3 _:7',
    vogais: 'a:8 e:3 i:5 o:4 u:3 ọ:7 ẹ:5 á:3 é:2 í:2 ó:2 ú:1 à:2 ọ́:2 ẹ́:1 ò:1',
    fins: 'n:1', fecha: 0.12, tamanhos: [10, 50, 34, 6],
    finais: 'lá:2 mi:2 ọ:2 jú:1 dé:2 yẹ:1 nkẹ:1', chanceFinal: 0.2,
    nomes: 'dé:3 mi:2 lá:2 yọ:2 ọlá:1 ṣẹ:1 jú:1', lugares: 'tẹ:2 kọ:2 ilé:1 pọn:2 rin:2 gbó:2',
  },
  {
    id: 'suaili', nome: 'Suaíli', jeito: 'Fluida e de sílabas abertas, com mw, nd, ny e começos como ki- e ma-.', ler: 'j como "dj"; ny como "nh"; ng\' como o "ng" de "sing".', ordem: 'SVO',
    comecos: 'b:3 d:2 f:2 g:2 h:4 j:3 k:8 l:4 m:6 n:3 p:2 r:2 s:4 t:4 w:3 y:2 z:4 ch:3 sh:3 mb:5 nd:4 ng:3 nj:2 nz:2 mw:4 kw:3 ny:5 _:3',
    vogais: 'a:14 i:8 u:6 e:4 o:4', fins: '', fecha: 0,
    tamanhos: [1, 38, 46, 15],
    finais: 'i:2 a:3 u:2 ani:2 ika:1', chanceFinal: 0.15,
    nomes: 'a:4 i:3 u:1 ani:2 iri:1', lugares: 'ni:4 mbe:2 anga:2 uni:2 ondo:1',
  },
  {
    id: 'georgiana', nome: 'Georgiana', jeito: 'Encontros ousados de consoantes (gv, mts, tkv) e quase tudo termina em -i.', ler: 'gh como "r" raspado; q como um "k" fundo; ts e dz juntos.', ordem: 'SOV',
    comecos: 'g:4 k:4 t:3 d:3 b:3 m:4 n:3 r:3 s:3 z:3 sh:3 ch:3 ts:4 dz:3 kh:4 gh:3 q:2 l:3 v:4 gv:4 br:3 mts:4 tkv:2 mgl:1 shv:2 khv:2 dzv:1 ts\':2 _:4',
    vogais: 'a:10 i:6 e:6 o:5 u:4',
    fins: 'r:6 l:5 n:4 s:2 t:2 rd:2 rt:2 sh:2 k:2',
    fecha: 0.4, tamanhos: [10, 50, 34, 6],
    finais: 'i:10 eli:3 uri:2 ani:2 ari:2 ia:2', chanceFinal: 0.85,
    nomes: 'i:3 o:3 a:3 an:2 za:1 uka:2', lugares: 'eti:4 isi:3 ubani:2 tsqaro:1 ori:2',
  },
  {
    id: 'sanscrita', nome: 'Sânscrita', jeito: 'Solene, com bh, dh, kh, vogais longas e -am, -a, -ya.', ler: 'h depois da consoante é um sopro (bh, dh); ā, ī, ū são longas.', ordem: 'SOV',
    comecos: 'k:6 kh:3 g:4 gh:2 ch:3 j:4 t:4 th:2 d:4 dh:5 n:5 p:4 ph:2 b:2 bh:6 m:6 y:3 r:5 l:2 v:6 sh:4 s:4 h:3 pr:4 kr:2 tr:2 dr:2 shr:3 sv:3 dhr:1 _:5',
    vogais: 'a:16 i:6 u:5 e:3 o:2 ā:6 ī:3 ū:1 ai:1',
    fins: 'n:6 r:6 m:3 t:3 sh:2', fecha: 0.28, tamanhos: [8, 42, 40, 10],
    finais: 'a:4 am:4 ā:3 ya:3 ti:2 ika:2 endra:2 as:2', chanceFinal: 0.55,
    nomes: 'a:3 ā:3 ya:2 endra:2 ika:2 esh:2 ī:2', lugares: 'pura:3 nagara:2 vana:3 giri:2 dvīpa:1',
  },
  {
    id: 'havaiana', nome: 'Havaiana', jeito: 'Só p, k, h, l, m, n, w e a paradinha ʻ: muita vogal.', ler: 'ʻ é uma paradinha na garganta; w entre "u" e "v"; ā é longa.', ordem: 'VSO',
    comecos: 'p:3 k:7 h:5 l:6 m:4 n:4 w:3 ʻ:5 _:6',
    vogais: 'a:14 e:5 i:6 o:6 u:5 ā:2 ai:2 au:2 ei:1', fins: '', fecha: 0,
    tamanhos: [2, 30, 45, 23], hiato: true,
    finais: 'a:2 na:2 ui:2 ea:1 ani:2 hoa:1', chanceFinal: 0.15,
    nomes: 'ani:3 ea:2 oa:2 ua:2 i:2 na:2', lugares: 'wai:3 kai:3 lani:2 puna:1 moku:2 hale:1',
    troca: [[/^ʻʻ/, 'ʻ'], [/([aeiou])\1\1+/g, '$1$1']],
  },
  {
    id: 'nahuatl', nome: 'Náuatle', jeito: 'Com tl, tz e x, e finais em -tl, -li e -tzin.', ler: 'x como "ch"; tl num som só; z como "s"; hu como "u" de "uau".', ordem: 'VSO',
    comecos: 't:6 c:4 qu:3 p:4 m:6 n:4 x:6 ch:5 tz:5 tl:5 y:3 hu:5 cu:2 _:6',
    vogais: 'a:10 e:6 i:7 o:6',
    fins: 'n:4 l:3 c:3 z:3 x:2 uh:2', fecha: 0.32, tamanhos: [6, 44, 40, 10],
    finais: 'tl:6 tli:4 li:3 tzin:2 co:2 pan:2 in:1', chanceFinal: 0.62,
    nomes: 'tzin:3 tl:2 li:2 oc:1 a:2 otl:2 itl:1', lugares: 'pan:4 tlan:4 co:3 tepec:2 can:2',
    troca: [[/c([ei])/g, 'qu$1'], [/qu([ao])/g, 'c$1'], [/uhu/g, 'uh'], [/tltl|tlt/g, 'tl']],
  },
  {
    id: 'basca', nome: 'Basca', jeito: 'Diferente de tudo: tx, tz, ts, rr e muitos k, com finais em -a e -ak.', ler: 'tx como "tch"; z como "s"; x como "ch"; h suave.', ordem: 'SOV',
    comecos: 'b:5 d:3 g:5 k:5 t:3 p:2 m:3 n:2 l:4 s:2 z:6 x:3 tx:6 tz:3 ts:2 h:5 j:1 br:2 gr:2 _:8',
    vogais: 'a:9 e:8 i:6 o:5 u:5 ai:2 ei:2',
    fins: 'n:6 r:6 z:4 s:2 k:4 l:2 rr:3 tz:2', fecha: 0.38, tamanhos: [12, 44, 36, 8],
    finais: 'a:5 ak:3 ko:2 aga:2 zu:1 rri:2 ur:1', chanceFinal: 0.45,
    nomes: 'a:3 xo:1 ko:2 ne:2 tz:1 ai:2 er:2', lugares: 'aga:3 eta:3 barri:2 gorri:1 ondo:2 aran:1',
  },
  {
    id: 'turca', nome: 'Turca', jeito: 'Vogais que combinam entre si, com ç, ş, ğ e finais em -lik e -ci.', ler: 'ç como "tch"; ş como "ch"; ğ quase mudo; ı como um "i" fundo; c como "dj".', ordem: 'SOV',
    comecos: 'b:5 c:3 ç:5 d:5 g:4 h:3 k:6 m:5 n:3 r:2 s:4 ş:4 t:5 y:5 z:2 v:2 l:2 _:5',
    vogais: 'a:10 ı:6 o:3 u:4 e:9 i:6 ö:3 ü:4',
    fins: 'r:8 n:6 l:4 k:5 z:4 ş:3 t:2 m:3 ğ:3 y:2', fecha: 0.48, tamanhos: [18, 50, 28, 4],
    finais: 'lık|lik:4 cı|ci:3 ar|er:3 ım|im:2 an|en:2', chanceFinal: 0.35,
    nomes: 'an|en:3 ay|ey:3 ur|ür:2 ım|im:2 a|e:2', lugares: 'köy:2 dağ:3 su:2 kale:2 lar|ler:2 ova:1',
    harmonia: [['a', 'ı', 'o', 'u'], ['e', 'i', 'ö', 'ü']],
  },
  {
    id: 'grega', nome: 'Grega antiga', jeito: 'Filosófica, com ph, th, kh, ps e finais em -os, -on, -ia e -eus.', ler: 'ph como "f"; kh como "rr" raspado; y como "u" francês.', ordem: 'SVO',
    comecos: 'p:5 t:5 k:5 b:2 d:4 g:3 m:5 n:4 l:4 r:3 s:4 th:6 ph:5 kh:4 ps:3 x:2 z:2 pr:3 tr:2 kr:3 kl:2 st:2 phl:1 _:7',
    vogais: 'a:8 e:8 i:6 o:9 u:1 y:4 ai:3 ei:3 oi:2 eu:3 ou:2',
    fins: 'n:6 s:5 r:4 l:3 x:1', fecha: 0.22, tamanhos: [4, 36, 46, 14],
    finais: 'os:6 on:3 es:3 ia:3 eus:2 andra:1 ike:2 as:2 e:2', chanceFinal: 0.72,
    nomes: 'os:4 es:2 eus:2 ia:3 andros:1 ine:2 on:2', lugares: 'polis:4 ia:3 os:3 nesos:2 ene:1',
  },
];

export const inspiracao = (id: string): Inspiracao | undefined => INSPIRACOES.find((i) => i.id === id);
