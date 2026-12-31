<script lang="ts">
  import { classeBaseId, classesEmOrdem, temCaminhoArcanista } from '../regras/classes';
  import { capitalizar, nomeProf, profsDaClasse } from '../regras/criacao';
  import Cartoes from '../ui/Cartoes.svelte';
  import { usarAssist } from './contexto';
  import EscolhasDoPasso from './EscolhasDoPasso.svelte';

  const c = usarAssist();
  const cat = c.cat;
  const r = $derived(c.r);
  const classes = $derived(classesEmOrdem(Object.values(cat.classes).filter((x) => !x.faltando)));
  const classe = $derived(cat.classes[r.classeId]);
  const nomePericia = (id: string) => cat.pericias.find((p) => p.id === id)?.nome ?? id;
  const hab1 = $derived(classe ? (classe.progressao.find((l) => l.nivel === 1)?.habilidades ?? []).map((id) => classe.habilidades.find((h) => h.id === id)).filter((h) => !!h) : []);
  const fixas = $derived(classe ? classe.pericias.fixas.map((f) => (typeof f === 'string' ? nomePericia(f) : f.ou.map(nomePericia).join(' ou '))) : []);
  const cartoes = $derived(classes.map((x) => ({ id: x.id, nome: x.nome, livro: x.fonte?.livro, resumo: x.descricao, detalhes: `PV (pontos de vida) ${x.pv.inicial} no 1º nível e +${x.pv.por_nivel} por nível; PM (pontos de mana) ${x.pm_por_nivel} por nível. Atributo-chave: ${x.atributo_chave}.` })));
  const con = $derived(c.an.d.atributos.con.total);
  // o texto de cada caminho sai da própria habilidade do livro, que os separa com "•"
  const blocos = $derived((classe?.habilidades.find((h) => h.id === 'caminho-do-arcanista')?.descricao ?? '').split('•').map((x) => x.trim()).filter(Boolean));
  const textoCaminho = (nome: string) => (blocos.find((b) => b.toLowerCase().startsWith(nome)) ?? '').slice(nome.length + 1).trim();
  const CAMINHOS = [{ id: 'mago', atributo: 'Inteligência' }, { id: 'bruxo', atributo: 'Inteligência' }, { id: 'feiticeiro', atributo: 'Carisma' }] as const;
</script>

<section class="passo">
  <h2>Classe</h2>
  <p class="mut">A classe é a profissão do aventureiro. Define PV, PM, perícias e proficiências.</p>
  <Cartoes itens={cartoes} rotulo="Classes" marcados={[r.classeId]} onescolher={(id) => c.alterar((q) => (q.classeId = id))} />

  {#if classe}
    <div class="detalhe">
      <p><b>{classe.nome}</b>{#if classe.variante_de} · Variante de {cat.classes[classeBaseId(classe)]?.nome}{/if}</p>
      <dl class="fatos">
        <div><dt>Atributo-chave</dt><dd>{classe.atributo_chave}</dd></div>
        <div><dt>PV no 1º nível</dt><dd>{Math.max(1, classe.pv.inicial + con)} <small class="mut">({classe.pv.inicial} + Con {con >= 0 ? `+${con}` : con})</small></dd></div>
        <div><dt>PV por nível</dt><dd>+{classe.pv.por_nivel} <small class="mut">+ Con</small></dd></div>
        <div><dt>PM por nível</dt><dd>{classe.pm_por_nivel}{#if classe.magias && !classe.magias.simuladas} <small class="mut">+ atributo-chave de magia</small>{/if}</dd></div>
        <div class="larga"><dt>Perícias treinadas</dt><dd>{fixas.join(', ')}, mais {classe.pericias.escolha.quantidade} à sua escolha (passo Perícias)</dd></div>
        <div class="larga"><dt>Proficiências</dt><dd>{profsDaClasse(classe.id, cat).map(nomeProf).join(', ') || '—'}</dd></div>
      </dl>
    </div>
    {#if temCaminhoArcanista(classe)}
      <h3>Caminho do arcanista</h3>
      <p class="mut">{blocos[0]}</p>
      <div class="caminhos" role="radiogroup" aria-label="Caminho do arcanista">
        {#each CAMINHOS as cm (cm.id)}
          <label class="caminho" class:on={r.caminhoArcanista === cm.id}>
            <input type="radio" name="caminho" checked={r.caminhoArcanista === cm.id} onchange={() => c.alterar((q) => (q.caminhoArcanista = cm.id))} />
            <span><b>{capitalizar(cm.id)}</b> <small class="mut">{cm.atributo}</small><span class="caminho-txt">{textoCaminho(cm.id)}</span></span>
          </label>
        {/each}
      </div>
    {/if}
    <EscolhasDoPasso passo="classe" titulo="Escolhas das habilidades de classe" />
    <h3>Habilidades do 1º nível</h3>
    <ul class="habs">{#each hab1 as h (h.id)}<li><b>{h.nome}.</b> {h.descricao}</li>{/each}</ul>
  {/if}
</section>
