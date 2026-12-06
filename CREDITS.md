# Credits

Everything in this program that Talking Pixels Studios did not make from nothing, and where it came from.

## Fonts

| File | Font | Licence | Source |
|---|---|---|---|
| `assets/fonts/space-grotesk-500.ttf`, `space-grotesk-700.ttf` | Space Grotesk, by Florian Karsten | SIL Open Font License 1.1 (`assets/fonts/space-grotesk-LICENSE.txt`) | Copied from Talking Pixels Studio, which copied them from the Platform repo (`public/fonts/`) |
| `assets/fonts/manrope-variable.ttf` | Manrope, by Mikhail Sharanda | SIL Open Font License 1.1 (`assets/fonts/manrope-LICENSE.txt`) | The same |

Both licence files ship inside the program, next to the fonts.

## Art

| File | What | Source |
|---|---|---|
| `assets/icon.png` | The program's icon | Copied from Talking Pixels Studio (`build-resources/icon.png`), drawn there from the Talking Pixels logo mark. Ours. |
| Pixel Helper's faces | The eight small faces | Drawn in code (`src/renderer/ui.tsx`), the same pixel grids the Platform uses (`lib/helper/appearance.ts`). Ours. |

## Icons

The small line icons on buttons and in the dock are from Lucide (`lucide-react`), ISC License.

## Code

| Part | Source |
|---|---|
| `src/main/signin.ts` | Talking Pixels' own sign-in for desktop apps, copied from Talking Pixels Studio (which copied it from RealmGuard), with this program's own client in place of Studio's. |
| `style/`, `scripts/build-style.mjs`, `src/renderer/studio.css`, `src/renderer/style.generated.css` | The shared style file and the Studio look, copied from Talking Pixels Studio (originally the Platform repo's `style/` and `app/studio.css`). |
| Electron, React, esbuild, electron-builder, TypeScript | Open-source packages under their own licences, listed in `package-lock.json`. Electron's licence files ship with the program. |
