export interface Fonte {
  id: string;
  nome: string;
  familia: string;
}
export const FONTES: readonly Fonte[] = [
  { id: 'livro', nome: 'Livro (Lora)', familia: "'Lora', serif" },
  { id: 'classica', nome: 'Clássica (EB Garamond)', familia: "'WF EB Garamond', serif" },
  { id: 'antiga', nome: 'Impressa antiga (IM Fell)', familia: "'WF IM Fell', serif" },
  { id: 'medieval', nome: 'Medieval (Almendra)', familia: "'WF Almendra', serif" },
  { id: 'gotica', nome: 'Gótica (Unifraktur)', familia: "'WF Unifraktur', serif" },
  { id: 'pirata', nome: 'Gótica pesada (Pirata One)', familia: "'WF Pirata', serif" },
  { id: 'uncial', nome: 'Uncial (Uncial Antiqua)', familia: "'WF Uncial', serif" },
  { id: 'talhada', nome: 'Talhada (MedievalSharp)', familia: "'WF MedievalSharp', serif" },
  { id: 'nobre', nome: 'Nobre (Cinzel Decorative)', familia: "'WF Cinzel', serif" },
  { id: 'mao', nome: 'Escrita à mão (Caveat)', familia: "'WF Caveat', cursive" },
  { id: 'pena', nome: 'Pena (Pinyon Script)', familia: "'WF Pinyon', cursive" },
  { id: 'maquina', nome: 'Máquina de escrever (Courier Prime)', familia: "'WF Courier', monospace" },
  { id: 'cartaz', nome: 'Cartaz (Rye)', familia: "'WF Rye', serif" },
  { id: 'simples', nome: 'Simples (Inter)', familia: "'Inter', sans-serif" },
];
