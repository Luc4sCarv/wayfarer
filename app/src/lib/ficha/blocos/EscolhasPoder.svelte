<script lang="ts">
  // O que um poder ou habilidade pede para escolher (arma do Foco em Arma, magia, perícia do parceiro...).
  import { carregarMagias, catalogo } from '../../conteudo';
  import type { Escolha } from '../../regras/poderesConta';
  import { ATRIBUTOS, NOME_ATRIBUTO, type Derivados, type Ficha } from '../../regras/tipos';
  import { semAcento } from '../../regras/formato';
  import { sufixoLivro } from '../../livros/mostrar';

  interface Props {
    ficha: Ficha;
    d: Derivados;
    mudar: <T>(fn: (f: Ficha) => T) => T;
  }
  let { ficha, d, mudar }: Props = $props();

  const NOME_PROF_ESCOLHA: Record<string, string> = {
    armas_marciais: 'Armas marciais', armas_marciais_distancia: 'Armas marciais à distância', armas_de_fogo: 'Armas de fogo', armaduras_pesadas: 'Armaduras pesadas', escudos: 'Escudos', armas_exoticas: 'Armas exóticas',
  };
  const porNome = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'pt-BR');

  // as listas de magias e escolas só existem com o catálogo delas carregado
  let comMagias = $state(false);
  void carregarMagias().then(() => (comMagias = true));

  const daEscola = (m: { escola: string; tradicao: string }, e: Escolha) =>
    (!e.escolas || e.escolas.some((x) => semAcento(x) === semAcento(m.escola))) && (!e.tradicao || m.tradicao === e.tradicao || m.tradicao === 'universal');

  // com o livro à risca, o poder sem o pré-requisito aparece mas não se marca
  const livro = $derived(ficha.livroARisca !== false);

  function opcoes(e: Escolha, _carregadas = comMagias): { id: string; nome: string; travada?: boolean }[] {
    // o que falta por livro desligado só fica na escolha que já o tem
    const vale = (x: { id: string; faltando?: unknown }) => !x.faltando || x.id === e.valor;
    const comSigla = <T extends { nome: string; fonte?: { livro: string } }>(x: T) => ({ ...x, nome: x.nome + sufixoLivro(x) });
    const armas = () => Object.values(catalogo.armas).filter(vale).sort(porNome).map(comSigla);
    switch (e.de) {
      case 'pericia':
        return catalogo.pericias.filter((p) => (!e.entre || e.entre.includes(p.id)) && !e.exceto?.includes(p.id));
      case 'atributo':
        return ATRIBUTOS.filter((a) => !e.entre || e.entre.includes(a)).map((a) => ({ id: a, nome: NOME_ATRIBUTO[a] }));
      case 'poder':
        return (e.opcoes ?? []).map((o) => ({ id: o.valor, nome: o.rotulo + sufixoLivro(o) + (o.falta?.length ? ` (falta: ${o.falta.join('; ')})` : ''), travada: livro && !!o.falta?.length && o.valor !== e.valor }));
      case 'opcao':
        return (e.opcoes ?? []).map((o) => ({ id: o.valor, nome: o.rotulo }));
      case 'escola':
        return [...new Set(Object.values(catalogo.magias).filter(vale).map((m) => m.escola))].sort((a, b) => a.localeCompare(b, 'pt-BR')).map((x) => ({ id: x, nome: x }));
      case 'poder_tormenta':
        return Object.values(catalogo.poderes).filter((p) => vale(p) && p.categoria === 'tormenta').sort(porNome).map(comSigla);
      case 'arma':
        return armas().filter((a) => !e.entre || e.entre.includes(a.id));
      case 'arma_mao':
        return armas().filter((a) => a.alcance_tipo !== 'distancia');
      case 'magia1':
        return Object.values(catalogo.magias).filter((m) => vale(m) && m.circulo === 1 && daEscola(m, e)).sort(porNome).map(comSigla);
      // magia a aprender de qualquer círculo que já se lança (Aspectos, Segredos da Natureza)
      case 'magia_nova':
        return Object.values(catalogo.magias).filter((m) => vale(m) && m.circulo <= d.magiasInfo.circuloMax && daEscola(m, e)).sort(porNome).map(comSigla);
      case 'magia':
        return d.magias;
      case 'proficiencia':
        // armas exóticas só para quem já usa as marciais
        return Object.entries(NOME_PROF_ESCOLHA)
          .filter(([id]) => (e.entre ? e.entre.includes(id) : id !== 'armas_marciais_distancia') && (id !== 'armas_exoticas' || d.proficiencias.includes('Armas marciais')))
          .map(([id, nome]) => ({ id, nome }));
      case 'habilidade_racial':
        return Object.values(catalogo.racas)
          .filter((r) => !r.faltando && r.id !== ficha.racaId)
          .flatMap((r) => r.habilidades.filter((h) => !h.efeitos?.some((x) => x.tipo === 'escolha')).map((h) => ({ id: `${r.id}:${h.id}`, nome: `${r.nome}${sufixoLivro(r)}: ${h.nome}` })))
          .filter((o) => ['anao', 'dahllan', 'elfo', 'goblin', 'hynne', 'kliren', 'minotauro', 'qareen', 'sereia-tritao'].includes(o.id.split(':')[0]));
      default:
        return [];
    }
  }

  function escolher(e: Escolha, valor: string) {
    mudar((f) => {
      const todas = { ...f.escolhasPoder };
      const lista = [...(todas[e.chave] ?? [])];
      for (let i = 0; i <= e.indice; i++) lista[i] ??= '';
      lista[e.indice] = valor;
      if (lista.some(Boolean)) todas[e.chave] = lista;
      else delete todas[e.chave];
      if (Object.keys(todas).length) f.escolhasPoder = todas;
      else delete f.escolhasPoder;
    });
  }
</script>

{#if d.poderes.escolhas.length}
  <fieldset class="escolhas-poder" data-testid="escolhas-poder">
    <legend>Escolhas dos poderes</legend>
    {#each d.poderes.escolhas as e (`${e.chave}#${e.indice}`)}
      <label class:falta={!e.valor}>
        <span>{e.fonte}: {e.rotulo}</span>
        <select aria-label="{e.fonte}: {e.rotulo}" value={e.valor} onchange={(ev) => escolher(e, ev.currentTarget.value)}>
          <option value="">(escolher)</option>
          {#each opcoes(e, comMagias) as o (o.id)}<option value={o.id} disabled={o.travada}>{o.nome}</option>{/each}
        </select>
      </label>
    {/each}
  </fieldset>
{/if}

<style>
  .escolhas-poder { display: flex; flex-direction: column; gap: 3px; margin: 0 0 6px; padding: 4px 8px 6px; border: 1px solid var(--f-linha); border-radius: var(--f-raio); min-width: 0; }
  legend { font-size: 11px; letter-spacing: 0.06em; text-transform: uppercase; color: var(--f-muted); padding: 0 4px; }
  label { display: flex; flex-direction: row; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 2px 8px; font-size: 12.5px; margin: 0; }
  label.falta span { color: var(--f-aviso); }
  select { max-width: 100%; min-width: 0; }
</style>
