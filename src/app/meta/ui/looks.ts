// The style sheets every meta screen stands on, in their order: the small pieces, the parts made of
// them, the frame. Whoever draws meta pieces imports this before its own sheet, which may then
// change what these say (scripts/metaCss.mjs keeps the order in the built page).
import './kit.css';
import './parts.css';
import './shell.css';
