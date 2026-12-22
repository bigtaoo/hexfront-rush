// Every meta system's de words, as one chunk (MetaLang.ts fetches it). The glob finds each system's
// lang/de.ts by itself, so a new system adds its words without touching a shared list.
import { merge } from '../metaTable';

export default merge(import.meta.glob<{ default: Record<string, string> }>('../../*/lang/de.ts', { eager: true }));
