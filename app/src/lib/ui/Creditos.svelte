<script lang="ts">
  // Quem fez a arte e as fontes que vêm no programa, com a licença de cada uma.
  import creditos from '../../assets/acervo/creditos.json';
  const licencas = import.meta.glob<string>('../../../node_modules/@fontsource/*/LICENSE', { query: '?raw', import: 'default' });
  const NOMES: Record<string, string> = { ph: 'Poly Haven', wm: 'Wikimedia Commons', met: 'The Met', ocal: 'Openclipart' };
  let fontes = $state<{ nome: string; dono: string }[]>([]);
  let ofl = $state('');
  async function abrir() {
    if (fontes.length) return;
    const todas = await Promise.all(Object.entries(licencas).map(async ([k, ler]) => [k.split('/').at(-2)!, await ler()] as const));
    fontes = todas.map(([id, t]) => ({ nome: id.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join(' '), dono: t.split(/\r?\n\r?\n/)[0].replace(/\s+/g, ' ') }));
    ofl = todas[0]?.[1].split(/\r?\n/).slice(1).join('\n').trim() ?? '';
  }
</script>

<details ontoggle={(e) => { if (e.currentTarget.open) void abrir(); }}>
  <summary>Créditos da arte e das fontes</summary>
  <h3>Papéis, molduras e gravuras</h3>
  <ul>{#each creditos as c (c.id)}<li>{c.titulo}{c.autor ? `, ${c.autor}` : ''}{c.ano ? ` (${c.ano})` : ''}. {NOMES[c.id.split('-')[0]] ?? ''}, {c.licenca}.</li>{/each}</ul>
  <h3>Fontes (SIL Open Font License 1.1)</h3>
  <ul>{#each fontes as f (f.nome)}<li>{f.nome}. {f.dono}</li>{/each}</ul>
  {#if ofl}<pre>{ofl}</pre>{/if}
</details>

<style>
  summary { cursor: pointer; font-size: 13px; color: var(--sage); }
  h3 { margin: 14px 0 4px; font-size: 13px; font-weight: 600; }
  ul { margin: 0; padding-left: 18px; font-size: 12px; line-height: 1.5; color: var(--muted); overflow-wrap: anywhere; }
  pre { max-height: 220px; overflow: auto; padding: 10px; border: 1px solid var(--borda); border-radius: var(--raio-p); font-size: 11px; white-space: pre-wrap; color: var(--muted); }
</style>
