// The one road from the player's build into a match: every open system adds its part to a draft,
// and what comes out goes into the match's config beside the seed (matchLaunch.ts). The sim gets
// numbers and never learns what they come from. Where the build does not count (the tutorial, the
// daily challenge, online), and with the meta game off, it is the empty object whatever the save
// holds: the match is then the one it always was, field by field.

import type { Save } from '../../save';
import { LoadoutDraft, type MetaSide } from './loadoutDraft';
import type { MetaGate } from './metaGate';
import { usesLoadout, type MetaMode } from './metaMode';
import type { MetaRegistry } from './metaRegistry';

export class Loadout {
  constructor(private readonly gate: MetaGate, private readonly registry: MetaRegistry) {}

  /** The player's side in `mode`. Of any save: a panel shows what an upgrade would bring by
   *  compiling a copy with the upgrade in it. */
  compile(save: Save, mode: MetaMode): MetaSide {
    if (!this.gate.on || !usesLoadout(mode)) return {};
    const draft = new LoadoutDraft();
    this.registry.contribute(save, draft, mode);
    return draft.side();
  }
}
