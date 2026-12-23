// A rival's portrait, on the matching and the versus screen: a troop's face, always the same one for the
// same name.

import { figureSvg, fillFigures } from '../../atlasFigure';
import { UNIT_KEYS } from '../../../sim/rules';
import { Face } from '../ui/Face';
import { RivalNames } from './RivalNames';

export class RivalFace extends Face {
  rival(name: string, frame: number): this {
    this.inner.innerHTML = figureSvg(`${UNIT_KEYS[RivalNames.id(name) % UNIT_KEYS.length]!}_red`);
    fillFigures(this.inner);
    return this.framed(frame);
  }
}
