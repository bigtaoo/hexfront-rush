// Every meta system's pl words, as one chunk (MetaLang.ts fetches it). The glob finds each system's
// lang/pl.ts by itself, so a new system adds its words without touching a shared list.
import { merge } from '../metaTable';

export default merge(import.meta.glob<{ default: Record<string, string> }>('../../*/lang/pl.ts', { eager: true }));
