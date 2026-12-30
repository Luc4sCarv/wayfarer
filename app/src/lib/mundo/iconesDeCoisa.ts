import { BookOpen, FileText, Languages, LayoutDashboard, Map as IconeMapa, Waypoints, Workflow } from 'lucide-svelte';
import type { TipoCoisa } from './coisas';

/** o ícone de cada pasta pronta (as entradas têm o do tipo delas) */
export const ICONES_DE_COISA: Record<Exclude<TipoCoisa, 'entrada'>, typeof IconeMapa> = { mapa: IconeMapa, mural: LayoutDashboard, fluxo: Workflow, texto: BookOpen, documento: FileText, lingua: Languages, visao: Waypoints };
