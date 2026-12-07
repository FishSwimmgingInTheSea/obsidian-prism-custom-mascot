# Generic Desktop Pet Image Generation Prompts

Use these reusable prompts with any character reference image (anime, game, OC) to generate clean sprites ready for automatic extraction into Obsidian Prism.

## 1. HD Chibi Anime Style (3:4 Vertical Portrait — Recommended)

### Chinese
> 参考上传图片中的角色，将其重绘为可爱的 Q 版（2.5头身比例）全身桌面宠物立绘。严格保留参考图角色的核心特征，包括发型与发色、瞳色与神态、服装款式、配饰细节及整体配色。自然可爱的全身站立姿势，略微侧身，头顶到鞋底完整入画，人物占画面高度约 85%，四周留出适当边距，严禁裁切头部、头发、衣摆或脚部。清晰干净的日系赛璐璐平涂上色，轮廓线条利落鲜明，细节在缩小后依然清晰可辨。背景必须是完全平坦均匀的纯荧光绿（#00FF00），背景无任何地面阴影、无渐变、无光效或装饰物，人物身上不要沾染绿色反光。3:4 竖版构图，单人居中。

### English
> Transform the character from the reference image into an adorable chibi (2.5-head-tall) full-body desktop pet character illustration. Faithfully preserve the character's hairstyle, hair color, eye color, expression, outfit design, accessories, and color palette from the reference. Cute natural full-body standing pose slightly angled, entire figure from top of head to bottom of shoes fully visible inside the frame occupying about 85% of the canvas height with clean margins on all sides (no cropping). Crisp anime cel-shading with clean dark outlines, designed to remain sharp and readable when scaled down as a desktop mascot. Background MUST be a completely flat uniform chroma-key green (#00FF00) with ZERO ground shadow, ZERO gradient, ZERO particles or props, and NO green light spill on the character. Vertical 3:4 portrait composition, single character centered.

## 2. Retro 16-Bit Pixel Art Style (3:4 Vertical — Matches Stock Obsidian Prism Pets)

### Chinese
> 参考上传图片中的角色，将其重绘为复古 16-bit 像素风（Pixel Art）的可爱 Q 版全身桌面宠物角色。准确还原参考图的发型、服装、配饰和主色调。清晰利落的深色像素描边，无模糊抗锯齿、无杂色噪点，全身从头到脚完整入画且四周留白。背景必须是完全均匀的纯荧光绿（#00FF00），无阴影、无渐变、无多余特效，3:4 竖版构图，单人居中。

### English
> Transform the character from the reference image into a retro 16-bit pixel art adorable chibi full-body desktop pet sprite. Faithfully preserve the character's hairstyle, outfit, accessories, and main color palette. Crisp dark pixel outlines, no blurry anti-aliasing, no noise, full body from head to shoes completely inside the frame with generous margins. Background MUST be pure flat uniform chroma-key green (#00FF00) with ZERO shadow, ZERO gradient, and ZERO extra effects. Vertical 3:4 portrait composition, single character centered.

## 3. Chroma-Key Color Selection Rules

- **Default**: Use chroma-key green (`#00FF00`) — ideal for characters with white collars, blue/black/red/purple outfits, and skin tones.
- **Green-haired or green-outfit characters**: Replace `#00FF00` with chroma-key magenta (`#FF00FF`) and run `extract-sprite.ps1 -Mode magenta`.
- **Existing non-chroma illustrations on a clean flat color**: Use `extract-sprite.ps1 -Mode auto` (median border color sampling + border flood-fill + anti-aliased edge decontamination).
- **AI Generator Watermarks (e.g., corner logos)**: Automatically stripped by `extract-sprite.ps1`'s largest-connected-component filter.
