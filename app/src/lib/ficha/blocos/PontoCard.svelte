<script lang="ts">
  import Heart from 'lucide-svelte/icons/heart';
  import Sparkles from 'lucide-svelte/icons/sparkles';
  import { limitarPm, limitarPv } from '../../regras/pontos';
  import { usarFicha } from '../contexto';
  import { num } from '../util';

  let { tipo }: { tipo: 'pv' | 'pm' } = $props();
  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const contas = $derived(c.contas);
  const p = $derived(c.pts[tipo]);
  const estado = $derived(c.estadoPv);
  const f = $derived(p.max > 0 ? Math.min(1, Math.max(0, p.atual / p.max)) : 0);
  const nivel = $derived(tipo === 'pv' ? (f < 0.25 ? 'critico' : f < 0.5 ? 'medio' : '') : '');
  // quantidade digitada ao lado dos botões Dano/Cura (PV) e Gastar/Recuperar (PM)
  let qtd = $state(1);
  const qtdDe = (e: Event) => Math.max(0, Math.trunc(num(e)));
  function aplicar(sentido: 1 | -1) {
    if (qtd > 0) c.passo(tipo, sentido, qtd);
  }
  function digitarAtual(e: Event) {
    const v = num(e);
    if (tipo === 'pv') ficha.pvAtual = limitarPv(v, p.max);
    else ficha.pmAtual = limitarPm(v, p.max);
  }
  function digitarTemp(e: Event) {
    const v = Math.max(0, Math.trunc(num(e)));
    if (tipo === 'pv') ficha.pvTemp = v;
    else ficha.pmTemp = v;
  }
</script>

<section class="ponto {tipo}" aria-label={p.nome}>
  <div class="ponto-t">
    <h2 class="rot-t" data-conta={p.conta}>{#if tipo === 'pv'}<Heart size={13} aria-hidden="true" />{:else}<Sparkles size={13} aria-hidden="true" />{/if}{p.nome}</h2>
    {#if tipo === 'pv' && estado !== 'normal'}<span class="estado" class:morto={estado === 'morto'}>{estado}</span>{/if}
    <span class="sp"></span>
    {#if p.atual < p.max}
      <button type="button" class="mini" onclick={() => (tipo === 'pv' ? (ficha.pvAtual = null) : (ficha.pmAtual = null))} title="Voltar ao máximo">cheio</button>
    {/if}
  </div>
  <div class="vals">
    <label class="vcx"><input class="atual" type="number" aria-label="{p.nome} atuais" value={p.atual} onchange={digitarAtual} /><span class="rot">Atual</span></label>
    <span class="barra-sep" aria-hidden="true">/</span>
    <div class="vcx"><b class="maxv" data-conta={p.conta}>{p.max}</b><span class="rot">Máx.</span></div>
    <label class="vcx tmp" title="{p.sigla} temporários: gastos primeiro"><input class="atual" type="number" min="0" aria-label="{p.sigla} temporários" value={p.temp} onchange={digitarTemp} /><span class="rot">Temp.</span></label>
  </div>
  <div class="acoes">
    <input class="qtd" type="number" min="0" aria-label="Quantidade de {p.sigla}" value={qtd} oninput={(e) => (qtd = qtdDe(e))} onkeydown={(e) => e.key === 'Enter' && aplicar(-1)} />
    <button type="button" class="neutro" onclick={() => aplicar(-1)}>{tipo === 'pv' ? 'Dano' : 'Gastar'}</button>
    <button type="button" class="destaque" onclick={() => aplicar(1)}>{tipo === 'pv' ? 'Cura' : 'Recuperar'}</button>
  </div>
  <div class="barra" aria-hidden="true"><i class={nivel} style="transform: scaleX({f})"></i></div>
  {#if contas}<small class="conta">{p.conta}</small>{/if}
</section>
