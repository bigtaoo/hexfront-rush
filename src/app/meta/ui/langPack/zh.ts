// Every meta system's zh words, as one chunk (MetaLang.ts fetches it). The glob finds each system's
// lang/zh.ts by itself, so a new system adds its words without touching a shared list.
export default import.meta.glob<{ default: Record<string, string> }>('../../*/lang/zh.ts', { eager: true });
