<script lang="ts">
  // Defesa = 10 + atributo (escolhível) + armadura + escudo + outros; mais a linha de armadura e escudo (penalidade).
  import Shield from 'lucide-svelte/icons/shield';
  import { definirDefesa } from '../../regras/ficha';
  import { ATRIBUTOS, NOME_ATRIBUTO, type AtributoId } from '../../regras/tipos';
  import { usarFicha } from '../contexto';
  import { num, sa } from '../util';

  const c = usarFicha();
  const ficha = $derived(c.ficha);
  const d = $derived(c.d);
  const contas = $derived(c.contas);
  const atributo = $derived<AtributoId>(ficha.atributoDefesa ?? 'des');
  const soma = $derived(ficha.defesaSomaAtributo !== false);
  const parcela = (rot: string) => d.defesa.parcelas.find((p) => p.rotulo === rot)?.valor ?? 0;
  // o que entrou mesmo na conta (armadura pesada tira a Destreza)
  const valAtr = $derived(d.defesaAtributo);
  const cortado = $derived(soma && valAtr !== d.atributos[atributo].total);
  const armadura = $derived(parcela('armadura'));
  const escudo = $derived(parcela('escudo'));
  // raça, poderes, condições e globais (o que não tem campo próprio aqui)
  const demais = $derived(d.defesa.total - 10 - valAtr - armadura - escudo - ficha.outrosDefesa);
  const ae = $derived(d.armaduraEscudo);
</script>

<section class="bloco defesa-w" aria-label="Defesa e armadura">
  <h2>Defesa</h2>
  <div class="def-linha" data-conta={d.defesa.texto}>
    <span class="dcx"><Shield size={15} /><b class="def-total">{d.defesa.total}</b></span>
    <span class="def-eq">
      <span class="def-t"><span class="rot">Base</span><b>10</b></span>
      <span class="def-op">+</span>
      <label class="def-t"><span class="rot">Atributo</span>
        <select aria-label="Atributo da Defesa" value={atributo} onchange={(e) => definirDefesa(ficha, e.currentTarget.value as AtributoId, soma)}>
          {#each ATRIBUTOS as a}<option value={a}>{a.toUpperCase()}</option>{/each}
        </select>
        <small class="mut">{sa(valAtr)}{cortado ? ' (armadura pesada)' : ''}</small>
      </label>
      <span class="def-op">+</span>
      <span class="def-t"><span class="rot">Armadura</span><b>{armadura}</b></span>
      <span class="def-op">+</span>
      <span class="def-t"><span class="rot">Escudo</span><b>{escudo}</b></span>
      <span class="def-op">+</span>
      <label class="def-t"><span class="rot">Outros</span><input type="number" step="1" aria-label="Outros bônus de Defesa" value={ficha.outrosDefesa} oninput={(e) => (ficha.outrosDefesa = Math.trunc(num(e)))} /></label>
      {#if demais !== 0}
        <span class="def-op">+</span>
        <span class="def-t" title="Raça, poderes, condições e modificador global"><span class="rot">Demais</span><b>{sa(demais)}</b></span>
      {/if}
    </span>
  </div>
  <label class="def-soma">Somar atributo à Defesa
    <select aria-label="Somar atributo à Defesa" value={soma ? 'sim' : 'nao'} onchange={(e) => definirDefesa(ficha, atributo, e.currentTarget.value === 'sim')}>
      <option value="sim">Sim</option>
      <option value="nao">Não</option>
    </select>
  </label>
  <p class="def-ae">
    Armadura: <b>{ae.armadura}</b>{ae.proficienteArmadura ? '' : ' (sem proficiência)'} · Escudo: <b>{ae.escudo}</b>{ae.proficienteEscudo ? '' : ' (sem proficiência)'} · Penalidade de armadura: <b>{ae.penalidade}</b>
  </p>
  {#if contas}<small class="conta">{d.defesa.texto} ({NOME_ATRIBUTO[atributo]})</small>{/if}
</section>
